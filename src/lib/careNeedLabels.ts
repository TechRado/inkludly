// Single source of truth for care_need_type labels (UI display).
export const CARE_NEED_LABELS: Record<string, string> = {
  // Neurodivergenz & Entwicklung
  autismus_spektrum: "Autismus-Spektrum",
  autismus_asperger: "Asperger-Autismus",
  autismus_non_speaking: "Non-speaking Autismus",
  autismus_pda: "PDA (Pathological Demand Avoidance)",
  adhs_ads: "ADHS / ADS",
  trisomie_21: "Down-Syndrom",
  geistige_behinderung: "Geist. Behinderung",
  globale_entwicklungsverzoegerung: "Entwicklungsverzögerung",
  sozial_emotionale_stoerungen: "Sozial-emotional",
  fasd: "FASD",
  tourette: "Tourette",
  bindungsstoerung: "Bindungsstörung",
  rett_syndrom: "Rett-Syndrom",
  angelman_syndrom: "Angelman-Syndrom",

  // Körper & Mobilität
  cerebralparese: "Cerebralparese",
  rollstuhl_nutzer: "Rollstuhl",
  spina_bifida: "Spina bifida",
  muskelerkrankungen: "Muskelerkrankung",
  laehmung: "Lähmung",
  prothesen_orthesen: "Prothesen / Orthesen",
  fehlbildungen_dysmelien: "Dysmelien",

  // Sinne & Kommunikation
  hoerschaedigung_gehoerlosigkeit: "Hörschädigung",
  sehbehinderung_blindheit: "Sehbehinderung",
  unterstuetzte_kommunikation: "UK / Talker",
  sprachstoerungen: "Sprachstörungen",

  // Medizinisch
  epilepsie: "Epilepsie",
  diabetes_typ1: "Diabetes Typ 1",
  schwere_allergien: "Allergien",
  chronische_erkrankungen: "Chronisch",
  komplexe_med_beduerfnisse: "Komplexe med. Bedürfnisse",

  // Deprecated (kept for legacy data)
  lernbehinderungen: "Lernbehinderung",
};
