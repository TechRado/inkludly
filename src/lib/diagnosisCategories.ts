// Hierarchische Diagnosen-Kategorien für DiagnosisSelector.
// Parent-IDs entsprechen care_need_type Enum-Werten (matching-relevant).
// Children sind Sub-Typen, die via expand_sitter_competencies() vom Parent abgedeckt werden.

import type { Database } from "@/integrations/supabase/types";

export type CareNeedType = Database["public"]["Enums"]["care_need_type"];

export interface DiagnoseItem {
  id: CareNeedType;
  label: string;
  description?: string;
  children?: DiagnoseItem[];
}

export interface DiagnosisCategory {
  id: string;
  label: string;
  icon: string;
  color: "blue" | "yellow" | "purple" | "red";
  items: DiagnoseItem[];
}

export const DIAGNOSIS_CATEGORIES: DiagnosisCategory[] = [
  {
    id: "neurodivergence",
    label: "Neurodivergenz & Entwicklung",
    icon: "🧠",
    color: "blue",
    items: [
      {
        id: "autismus_spektrum",
        label: "Autismus-Spektrum",
        description: "Verschiedene Formen von Autismus",
        children: [
          { id: "autismus_asperger", label: "Asperger (High-functioning)" },
          { id: "autismus_klassisch", label: "Klassisch (mittlere Unterstützung)" },
          { id: "autismus_non_speaking", label: "Non-speaking (nonverbal)" },
          { id: "autismus_pda", label: "PDA (Pathological Demand Avoidance)" },
        ],
      },
      {
        id: "adhs_ads",
        label: "ADHS / ADS",
        description: "Aufmerksamkeits-Defizit",
        children: [
          { id: "adhs", label: "ADHS (mit Hyperaktivität)" },
          { id: "ads", label: "ADS (ohne Hyperaktivität)" },
        ],
      },
      { id: "trisomie_21", label: "Down-Syndrom (Trisomie 21)" },
      {
        id: "geistige_behinderung",
        label: "Geistige Behinderung",
        description: "Funktionale Schweregrade",
        children: [
          { id: "geistige_mild", label: "Mild (überwiegend selbstständig)" },
          { id: "geistige_moderat", label: "Moderat (teilweise Unterstützung)" },
          { id: "geistige_schwer", label: "Schwer (intensive Unterstützung)" },
          { id: "geistige_profound", label: "Profound (maximale Unterstützung)" },
        ],
      },
      {
        id: "globale_entwicklungsverzoegerung",
        label: "Entwicklungsverzögerung",
        description: "Verzögerung in einem oder mehreren Bereichen",
        children: [
          { id: "globale_entwicklungsverzoegerung", label: "Global (überall)" },
          { id: "entwicklungsverzoegerung_sprache", label: "Sprache" },
          { id: "entwicklungsverzoegerung_motor", label: "Motorisch" },
          { id: "entwicklungsverzoegerung_kognitiv", label: "Kognitiv" },
        ],
      },
      {
        id: "emotional_sozial",
        label: "Emotional-soziale Störungen",
        children: [
          { id: "angststoerung", label: "Angststörung" },
          { id: "verhaltensaufaelligkeiten", label: "Verhaltensauffälligkeiten / Aggression" },
          { id: "selektiver_mutismus", label: "Selektiver Mutismus" },
          { id: "bindungsstoerung", label: "Bindungsstörung / Trauma" },
        ],
      },
      {
        id: "fasd",
        label: "FASD",
        description: "Fetal Alcohol Spectrum Disorder",
        children: [
          { id: "fasd_syndrome", label: "Fetales Alkoholsyndrom (FAS)" },
          { id: "fasd_partial", label: "Partielles FAS (pFAS)" },
          { id: "fasd_neurodevelopmental", label: "ARND (Neurodevelopmental)" },
        ],
      },
      {
        id: "tourette",
        label: "Tourette-Syndrom",
        children: [
          { id: "tourette_motor", label: "Motor-Tics" },
          { id: "tourette_vocal", label: "Vokal-Tics" },
        ],
      },
      { id: "rett_syndrom", label: "Rett-Syndrom" },
      { id: "angelman_syndrom", label: "Angelman-Syndrom" },
    ],
  },
  {
    id: "physical",
    label: "Körper & Mobilität",
    icon: "♿",
    color: "yellow",
    items: [
      {
        id: "cerebralparese",
        label: "Cerebralparese",
        children: [
          { id: "cerebralparese_spastisch", label: "Spastisch" },
          { id: "cerebralparese_athetotisch", label: "Athetotisch" },
          { id: "cerebralparese_ataktisch", label: "Ataktisch" },
        ],
      },
      {
        id: "rollstuhl_nutzer",
        label: "Rollstuhl-Nutzer:in",
        children: [
          { id: "rollstuhl_vollstaendig", label: "Vollständig abhängig (24/7)" },
          { id: "rollstuhl_partial", label: "Partial (Hybrid-Mobilität)" },
          { id: "rollstuhl_elektro", label: "Elektro-Rollstuhl" },
        ],
      },
      {
        id: "laehmung",
        label: "Lähmung / Paresen",
        children: [
          { id: "laehmung_vollstaendig", label: "Vollständig" },
          { id: "laehmung_teilweise", label: "Teilweise" },
          { id: "laehmung_spastisch", label: "Spastisch" },
        ],
      },
      {
        id: "spina_bifida",
        label: "Spina Bifida",
        children: [
          { id: "spina_bifida_offen", label: "Offen (Myelomeningozele)" },
          { id: "spina_bifida_verborgen", label: "Verborgen (Occulta)" },
          { id: "spina_bifida_hydrozephalus", label: "Mit Hydrozephalus" },
        ],
      },
      {
        id: "muskelerkrankungen",
        label: "Muskelerkrankungen",
        children: [
          { id: "muskeldystrophie", label: "Muskeldystrophie" },
          { id: "sma", label: "Spinale Muskelatrophie (SMA)" },
          { id: "weitere_muskelerkrankung", label: "Weitere Muskelerkrankung" },
        ],
      },
      { id: "prothesen_orthesen", label: "Prothesen / Orthesen" },
    ],
  },
  {
    id: "senses",
    label: "Sinne & Kommunikation",
    icon: "👁️",
    color: "purple",
    items: [
      {
        id: "hoerschaedigung_gehoerlosigkeit",
        label: "Hörschädigung / Gehörlosigkeit",
        children: [
          { id: "hoerschaedigung_gehoerenlos", label: "Gehörlos (bilateral profund)" },
          { id: "hoerschaedigung_schwerhoerig", label: "Schwerhörig" },
          { id: "hoerschaedigung_hoergeraete", label: "Mit Hörgeräten" },
          { id: "hoerschaedigung_ci", label: "Mit Cochlea-Implantat" },
        ],
      },
      {
        id: "sehbehinderung_blindheit",
        label: "Sehbehinderung / Blindheit",
        children: [
          { id: "sehbehinderung_blind", label: "Blind (praktisch/legal)" },
          { id: "sehbehinderung_hochgradig", label: "Hochgradig sehbehindert" },
          { id: "sehbehinderung_funktional", label: "Funktional sehbehindert" },
          { id: "sehbehinderung_hilfsmittel", label: "Mit Hilfsmitteln" },
        ],
      },
      { id: "gebaerdensprache", label: "Gebärdensprache" },
      { id: "unterstuetzte_kommunikation", label: "AAC / Talker (Unterstützte Kommunikation)" },
      {
        id: "sprachstoerungen",
        label: "Sprachstörungen",
        children: [
          { id: "sprachentwicklung", label: "Sprachentwicklungsstörung" },
          { id: "dysarthrie", label: "Dysarthrie" },
          { id: "stottern", label: "Stottern" },
        ],
      },
    ],
  },
  {
    id: "medical",
    label: "Medizinisch & Komplex",
    icon: "❤️",
    color: "red",
    items: [
      {
        id: "epilepsie",
        label: "⚠️ Epilepsie",
        description: "Anfallrisiko — Sitter-Training erforderlich",
        children: [
          { id: "epilepsie_generalisiert", label: "Generalisiert" },
          { id: "epilepsie_fokal", label: "Fokal" },
          { id: "epilepsie_haeufigkeit", label: "Tägliche Anfälle" },
          { id: "epilepsie_trigger", label: "Mit bekannten Triggern" },
        ],
      },
      {
        id: "diabetes_typ1",
        label: "⚠️ Diabetes Typ 1",
        description: "Insulin-abhängig — Monitoring erforderlich",
        children: [
          { id: "diabetes_insulin_pen", label: "Insulin-Pen" },
          { id: "diabetes_insulin_pumpe", label: "Insulin-Pumpe" },
          { id: "diabetes_monitoring", label: "Häufiges BZ-Monitoring" },
        ],
      },
      {
        id: "schwere_allergien",
        label: "Schwere Allergien",
        children: [
          { id: "allergien_nahrungsmittel", label: "Nahrungsmittel" },
          { id: "allergien_medikament", label: "Medikamente" },
          { id: "allergien_anaphylaxie", label: "Anaphylaxie (EpiPen!)" },
        ],
      },
      {
        id: "chronische_erkrankungen",
        label: "Chronische Erkrankungen",
        children: [
          { id: "asthma_copd", label: "Asthma / COPD" },
          { id: "zystische_fibrose", label: "Zystische Fibrose" },
          { id: "herzkrankheit", label: "Herzkrankheit" },
          { id: "weitere_chronisch", label: "Weitere chronische Erkrankung" },
        ],
      },
      {
        id: "komplexe_med_beduerfnisse",
        label: "Komplexe medizinische Bedürfnisse",
        children: [
          { id: "sonde_peg", label: "Sonde (PEG / NG)" },
          { id: "beatmung_cpap", label: "Beatmung (CPAP / BiPAP / invasiv)" },
          { id: "katheter", label: "Katheter / Katheterisierung" },
          { id: "wundversorgung", label: "Wundversorgung / Stoma" },
          { id: "weitere_medizinisch", label: "Weitere Komplexität" },
        ],
      },
    ],
  },
];

// Critical diagnoses requiring special warning
export const CRITICAL_DIAGNOSES: CareNeedType[] = [
  "epilepsie",
  "epilepsie_generalisiert",
  "epilepsie_fokal",
  "epilepsie_haeufigkeit",
  "epilepsie_trigger",
  "diabetes_typ1",
  "diabetes_insulin_pen",
  "diabetes_insulin_pumpe",
  "diabetes_monitoring",
  "allergien_anaphylaxie",
  "beatmung_cpap",
] as CareNeedType[];
