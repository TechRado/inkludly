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
          matchScore={50}
          matchedNeeds={[]}
          hasReferenceVerification
        />
      </MemoryRouter>,
    );
    expect(screen.getByText("Referenz eingesehen")).toBeInTheDocument();
    expect(screen.queryByText(/verifiziert/i)).not.toBeInTheDocument();
  });
});
