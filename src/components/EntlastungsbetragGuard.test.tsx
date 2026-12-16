import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import EntlastungsbetragGuard, { isPastEntlastungDeadline } from "./EntlastungsbetragGuard";
import { LEISTUNGSBETRAEGE_2027_HINWEIS } from "@/content/entlastung45b";

const from = vi.fn();

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (...args: unknown[]) => from(...args),
  },
}));

const auth = vi.hoisted(() => ({
  user: null as { id: string } | null,
}));

vi.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({
    user: auth.user,
    profile: { external_spent: 0 },
    session: null,
    loading: false,
    roles: [],
    signOut: async () => {},
  }),
}));

describe("EntlastungsbetragGuard ohne freigegebene 2027-Regeln", () => {
  beforeEach(() => {
    from.mockClear();
    auth.user = { id: "parent-1" };
    window.history.replaceState({}, "", "/");
  });

  it("liest billing_history nicht und zeigt weder Betrag noch den Rechner-Hinweis", () => {
    const { container, rerender } = render(<EntlastungsbetragGuard />);
    expect(container).toBeEmptyDOMElement();
    expect(from).not.toHaveBeenCalled();
    expect(screen.queryByText(LEISTUNGSBETRAEGE_2027_HINWEIS)).not.toBeInTheDocument();
    expect(screen.queryByText(/€/)).not.toBeInTheDocument();

    auth.user = null;
    rerender(<EntlastungsbetragGuard />);
    expect(container).toBeEmptyDOMElement();
    expect(from).not.toHaveBeenCalled();
  });

  it("bleibt nach dem 30. Juni leer und davor ohne Abfrage", () => {
    expect(isPastEntlastungDeadline(new Date(2026, 5, 30, 23, 59, 59))).toBe(false);
    expect(isPastEntlastungDeadline(new Date(2026, 6, 1, 0, 0, 0))).toBe(true);
    expect(isPastEntlastungDeadline(new Date(2026, 11, 16, 12, 0, 0))).toBe(true);

    vi.useFakeTimers();
    try {
      vi.setSystemTime(new Date(2026, 5, 15, 12, 0, 0));
      const before = render(<EntlastungsbetragGuard />);
      expect(before.container).toBeEmptyDOMElement();
      expect(from).not.toHaveBeenCalled();
      before.unmount();

      vi.setSystemTime(new Date(2026, 6, 1, 0, 0, 1));
      const after = render(<EntlastungsbetragGuard />);
      expect(after.container).toBeEmptyDOMElement();
      expect(from).not.toHaveBeenCalled();
      after.unmount();
    } finally {
      vi.useRealTimers();
    }
  });
});
