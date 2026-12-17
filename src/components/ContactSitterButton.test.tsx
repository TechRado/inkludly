import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";

const auth = { user: { id: "parent-1" } as { id: string } | null, roles: ["eltern"] as string[] };
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => auth }));

const existing = { data: null as { id: string } | null, error: null };
const insert = vi.fn(async (_row: Record<string, string>) => ({ error: null }));
const query = {
  select: () => query,
  eq: () => query,
  maybeSingle: async () => existing,
  insert,
};
const from = vi.fn((_table: string) => query);
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: (t: string) => from(t) } }));
vi.mock("sonner", () => ({ toast: { error: vi.fn() } }));

import ContactSitterButton from "./ContactSitterButton";

function renderButton(sitterUserId = "sitter-1") {
  return render(
    <MemoryRouter initialEntries={["/sitter/s1"]}>
      <Routes>
        <Route path="/sitter/s1" element={<ContactSitterButton sitterUserId={sitterUserId} />} />
        <Route path="/nachrichten" element={<p>Nachrichten-Seite</p>} />
        <Route path="/auth" element={<p>Anmelde-Seite</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("ContactSitterButton (#63)", () => {
  beforeEach(() => {
    auth.user = { id: "parent-1" };
    auth.roles = ["eltern"];
    existing.data = null;
    insert.mockClear();
    from.mockClear();
  });

  it("legt ein neues Gespräch an und öffnet die Nachrichten", async () => {
    renderButton();
    fireEvent.click(screen.getByRole("button", { name: "Nachricht schreiben" }));
    await waitFor(() => expect(screen.getByText("Nachrichten-Seite")).toBeInTheDocument());
    expect(from).toHaveBeenCalledWith("conversations");
    expect(insert).toHaveBeenCalledWith({ parent_id: "parent-1", sitter_user_id: "sitter-1" });
  });

  it("nutzt ein bestehendes Gespräch ohne zweites anzulegen", async () => {
    existing.data = { id: "c1" };
    renderButton();
    fireEvent.click(screen.getByRole("button", { name: "Nachricht schreiben" }));
    await waitFor(() => expect(screen.getByText("Nachrichten-Seite")).toBeInTheDocument());
    expect(insert).not.toHaveBeenCalled();
  });

  it("schickt Gäste zur Anmeldung", async () => {
    auth.user = null;
    renderButton();
    fireEvent.click(screen.getByRole("button", { name: "Nachricht schreiben" }));
    await waitFor(() => expect(screen.getByText("Anmelde-Seite")).toBeInTheDocument());
    expect(from).not.toHaveBeenCalled();
  });

  it("erscheint nicht auf dem eigenen Profil", () => {
    auth.user = { id: "sitter-1" };
    renderButton("sitter-1");
    expect(screen.queryByRole("button", { name: "Nachricht schreiben" })).toBeNull();
  });

  it("erscheint nicht für Sitter-Konten auf fremden Sitter-Profilen", () => {
    auth.user = { id: "sitter-2" };
    auth.roles = ["fachkraft"];
    renderButton("sitter-1");
    expect(screen.queryByRole("button", { name: "Nachricht schreiben" })).toBeNull();
  });

  it("erscheint für Gäste ohne Rolle", () => {
    auth.user = null;
    auth.roles = [];
    renderButton();
    expect(screen.getByRole("button", { name: "Nachricht schreiben" })).toBeInTheDocument();
  });

  it("fragt keinen Pionier-, Premium- oder Bezahlstatus ab", async () => {
    renderButton();
    fireEvent.click(screen.getByRole("button", { name: "Nachricht schreiben" }));
    await waitFor(() => expect(screen.getByText("Nachrichten-Seite")).toBeInTheDocument());
    expect(from.mock.calls.map((c) => c[0])).toEqual(["conversations", "conversations"]);
  });
});
