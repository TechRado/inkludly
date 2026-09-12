import { describe, it, expect } from "vitest";
import { expandSitterSkills, DIAGNOSIS_SUBTYPES, DIAGNOSIS_PARENT } from "./diagnosisHierarchy";

describe("expandSitterSkills", () => {
  it("adds all sub-types when a sitter has the parent competency", () => {
    const result = expandSitterSkills(["autismus_spektrum"]);
    expect(result).toContain("autismus_spektrum");
    expect(result).toContain("autismus_asperger");
    expect(result).toContain("autismus_klassisch");
    expect(result).toContain("autismus_non_speaking");
    expect(result).toContain("autismus_pda");
  });

  it("leaves a skill with no children exactly as-is", () => {
    // "stottern" is a leaf sub-type, not a parent in DIAGNOSIS_SUBTYPES.
    const result = expandSitterSkills(["stottern"]);
    expect(result).toEqual(["stottern"]);
  });

  it("does not duplicate a skill that's both directly listed and implied by a parent", () => {
    const result = expandSitterSkills(["autismus_spektrum", "autismus_asperger"]);
    const occurrences = result.filter((s) => s === "autismus_asperger").length;
    expect(occurrences).toBe(1);
  });

  it("expands multiple independent parent skills together", () => {
    const result = expandSitterSkills(["epilepsie", "diabetes_typ1"]);
    expect(result).toContain("epilepsie_generalisiert");
    expect(result).toContain("diabetes_insulin_pen");
  });

  it("returns an empty array for an empty input", () => {
    expect(expandSitterSkills([])).toEqual([]);
  });
});

describe("DIAGNOSIS_PARENT", () => {
  it("maps every sub-type back to the parent that lists it in DIAGNOSIS_SUBTYPES", () => {
    for (const [parent, subs] of Object.entries(DIAGNOSIS_SUBTYPES)) {
      for (const sub of subs) {
        expect(DIAGNOSIS_PARENT[sub]).toBe(parent);
      }
    }
  });

  it("has no entry for a parent's own key (only its children are mapped)", () => {
    expect(DIAGNOSIS_PARENT["autismus_spektrum"]).toBeUndefined();
  });
});
