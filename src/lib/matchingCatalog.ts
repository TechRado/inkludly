// Shared catalog for qualifications and special skills
// Used in SitterProfile, KindDetail, and useChildMatching

export const QUALIFICATION_OPTIONS = [
  { key: "heilerziehungspflege", label: "Heilerziehungspfleger/in" },
  { key: "erzieher", label: "Erzieher/in" },
  { key: "pflegefachkraft", label: "Pflegefachkraft" },
  { key: "integrationshelfer", label: "Integrationshelfer/in" },
  { key: "sonderpaedagogik", label: "Sonderpädagogik" },
  { key: "heilpaedagogik", label: "Heilpädagogik" },
  { key: "ergotherapie", label: "Ergotherapie" },
  { key: "logopaedie", label: "Logopädie" },
  { key: "physiotherapie", label: "Physiotherapie" },
  { key: "fruehfoerderung", label: "Frühförderung" },
  { key: "medizinstudent", label: "Medizinstudent/in" },
  { key: "paedagogikstudent", label: "Pädagogikstudent/in" },
  { key: "assistent", label: "Assistent/in" },
  { key: "sonstiges", label: "Sonstiges" },
] as const;

export const SPECIAL_SKILLS_OPTIONS = [
  { key: "gebaerdensprache_dgs", label: "Gebärdensprache / DGS" },
  { key: "unterstuetzte_kommunikation_uk", label: "Unterstützte Kommunikation (UK)" },
  { key: "magensonde_peg", label: "Magensonde / PEG" },
  { key: "rollstuhl_handling", label: "Rollstuhl-Handling" },
  { key: "windelwechsel_pflege", label: "Windelwechsel / Pflege" },
  { key: "epilepsie_notfall", label: "Epilepsie-Notfallmanagement" },
  { key: "diabetes_management", label: "Diabetes-Management" },
  { key: "absaugen", label: "Absaugen" },
  { key: "beatmung", label: "Beatmung" },
  { key: "lagerung_transfer", label: "Lagerung & Transfer" },
] as const;

export const QUALIFICATION_LABELS: Record<string, string> = Object.fromEntries(
  QUALIFICATION_OPTIONS.map((q) => [q.key, q.label])
);

export const SPECIAL_SKILL_LABELS: Record<string, string> = Object.fromEntries(
  SPECIAL_SKILLS_OPTIONS.map((s) => [s.key, s.label])
);

// #76: Eltern und Sitter wählen aus derselben Liste SPECIAL_SKILLS_OPTIONS,
// in derselben Reihenfolge und mit denselben Namen.
export type SpecialSkillKey = (typeof SPECIAL_SKILLS_OPTIONS)[number]["key"];

// "kann" = "kann ich", "nicht" = "mache ich nicht". Keine Angabe = fehlt.
export type SitterSkillAnswer = "kann" | "nicht";

const SKILL_ORDER = new Map<string, number>(SPECIAL_SKILLS_OPTIONS.map((s, i) => [s.key, i]));

export function isSpecialSkillKey(key: string): key is SpecialSkillKey {
  return SKILL_ORDER.has(key);
}

/** Nur Schlüssel aus dem Katalog, ohne Doppelte, in Katalog-Reihenfolge. */
export function normalizeSkillKeys(keys: readonly string[] | null | undefined): SpecialSkillKey[] {
  const unique = new Set((keys ?? []).filter(isSpecialSkillKey));
  return [...unique].sort((a, b) => SKILL_ORDER.get(a)! - SKILL_ORDER.get(b)!);
}

/**
 * Spiegel des Server-Filters in get_matching_sitters: Ein Sitter passt nur,
 * wenn er jede nötige Fähigkeit mit "kann ich" angegeben hat.
 */
export function sitterCoversSkills(
  required: readonly string[],
  answers: Readonly<Record<string, SitterSkillAnswer | undefined>>,
): boolean {
  return required.every((k) => answers[k] === "kann");
}

/** Zeilen aus sitter_special_skills in Antworten umwandeln. */
export function skillAnswersFromRows(
  rows: readonly { skill_key: string; can_do?: boolean | null }[] | null | undefined,
): Partial<Record<SpecialSkillKey, SitterSkillAnswer>> {
  const out: Partial<Record<SpecialSkillKey, SitterSkillAnswer>> = {};
  for (const r of rows ?? []) {
    if (!isSpecialSkillKey(r.skill_key)) continue;
    // Zeilen ohne can_do stammen aus der Zeit vor #76 und heißen "kann ich".
    out[r.skill_key] = r.can_do === false ? "nicht" : "kann";
  }
  return out;
}

/** Antworten in Zeilen für sitter_special_skills umwandeln, Katalog-Reihenfolge. */
export function skillAnswersToRows(
  answers: Readonly<Partial<Record<string, SitterSkillAnswer>>>,
): { skill_key: SpecialSkillKey; can_do: boolean }[] {
  return normalizeSkillKeys(Object.keys(answers))
    .filter((k) => answers[k] === "kann" || answers[k] === "nicht")
    .map((k) => ({ skill_key: k, can_do: answers[k] === "kann" }));
}
