import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import AiSkillSuggestions from "./AiSkillSuggestions";
import type { CareNeedType } from "./CareNeedsSelector";

describe("AiSkillSuggestions", () => {
  it("renders no accept controls while AI verification is off", () => {
    render(
      <AiSkillSuggestions
        suggestions={["epilepsie" as CareNeedType]}
        onAccept={() => {}}
        onAcceptAll={() => {}}
      />,
    );
    expect(screen.queryByText(/Hokus Pokus/)).not.toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
});
