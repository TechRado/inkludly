import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { SUPPORT_ERROR, SUPPORT_TEXT } from "@/content/support";

const auth = { user: { id: "u1" }, profile: { full_name: "Test" }, roles: ["eltern"] as string[] };
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => auth }));

const result = { error: null as null | { message: string } };
const insert = vi.fn(async (_row: Record<string, string>) => result);
const from = vi.fn((_table: string) => ({ insert }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: (t: string) => from(t) } }));

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock("sonner", () => ({ toast }));

import FeedbackDialog from "./FeedbackDialog";

const renderDialog = () => render(<FeedbackDialog open onOpenChange={vi.fn()} />);

describe("FeedbackDialog (F7)", () => {
  beforeEach(() => {
    auth.roles = ["eltern"];
    result.error = null;
    insert.mockClear();
    from.mockClear();
    toast.success.mockClear();
    toast.error.mockClear();
  });

  it("spricht Eltern mit ihr an und nennt Alex als pflegenden Papa", () => {
    renderDialog();
    expect(screen.getByText(SUPPORT_TEXT.eltern.intro)).toBeInTheDocument();
    expect(screen.getByText(/als Gründer und als pflegender Papa/)).toBeInTheDocument();
    expect(screen.getByText("Alex, Gründer und pflegender Papa")).toBeInTheDocument();
  });

  it("spricht Sitter mit du an", () => {
    auth.roles = ["fachkraft"];
    renderDialog();
    expect(screen.getByText(SUPPORT_TEXT.sitter.intro)).toBeInTheDocument();
    expect(screen.getByText(/als Gründer und als pflegender Papa/)).toBeInTheDocument();
  });

  it("verspricht keine Antwortzeit", () => {
    for (const t of Object.values(SUPPORT_TEXT)) {
      const all = Object.values(t).join(" ");
      expect(all).not.toMatch(/\d+\s*(Stunden|Std|Tage|Werktage)|innerhalb von|garantiert/i);
    }
  });

  it("speichert die Nachricht und bestätigt", async () => {
    renderDialog();
    fireEvent.change(screen.getByLabelText("Nachricht an Alex"), { target: { value: "Idee" } });
    fireEvent.click(screen.getByRole("button", { name: "Absenden" }));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith(SUPPORT_TEXT.eltern.sent));
    expect(from).toHaveBeenCalledWith("feedback");
    expect(insert).toHaveBeenCalledWith(expect.objectContaining({ user_id: "u1", message: "Idee" }));
  });

  it("meldet einen Fehler statt falscher Bestätigung", async () => {
    result.error = { message: "rls" };
    renderDialog();
    fireEvent.change(screen.getByLabelText("Nachricht an Alex"), { target: { value: "Idee" } });
    fireEvent.click(screen.getByRole("button", { name: "Absenden" }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith(SUPPORT_ERROR));
    expect(toast.success).not.toHaveBeenCalled();
  });
});
