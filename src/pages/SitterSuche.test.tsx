import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import type { MatchedSitter } from "@/hooks/useChildMatching";

const matching = {
  children: [] as any[],
  selectedChildId: null as string | null,
  setSelectedChildId: vi.fn(),
  matchedSitters: [] as MatchedSitter[],
  loading: false,
  isParentWithChildren: false,
  childrenLoaded: true,
  childrenError: null as string | null,
  reloadChildren: vi.fn(),
  searchStatus: "ok" as "ok" | "missing_plz" | "error",
  retrySearch: vi.fn(),
};

vi.mock("@/hooks/useChildMatching", () => ({ useChildMatching: () => matching }));
vi.mock("@/hooks/useFavorites", () => ({
  useFavorites: () => ({ isFavorite: () => false, toggleFavorite: vi.fn() }),
}));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: { id: "u1" } }) }));
vi.mock("@/components/AppShell", () => ({
  default: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));

import SitterSearch from "./SitterSuche";

function sitter(i: number): MatchedSitter {
  return {
    sitter: {
      id: `s${i}`,
      experience_years: 10 - i,
      sitter_educations: [],
      sitter_care_competencies: [],
      profiles: { full_name: `Sitter ${i}`, city: "Düsseldorf" },
    },
    matchedNeeds: ["autismus_spektrum"],
    distanceKm: i,
    languageMatch: { sharedLanguages: [], sharedNative: [], hasMatch: false },
  };
}

function renderPage() {
  return render(
    <MemoryRouter>
      <SitterSearch />
    </MemoryRouter>,
  );
}

describe("SitterSuche", () => {
  beforeEach(() => {
    matching.matchedSitters = [];
    matching.searchStatus = "ok";
    matching.retrySearch.mockClear();
  });

  it("asks for the postal code instead of the empty text when it is missing", () => {
    matching.searchStatus = "missing_plz";
    renderPage();
    expect(screen.getByText("Bitte tragt eure PLZ im Profil ein.")).toBeInTheDocument();
    expect(screen.getByText(/PLZ eintragen/).closest("a")).toHaveAttribute("href", "/eltern/profil");
    expect(screen.queryByText(/keinen passenden Sitter in eurer Nähe/)).not.toBeInTheDocument();
  });

  it("shows an error with retry when the search fails", () => {
    matching.searchStatus = "error";
    renderPage();
    expect(screen.getByText("Die Suche konnte nicht geladen werden.")).toBeInTheDocument();
    expect(screen.queryByText(/keinen passenden Sitter in eurer Nähe/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByText("Erneut versuchen"));
    expect(matching.retrySearch).toHaveBeenCalledTimes(1);
  });

  it("shows the empty text when nobody nearby fits", () => {
    renderPage();
    expect(
      screen.getByText(
        "Gerade gibt es noch keinen passenden Sitter in eurer Nähe. Wir sind neu und wachsen. Schaut in ein paar Tagen wieder rein.",
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText("Weitere passende Sitter anzeigen")).not.toBeInTheDocument();
  });

  it("shows five first and five more per click", () => {
    matching.matchedSitters = Array.from({ length: 12 }, (_, i) => sitter(i + 1));
    renderPage();
    expect(screen.getAllByTestId("sitter-match-summary")).toHaveLength(5);
    expect(screen.getByText("Sitter 1")).toBeInTheDocument();
    expect(screen.queryByText("Sitter 6")).not.toBeInTheDocument();

    fireEvent.click(screen.getByText("Weitere passende Sitter anzeigen"));
    expect(screen.getAllByTestId("sitter-match-summary")).toHaveLength(10);

    fireEvent.click(screen.getByText("Weitere passende Sitter anzeigen"));
    expect(screen.getAllByTestId("sitter-match-summary")).toHaveLength(12);
    expect(screen.queryByText("Weitere passende Sitter anzeigen")).not.toBeInTheDocument();
  });

  it("keeps the server order and shows no percent", () => {
    matching.matchedSitters = [sitter(3), sitter(1), sitter(2)];
    const { container } = renderPage();
    const names = screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent)
      .filter((t) => t?.startsWith("Sitter "));
    expect(names).toEqual(["Sitter 3", "Sitter 1", "Sitter 2"]);
    expect(container.textContent).not.toMatch(/\d+\s?%/);
    expect(screen.getByText("Passt zu: Autismus-Spektrum · ca. 3 km")).toBeInTheDocument();
  });
});
