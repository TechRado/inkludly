import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

// #81: Karte für alle Schritte des Kennenlernens. Testdaten.
const aufrufe: { name: string; args: unknown }[] = [];
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    rpc: (name: string, args: unknown) => {
      aufrufe.push({ name, args });
      return Promise.resolve({ data: null, error: null });
    },
  },
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import KennenlernenKarte from "./KennenlernenKarte";
import { KENNENLERNEN_HINWEIS, KENNENLERNEN_PASST_NICHT, type Kennenlernen } from "@/lib/kennenlernen";

const morgen = new Date(Date.now() + 24 * 3600 * 1000).toISOString();
const gestern = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
const basis: Kennenlernen = {
  id: "k1",
  parent_id: "p1",
  sitter_profile_id: "s1",
  termin: morgen,
  vorgeschlagen_von: "eltern",
  status: "angefragt",
  meine_seite: "eltern",
  meine_antwort: null,
  ergebnis: "offen",
  gegenueber_name: "Mia Beispiel",
};

describe("KennenlernenKarte (#81)", () => {
  beforeEach(() => {
    aufrufe.length = 0;
  });

  it("zeigt immer den Hinweis: Elternteil dabei, unbezahlt", () => {
    render(<KennenlernenKarte eintrag={null} sitterProfileId="s1" onChanged={() => {}} />);
    expect(screen.getByText(KENNENLERNEN_HINWEIS)).toBeInTheDocument();
    expect(screen.getByText(/Unbezahlt/)).toBeInTheDocument();
    expect(screen.getByText(/Ein Elternteil ist die ganze Zeit dabei/)).toBeInTheDocument();
  });

  it("Eltern fragen mit Termin an", async () => {
    const onChanged = vi.fn();
    render(<KennenlernenKarte eintrag={null} sitterProfileId="s1" onChanged={onChanged} />);
    const knopf = screen.getByRole("button", { name: "Kennenlernen anfragen" });
    expect(knopf).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Termin"), { target: { value: "2030-01-15T16:00" } });
    fireEvent.click(knopf);
    await waitFor(() => expect(onChanged).toHaveBeenCalled());
    expect(aufrufe[0].name).toBe("kennenlernen_anfragen");
    expect(aufrufe[0].args).toMatchObject({ _sitter_profile_id: "s1" });
  });

  it("Sitter nimmt einen Vorschlag an", async () => {
    render(<KennenlernenKarte eintrag={{ ...basis, meine_seite: "sitter" }} onChanged={() => {}} />);
    fireEvent.click(screen.getByRole("button", { name: "Annehmen" }));
    await waitFor(() => expect(aufrufe).toHaveLength(1));
    expect(aufrufe[0]).toEqual({ name: "kennenlernen_antworten", args: { _id: "k1", _aktion: "annehmen" } });
  });

  it("nach dem Termin: Passt es? mit Ja und Nein", async () => {
    render(
      <KennenlernenKarte eintrag={{ ...basis, status: "vereinbart", termin: gestern }} onChanged={() => {}} />,
    );
    expect(screen.getByText("Passt es?")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Nein" }));
    await waitFor(() => expect(aufrufe).toHaveLength(1));
    expect(aufrufe[0]).toEqual({ name: "kennenlernen_passt", args: { _id: "k1", _passt: false } });
  });

  it("ein Nein wird neutral angezeigt, ohne wer und warum", () => {
    render(
      <KennenlernenKarte
        eintrag={{ ...basis, status: "vereinbart", termin: gestern, meine_antwort: true, ergebnis: "passt_nicht" }}
        onChanged={() => {}}
      />,
    );
    expect(screen.getByText(KENNENLERNEN_PASST_NICHT)).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("Eltern lesen ihr/euch, Sitter du", () => {
    const { unmount } = render(
      <KennenlernenKarte eintrag={{ ...basis, status: "vereinbart", termin: gestern }} onChanged={() => {}} />,
    );
    expect(screen.getByText(/Eure Antwort/)).toBeInTheDocument();
    unmount();
    render(
      <KennenlernenKarte
        eintrag={{ ...basis, status: "vereinbart", termin: gestern, meine_seite: "sitter" }}
        onChanged={() => {}}
      />,
    );
    expect(screen.getByText(/Deine Antwort/)).toBeInTheDocument();
  });
});
