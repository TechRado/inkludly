import { describe, expect, it } from "vitest";
import {
  SPECIAL_SKILLS_OPTIONS,
  normalizeSkillKeys,
  sitterCoversSkills,
  skillAnswersFromRows,
  skillAnswersToRows,
} from "./matchingCatalog";

const UK = "unterstuetzte_kommunikation_uk";
const LT = "lagerung_transfer";

describe("special skills catalog (#76)", () => {
  it("has unique keys and labels", () => {
    const keys = SPECIAL_SKILLS_OPTIONS.map((s) => s.key);
    const labels = SPECIAL_SKILLS_OPTIONS.map((s) => s.label);
    expect(new Set(keys).size).toBe(keys.length);
    expect(new Set(labels).size).toBe(labels.length);
  });

  it("normalizes to catalog keys in catalog order", () => {
    expect(normalizeSkillKeys([LT, "unbekannt", UK, LT])).toEqual([UK, LT]);
    expect(normalizeSkillKeys(null)).toEqual([]);
  });

  it("a sitter covers a child only with 'kann ich' for every skill", () => {
    expect(sitterCoversSkills([UK], { [UK]: "kann" })).toBe(true);
    expect(sitterCoversSkills([UK], { [UK]: "nicht" })).toBe(false);
    expect(sitterCoversSkills([UK], {})).toBe(false);
    expect(sitterCoversSkills([UK, LT], { [UK]: "kann", [LT]: "nicht" })).toBe(false);
    expect(sitterCoversSkills([], {})).toBe(true);
  });

  it("reads rows without can_do as 'kann ich'", () => {
    expect(
      skillAnswersFromRows([
        { skill_key: UK },
        { skill_key: LT, can_do: false },
        { skill_key: "unbekannt", can_do: true },
      ]),
    ).toEqual({ [UK]: "kann", [LT]: "nicht" });
  });

  it("writes rows in catalog order with can_do", () => {
    expect(skillAnswersToRows({ [LT]: "nicht", [UK]: "kann" })).toEqual([
      { skill_key: UK, can_do: true },
      { skill_key: LT, can_do: false },
    ]);
  });
});
