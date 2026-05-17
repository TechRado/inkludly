// Diagnosis hierarchy: parent → sub-types.
// Mirrors expand_sitter_competencies() in DB. A sitter with the parent
// competency automatically matches all sub-types.

export const DIAGNOSIS_SUBTYPES: Record<string, string[]> = {
  autismus_spektrum: [
    "autismus_asperger",
    "autismus_klassisch",
    "autismus_non_speaking",
    "autismus_pda",
  ],
  adhs_ads: ["adhs", "ads"],
  geistige_behinderung: [
    "geistige_mild",
    "geistige_moderat",
    "geistige_schwer",
    "geistige_profound",
  ],
  globale_entwicklungsverzoegerung: [
    "entwicklungsverzoegerung_sprache",
    "entwicklungsverzoegerung_motor",
    "entwicklungsverzoegerung_kognitiv",
  ],
  emotional_sozial: [
    "angststoerung",
    "verhaltensaufaelligkeiten",
    "selektiver_mutismus",
    "bindungsstoerung",
  ],
  fasd: ["fasd_syndrome", "fasd_partial", "fasd_neurodevelopmental"],
  tourette: ["tourette_motor", "tourette_vocal"],
  cerebralparese: [
    "cerebralparese_spastisch",
    "cerebralparese_athetotisch",
    "cerebralparese_ataktisch",
  ],
  rollstuhl_nutzer: ["rollstuhl_vollstaendig", "rollstuhl_partial", "rollstuhl_elektro"],
  laehmung: ["laehmung_vollstaendig", "laehmung_teilweise", "laehmung_spastisch"],
  spina_bifida: ["spina_bifida_offen", "spina_bifida_verborgen", "spina_bifida_hydrozephalus"],
  muskelerkrankungen: ["muskeldystrophie", "sma", "weitere_muskelerkrankung"],
  hoerschaedigung_gehoerlosigkeit: [
    "hoerschaedigung_gehoerenlos",
    "hoerschaedigung_schwerhoerig",
    "hoerschaedigung_hoergeraete",
    "hoerschaedigung_ci",
  ],
  sehbehinderung_blindheit: [
    "sehbehinderung_blind",
    "sehbehinderung_hochgradig",
    "sehbehinderung_funktional",
    "sehbehinderung_hilfsmittel",
  ],
  sprachstoerungen: ["sprachentwicklung", "dysarthrie", "stottern"],
  epilepsie: [
    "epilepsie_generalisiert",
    "epilepsie_fokal",
    "epilepsie_haeufigkeit",
    "epilepsie_trigger",
  ],
  diabetes_typ1: ["diabetes_insulin_pen", "diabetes_insulin_pumpe", "diabetes_monitoring"],
  schwere_allergien: ["allergien_nahrungsmittel", "allergien_medikament", "allergien_anaphylaxie"],
  chronische_erkrankungen: ["asthma_copd", "zystische_fibrose", "herzkrankheit", "weitere_chronisch"],
  komplexe_med_beduerfnisse: [
    "sonde_peg",
    "beatmung_cpap",
    "katheter",
    "wundversorgung",
    "weitere_medizinisch",
  ],
};

export const DIAGNOSIS_PARENT: Record<string, string> = Object.entries(
  DIAGNOSIS_SUBTYPES,
).reduce<Record<string, string>>((acc, [parent, subs]) => {
  for (const s of subs) acc[s] = parent;
  return acc;
}, {});

/**
 * Expand sitter competencies: if sitter has parent, all sub-types are added.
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
