import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import WelcomeWizard from "./WelcomeWizard";
import BudgetBoosterCard from "./BudgetBoosterCard";
import {
  ENTLASTUNG_MONATSTEXT,
  LEISTUNGSBETRAEGE_2027_HINWEIS,
  SITTER_ANERKENNUNG_DEIN,
  VP_OHNE_BETRAG_HINWEIS,
} from "@/content/entlastung45b";

vi.mock("canvas-confetti", () => ({ default: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => ({
      select: () => ({
        gte: () => Promise.resolve({ data: [] }),
      }),
    }),
  },
}));

describe("2027-Beträge bleiben verborgen, solange das Flag aus ist", () => {
  beforeEach(() => {
    window.history.replaceState({}, "", "/");
  });

  it("zeigt im Wizard-Ergebnis weder Euro-Beträge noch Bonus", async () => {
    render(
      <MemoryRouter>
        <WelcomeWizard />
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByRole("button", { name: /PG 3/ }));
    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "Dein Entlastungsbetrag" })).toBeVisible();
    });
    expect(screen.queryByText(ENTLASTUNG_MONATSTEXT)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Noch gar nicht/ }));
    await waitFor(() => {
      expect(screen.getByRole("heading", { name: /Sitter-Budget/ })).toBeVisible();
    });
    expect(screen.getByText(VP_OHNE_BETRAG_HINWEIS)).toBeVisible();
    expect(screen.queryByText(SITTER_ANERKENNUNG_DEIN)).not.toBeInTheDocument();
    expect(screen.queryByText("Booster aktiviert")).not.toBeInTheDocument();
    expect(screen.queryByText("Bonus")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Noch nicht" }));
    await waitFor(() => {
      expect(screen.getByRole("heading", { name: /weniger als 30 h/ })).toBeVisible();
    });
    fireEvent.click(screen.getByRole("button", { name: "Nein" }));

    const result = await screen.findByTestId("wizard-result");
    expect(result).toHaveTextContent(LEISTUNGSBETRAEGE_2027_HINWEIS);
    expect(result.textContent ?? "").not.toMatch(/Frag deine Pflegekasse/);
    expect(result.textContent ?? "").not.toMatch(/€/);
    expect(result.textContent ?? "").not.toMatch(/Bonus/);
    expect(result.textContent ?? "").not.toMatch(/inkludly rechnet ab/i);
    expect(result.textContent ?? "").not.toMatch(/Sitter-Budget § 42a/);
  });

  it("zeigt in der BudgetBoosterCard weder Euro-Beträge noch Bonus", () => {
    const { rerender } = render(
      <MemoryRouter>
        <BudgetBoosterCard profile={null} />
      </MemoryRouter>,
    );

    const start = screen.getByTestId("budget-booster-card");
    expect(start).toHaveTextContent(LEISTUNGSBETRAEGE_2027_HINWEIS);
    expect(start.textContent ?? "").not.toMatch(/€/);
    expect(start.textContent ?? "").not.toMatch(/Bonus/);
    expect(start.textContent ?? "").not.toMatch(/inkludly rechnet ab/i);

    rerender(
      <MemoryRouter>
        <BudgetBoosterCard profile={{ wizard_completed: true }} />
      </MemoryRouter>,
    );
    const done = screen.getByTestId("budget-booster-card");
    expect(done.textContent ?? "").not.toMatch(/€/);
    expect(done.textContent ?? "").not.toMatch(/Bonus/);
  });
});
