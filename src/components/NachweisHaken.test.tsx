import { describe, expect, it, beforeAll } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { NachweisHakenButton, NachweisSymbole } from "./NachweisHaken";
import SitterCard from "./SitterCard";
import { HAKEN_ERKLAERUNG } from "@/lib/verificationCopy";
import { KEIN_NACHWEIS, type NachweisHaken } from "@/lib/nachweisHaken";

beforeAll(() => {
  // Radix Popper braucht ResizeObserver, jsdom hat keinen.
  if (!("ResizeObserver" in globalThis)) {
    (globalThis as unknown as { ResizeObserver: unknown }).ResizeObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
    };
  }
});

const NUR_FZ: NachweisHaken = { ...KEIN_NACHWEIS, fuehrungszeugnisViewedAt: "2026-12-01" };
const ALLE: NachweisHaken = {
  haken: true,
  ausweisViewedAt: "2026-12-05",
  fuehrungszeugnisViewedAt: "2026-12-01",
  praxisViewedAt: "2026-12-08",
};

const HAKEN_BUTTON = /Haken: Ausweis, Führungszeugnis und Praxis eingesehen/;

function karte(nachweis: NachweisHaken) {
  return render(
    <MemoryRouter>
      <SitterCard
        sitter={{ id: "s1", experience_years: 2, sitter_educations: [], profiles: { full_name: "Test Sitter" }, nachweis_haken: nachweis }}
        matchScore={50}
        matchedNeeds={[]}
      />
    </MemoryRouter>,
  );
}

describe("Haken auf der Sitter-Karte (#79)", () => {
  it("nur Führungszeugnis: kein Haken, aber 'Führungszeugnis eingesehen am'", () => {
    karte(NUR_FZ);
    expect(screen.queryByRole("button", { name: HAKEN_BUTTON })).not.toBeInTheDocument();
    expect(screen.getByText("Führungszeugnis eingesehen am 01.12.2026")).toBeInTheDocument();
  });

  it("alle drei: Haken da, einzelne Symbole stehen erst in der Erklärung", () => {
    karte(ALLE);
    expect(screen.getByRole("button", { name: HAKEN_BUTTON })).toBeInTheDocument();
    expect(screen.queryByText("Ausweis eingesehen am 05.12.2026")).not.toBeInTheDocument();
  });

  it("Trust-Score ist mit und ohne Haken gleich", () => {
    const { unmount } = karte({ ...ALLE, haken: false });
    const ohne = screen.getByText(/Trust \d+/).textContent;
    unmount();
    karte(ALLE);
    expect(screen.getByText(/Trust \d+/).textContent).toBe(ohne);
  });
});

describe("Erklärung zum Haken", () => {
  it("ist ein echter Button in der Tab-Reihenfolge (Enter und Leertaste lösen ihn aus)", () => {
    render(<NachweisHakenButton nachweis={ALLE} />);
    const button = screen.getByRole("button", { name: HAKEN_BUTTON });
    expect(button.tagName).toBe("BUTTON");
    expect(button).toHaveAttribute("type", "button");
    expect(button).not.toHaveAttribute("tabindex", "-1");
    button.focus();
    expect(button).toHaveFocus();
  });

  it("öffnet per Tippen/Klicken, zeigt den Text und die drei Daten, Escape schließt", () => {
    render(<NachweisHakenButton nachweis={ALLE} />);
    const button = screen.getByRole("button", { name: HAKEN_BUTTON });
    expect(screen.queryByText(HAKEN_ERKLAERUNG)).not.toBeInTheDocument();
    fireEvent.click(button);
    expect(button).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText(HAKEN_ERKLAERUNG)).toBeInTheDocument();
    expect(screen.getByText("Ausweis eingesehen am 05.12.2026")).toBeInTheDocument();
    expect(screen.getByText("Führungszeugnis eingesehen am 01.12.2026")).toBeInTheDocument();
    expect(screen.getByText("Praxis eingesehen am 08.12.2026")).toBeInTheDocument();
    fireEvent.keyDown(document.activeElement ?? document.body, { key: "Escape" });
    expect(screen.queryByText(HAKEN_ERKLAERUNG)).not.toBeInTheDocument();
  });

  it("ohne Haken rendert der Button nichts", () => {
    const { container } = render(<NachweisHakenButton nachweis={NUR_FZ} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("kein 'verifiziert' oder 'geprüft' im gerenderten Text oder in Aria-Labels", () => {
    const { container } = render(
      <>
        <NachweisHakenButton nachweis={ALLE} />
        <NachweisSymbole nachweis={{ ...ALLE, haken: false }} />
      </>,
    );
    fireEvent.click(screen.getByRole("button", { name: HAKEN_BUTTON }));
    const labels = Array.from(document.querySelectorAll("[aria-label]")).map((el) => el.getAttribute("aria-label"));
    const text = [document.body.textContent, ...labels, container.innerHTML].join(" ");
    expect(text).not.toMatch(/verifiz|verified|geprüft|geprueft/i);
  });
});
