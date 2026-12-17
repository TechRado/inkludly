import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";

/** Merkt sich jeden Supabase-Aufruf, damit wir Schreibzugriffe erkennen. */
const aufrufe: string[] = [];

const tabellen: Record<string, unknown[]> = {
  bookings: [
    {
      id: "b1",
      day_of_week: 3,
      start_time: "20:00:00",
      end_time: "01:00:00",
      total_price: null,
      hourly_rate_at_booking: 15,
      created_at: "2026-12-01T10:00:00Z",
      parent_id: "p1",
      sitter_profile_id: "s1",
      parent_confirmed_at: null,
      sitter_confirmed_at: null,
      actual_start: null,
      actual_end: null,
      sitter_profiles: { profiles: { full_name: "Mia Beispiel", city: "Köln" } },
    },
  ],
  children: [{ parent_id: "p1", first_name: "Ben" }],
  profiles: [{ user_id: "p1", full_name: "Familie Test", city: "Köln" }],
  reviews: [],
  billing_cancellations: [],
};

function abfrage(tabelle: string) {
  const kette: Record<string, unknown> = {};
  const methoden = ["select", "eq", "in", "order", "limit", "insert", "update", "upsert", "delete", "gte"];
  for (const m of methoden) {
    kette[m] = (..._args: unknown[]) => {
      aufrufe.push(`${tabelle}.${m}`);
      return kette;
    };
  }
  kette.then = (resolve: (v: unknown) => unknown) => resolve({ data: tabellen[tabelle] ?? [], error: null });
  return kette;
}

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (t: string) => {
      aufrufe.push(`from:${t}`);
      return abfrage(t);
    },
    rpc: (name: string) => {
      aufrufe.push(`rpc:${name}`);
      return Promise.resolve({ data: null, error: null });
    },
    storage: {
      from: (b: string) => {
        aufrufe.push(`storage:${b}`);
        return {};
      },
    },
    functions: {
      invoke: (n: string) => {
        aufrufe.push(`functions:${n}`);
        return Promise.resolve({ data: null, error: null });
      },
    },
  },
}));

const herunterladen = vi.fn();
vi.mock("@/lib/pflegekasseBelegePdf", async (importOriginal) => {
  const echt = await importOriginal<typeof import("@/lib/pflegekasseBelegePdf")>();
  return { ...echt, pdfHerunterladen: (doc: unknown, name: string) => herunterladen(doc, name) };
});

import CompletedBookingsList from "./CompletedBookingsList";
import { BELEGE_HINWEIS_UNVERBINDLICH, BELEGE_KNOPF } from "@/content/pflegekasseBelege";

function Ort() {
  return <div data-testid="ort">{useLocation().pathname}</div>;
}

/** Liste unter /konto, Detailseite unter /buchungen/:id. So sehen wir, ob ein Klick wegspringt. */
function mitRouter(role: "parent" | "sitter", id: string) {
  return render(
    <MemoryRouter initialEntries={["/konto"]}>
      <Routes>
        <Route path="/konto" element={<CompletedBookingsList role={role} id={id} />} />
        <Route path="/buchungen/:id" element={<p>Detailseite</p>} />
      </Routes>
      <Ort />
    </MemoryRouter>,
  );
}

const SCHREIBEND = /\.(insert|update|upsert|delete)$|^rpc:|^storage:|^functions:/;

describe("Belege für die Pflegekasse", () => {
  beforeEach(() => {
    aufrufe.length = 0;
    herunterladen.mockReset();
  });

  it("zeigt den Knopf bei Eltern und erzeugt beide PDFs ohne Server-Schreibzugriff", async () => {
    render(
      <MemoryRouter>
        <CompletedBookingsList role="parent" id="p1" />
      </MemoryRouter>,
    );

    fireEvent.click(await screen.findByRole("button", { name: BELEGE_KNOPF }));
    const dialog = await screen.findByRole("dialog");
    const ladeAufrufeVorher = aufrufe.length;

    // Vorbelegt aus der Buchung
    expect(within(dialog).getByLabelText("Betreuungsperson")).toHaveValue("Mia Beispiel");
    expect(within(dialog).getByLabelText("Betreute Person")).toHaveValue("Ben");
    expect(within(dialog).getByLabelText("von")).toHaveValue("20:00");
    expect(within(dialog).getByLabelText("bis")).toHaveValue("01:00");
    expect(within(dialog).getByLabelText("€ pro Stunde")).toHaveValue("15");

    // Checkliste mit Hinweis
    expect(within(dialog).getByTestId("beleg-checkliste")).toHaveTextContent(BELEGE_HINWEIS_UNVERBINDLICH);

    // Ohne Datum geht es noch nicht
    const nachweisKnopf = within(dialog).getByRole("button", { name: "Stundennachweis als PDF" });
    expect(nachweisKnopf).toBeDisabled();

    fireEvent.change(within(dialog).getByLabelText("Datum"), { target: { value: "2026-12-10" } });
    fireEvent.change(within(dialog).getByLabelText("km (wahlweise)"), { target: { value: "10" } });
    fireEvent.change(await within(dialog).findByLabelText("Vereinbart: € pro km"), { target: { value: "0,30" } });

    // 5 h über Mitternacht * 15 + 10 km * 0,30
    expect(within(dialog).getByTestId("beleg-summe")).toHaveTextContent("Summe: 78,00 EUR");

    fireEvent.click(nachweisKnopf);
    // Das PDF-Modul wird beim ersten Klick nachgeladen.
    await waitFor(() => expect(herunterladen).toHaveBeenCalledTimes(1), { timeout: 5000 });
    fireEvent.click(within(dialog).getByRole("button", { name: "Quittung als PDF" }));

    await waitFor(() => expect(herunterladen).toHaveBeenCalledTimes(2), { timeout: 5000 });
    expect(herunterladen.mock.calls[0][1]).toBe("inkludly-stundennachweis-2026-12.pdf");
    expect(herunterladen.mock.calls[1][1]).toBe("inkludly-quittung-2026-12.pdf");
    const pdf = (herunterladen.mock.calls[1][0] as { output: () => string }).output();
    expect(pdf).toContain("Gesamtbetrag: 78,00 EUR");

    // Formular und PDF lösen keinen einzigen Supabase-Aufruf aus, erst recht keinen schreibenden.
    expect(aufrufe.length).toBe(ladeAufrufeVorher);
    expect(aufrufe.filter((a) => SCHREIBEND.test(a))).toEqual([]);
  });

  it("mehrere Einsätze auf einem Blatt", async () => {
    render(
      <MemoryRouter>
        <CompletedBookingsList role="parent" id="p1" />
      </MemoryRouter>,
    );
    fireEvent.click(await screen.findByRole("button", { name: BELEGE_KNOPF }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Weiteren Einsatz hinzufügen" }));
    const daten = within(dialog).getAllByLabelText("Datum");
    expect(daten).toHaveLength(2);
    fireEvent.change(daten[0], { target: { value: "2026-12-03" } });
    fireEvent.change(daten[1], { target: { value: "2026-12-17" } });
    expect(within(dialog).getByTestId("beleg-summe")).toHaveTextContent("Summe: 150,00 EUR");
    fireEvent.click(within(dialog).getByRole("button", { name: "Quittung als PDF" }));
    await waitFor(() => expect(herunterladen).toHaveBeenCalledTimes(1), { timeout: 5000 });
    expect(aufrufe.filter((a) => SCHREIBEND.test(a))).toEqual([]);
  });

  it("Klicks auf den Belege-Knopf und im Dialog springen nicht zur Detailseite", async () => {
    mitRouter("parent", "p1");
    const knopf = await screen.findByRole("button", { name: BELEGE_KNOPF });
    fireEvent.click(knopf);
    const dialog = await screen.findByRole("dialog");
    fireEvent.click(dialog);
    fireEvent.click(within(dialog).getByLabelText("Datum"));
    fireEvent.change(within(dialog).getByLabelText("Datum"), { target: { value: "2026-12-10" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Weiteren Einsatz hinzufügen" }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Einsatz 2 entfernen" }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Stundennachweis als PDF" }));
    await waitFor(() => expect(herunterladen).toHaveBeenCalledTimes(1), { timeout: 5000 });
    expect(screen.getByTestId("ort")).toHaveTextContent("/konto");
    expect(screen.queryByText("Detailseite")).not.toBeInTheDocument();
  });

  it("kein Knopf im Knopf: Karte ist kein Button, der Kopf verlinkt zur Detailseite", async () => {
    mitRouter("parent", "p1");
    const knopf = await screen.findByRole("button", { name: BELEGE_KNOPF });
    // Kein Vorfahr des Belege-Knopfs ist selbst ein Button.
    expect(knopf.parentElement?.closest("button")).toBeNull();
    // Nirgends steckt ein Bedienelement in einem Button oder Link.
    expect(document.querySelectorAll("button button, button a, button textarea, button input, a button, a a")).toHaveLength(0);
    const link = screen.getByRole("link", { name: /Mia Beispiel/ });
    expect(link).toHaveAttribute("href", "/buchungen/b1");
    fireEvent.click(link);
    expect(await screen.findByText("Detailseite")).toBeInTheDocument();
    expect(screen.getByTestId("ort")).toHaveTextContent("/buchungen/b1");
  });

  it("gleiche Uhrzeit von und bis: Hinweis und kein Download", async () => {
    mitRouter("parent", "p1");
    fireEvent.click(await screen.findByRole("button", { name: BELEGE_KNOPF }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText("Datum"), { target: { value: "2026-12-10" } });
    fireEvent.change(within(dialog).getByLabelText("von"), { target: { value: "14:00" } });
    fireEvent.change(within(dialog).getByLabelText("bis"), { target: { value: "14:00" } });
    expect(within(dialog).getByRole("alert")).toHaveTextContent("„von“ und „bis“ sind gleich");
    expect(within(dialog).getByLabelText("bis")).toHaveAttribute("aria-invalid", "true");
    expect(within(dialog).getByTestId("beleg-summe")).toHaveTextContent("Summe: 0,00 EUR");
    expect(within(dialog).getByRole("button", { name: "Stundennachweis als PDF" })).toBeDisabled();
    expect(within(dialog).getByRole("button", { name: "Quittung als PDF" })).toBeDisabled();

    fireEvent.change(within(dialog).getByLabelText("bis"), { target: { value: "16:00" } });
    expect(within(dialog).queryByRole("alert")).not.toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Quittung als PDF" })).toBeEnabled();
  });

  it("Kilometer ohne Satz pro km: Hinweis und kein Download", async () => {
    mitRouter("parent", "p1");
    fireEvent.click(await screen.findByRole("button", { name: BELEGE_KNOPF }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText("Datum"), { target: { value: "2026-12-10" } });
    const quittung = within(dialog).getByRole("button", { name: "Quittung als PDF" });
    expect(quittung).toBeEnabled();

    fireEvent.change(within(dialog).getByLabelText("km (wahlweise)"), { target: { value: "8" } });
    expect(quittung).toBeDisabled();
    expect(within(dialog).getByTestId("beleg-unvollstaendig")).toHaveTextContent("Satz pro km");

    fireEvent.change(within(dialog).getByLabelText("Vereinbart: € pro km"), { target: { value: "0,30" } });
    expect(quittung).toBeEnabled();

    // Kilometer wieder leeren geht auch
    fireEvent.change(within(dialog).getByLabelText("Vereinbart: € pro km"), { target: { value: "" } });
    expect(quittung).toBeDisabled();
    fireEvent.change(within(dialog).getByLabelText("km (wahlweise)"), { target: { value: "" } });
    expect(quittung).toBeEnabled();
  });

  it("Sitter sehen den Knopf nicht", async () => {
    render(
      <MemoryRouter>
        <CompletedBookingsList role="sitter" id="s1" />
      </MemoryRouter>,
    );
    await waitFor(() => expect(screen.getByText(/Abgeschlossene Einsätze \(/)).toBeInTheDocument());
    expect(screen.queryByRole("button", { name: BELEGE_KNOPF })).not.toBeInTheDocument();
  });
});
