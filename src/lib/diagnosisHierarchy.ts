// Diagnosis hierarchy: parent → sub-types.
// Mirrors expand_sitter_competencies() in DB. A sitter with the parent
// competency automatically matches all sub-types.

export const DIAGNOSIS_SUBTYPES: Record<string, string[]> = {
  autismus_spektrum: ["autismus_asperger", "autismus_non_speaking", "autismus_pda"],
};

export const DIAGNOSIS_PARENT: Record<string, string> = Object.entries(
  DIAGNOSIS_SUBTYPES,
).reduce<Record<string, string>>((acc, [parent, subs]) => {
  for (const s of subs) acc[s] = parent;
  return acc;
}, {});

/**
 * Expand sitter competencies: if sitter has parent, all sub-types are added.
 * Used client-side for display ("Sitter deckt auch ab: …").
 */
export function expandSitterSkills(skills: string[]): string[] {
  const out = new Set<string>(skills);
  for (const s of skills) {
    const subs = DIAGNOSIS_SUBTYPES[s];
    if (subs) subs.forEach((sub) => out.add(sub));
  }
  return Array.from(out);
}

export type Severity = "mild" | "moderate" | "intensive";

export const SEVERITY_LABELS: Record<Severity, string> = {
  mild: "mild",
  moderate: "moderat",
  intensive: "intensiv",
};
