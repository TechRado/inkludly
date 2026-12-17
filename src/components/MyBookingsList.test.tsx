import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";

// #110: Buchungskarte in "Meine Buchungen" ist kein Knopf mit Knöpfen darin. Testdaten.
const tabellen: Record<string, unknown[]> = {
  bookings: [
    {
      id: "b1",
      sitter_profile_id: "s1",
      day_of_week: 1,
      start_time: "10:00:00",
      end_time: "12:00:00",
      status: "pending",
      response_note: "",
      created_at: "2026-12-01T10:00:00Z",
    },
  ],
  sitter_profiles: [{ id: "s1", profiles: { full_name: "Mia Beispiel" } }],
};

function abfrage(tabelle: string) {
  const kette: Record<string, unknown> = {};
  for (const m of ["select", "eq", "in", "order", "limit", "update"]) {
    kette[m] = () => kette;
  }
  kette.then = (resolve: (v: unknown) => unknown) => resolve({ data: tabellen[tabelle] ?? [], error: null });
  return kette;
}

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (t: string) => abfrage(t),
    rpc: () => Promise.resolve({ data: null, error: null }),
  },
}));

import MyBookingsList from "./MyBookingsList";

function Ort() {
  return <div data-testid="ort">{useLocation().pathname}</div>;
}

function mitRouter() {
  return render(
    <MemoryRouter initialEntries={["/buchungen"]}>
      <Routes>
        <Route path="/buchungen" element={<MyBookingsList parentId="p1" />} />
        <Route path="/buchungen/:id" element={<p>Detailseite</p>} />
      </Routes>
      <Ort />
    </MemoryRouter>,
  );
}

describe("Meine Buchungen: Karte (#110)", () => {
  it("kein Bedienelement steckt in einem Button oder Link", async () => {
    mitRouter();
    const stornieren = await screen.findByRole("button", { name: /Stornieren/ });
    expect(stornieren.parentElement?.closest("button")).toBeNull();
    expect(
      document.querySelectorAll("button button, button a, button textarea, button input, a button, a a"),
    ).toHaveLength(0);
  });

  it("der Kopf der Karte führt per Link zur Detailseite", async () => {
    mitRouter();
    const link = await screen.findByRole("link", { name: /Mia Beispiel/ });
    expect(link).toHaveAttribute("href", "/buchungen/b1");
    fireEvent.click(link);
    expect(await screen.findByText("Detailseite")).toBeInTheDocument();
  });

  it("Klick auf Stornieren springt nicht zur Detailseite", async () => {
    mitRouter();
    fireEvent.click(await screen.findByRole("button", { name: /Stornieren/ }));
    await waitFor(() => expect(screen.getByTestId("ort")).toHaveTextContent("/buchungen"));
    expect(screen.queryByText("Detailseite")).not.toBeInTheDocument();
  });
});
