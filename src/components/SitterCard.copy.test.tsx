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

describe("SitterCard reference badge", () => {
  it("shows 'Referenz eingesehen' instead of 'verifiziert'", () => {
    render(
      <MemoryRouter>
        <SitterCard
          sitter={sitter as any}
          matchedNeeds={[]}
          hasReferenceVerification
        />
      </MemoryRouter>,
    );
    expect(screen.getByText("Referenz eingesehen")).toBeInTheDocument();
    expect(screen.queryByText(/verifiziert/i)).not.toBeInTheDocument();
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
