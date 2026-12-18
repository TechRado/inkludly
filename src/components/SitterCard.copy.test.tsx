import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import SitterCard from "./SitterCard";

const sitter = {
  id: "s1",
  experience_years: 2,
  sitter_educations: [],
  profiles: { full_name: "Test Sitter" },
};

describe("SitterCard ohne Referenz-Abzeichen (#69)", () => {
  // Referenzen liegen in sitter_verifications. RLS zeigt sie nur dem Sitter selbst und
  // Admins, Eltern in der Suche sehen sie nicht. Das Abzeichen wurde deshalb entfernt.
  it("zeigt kein Referenz-Abzeichen und nie 'verifiziert'", () => {
    const { container } = render(
      <MemoryRouter>
        <SitterCard sitter={sitter as any} matchedNeeds={["autismus_spektrum"]} distanceKm={3} />
      </MemoryRouter>,
    );
    expect(screen.queryByText(/Referenz/)).not.toBeInTheDocument();
    expect(container.textContent).not.toMatch(/verifiziert/i);
  });

  it("SitterCard kennt die Prop hasReferenceVerification nicht mehr", () => {
    const source = readFileSync(resolve("src/components/SitterCard.tsx"), "utf8");
    expect(source).not.toMatch(/hasReferenceVerification/);
    expect(source).not.toMatch(/REFERENCE_SEEN_LABEL/);
  });
});

describe("SitterCard match line", () => {
  it("shows 'Passt zu' with needs and rounded distance, no percent", () => {
    const { container } = render(
      <MemoryRouter>
        <SitterCard
          sitter={sitter as any}
          matchedNeeds={["autismus_spektrum", "unterstuetzte_kommunikation"]}
          distanceKm={8}
        />
      </MemoryRouter>,
    );
    expect(screen.getByTestId("sitter-match-summary")).toHaveTextContent(
      "Passt zu: Autismus-Spektrum, UK / Talker · ca. 8 km",
    );
    expect(container.textContent).not.toMatch(/%/);
    expect(container.textContent).not.toMatch(/Match/);
  });

  it("shows only the distance when the child has no needs", () => {
    render(
      <MemoryRouter>
        <SitterCard sitter={sitter as any} matchedNeeds={[]} distanceKm={12} />
      </MemoryRouter>,
    );
    expect(screen.getByTestId("sitter-match-summary")).toHaveTextContent("ca. 12 km entfernt");
    expect(screen.queryByText(/Passt zu/)).not.toBeInTheDocument();
  });

  it("has no match ring anymore", () => {
    const { container } = render(
      <MemoryRouter>
        <SitterCard sitter={sitter as any} matchedNeeds={["autismus_spektrum"]} distanceKm={3} />
      </MemoryRouter>,
    );
    expect(container.querySelector("circle[stroke-dasharray]")).toBeNull();
  });
});
