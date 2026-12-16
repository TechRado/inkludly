export const FEATURE_FLAGS = {
  /** Warteliste-Slot. Standard AUS. Erst nach Entscheidung von Alex einschalten (Plan: 19.02.). */
  premiumWaitlist: false,
  /** Irgendetwas zu Premium sichtbar. In Q1 immer false: nichts Bezahlbares sichtbar. */
  premiumVisible: false,
  /** 2027-Werte freigegeben (nach Bundesrat, Prüfung Alex/QK). false → Rechner zeigt Aktualisierungs-Hinweis statt Beträgen. */
  calculatorRules2027Approved: false,
} as const;

export type FeatureFlag = keyof typeof FEATURE_FLAGS;

/** `?flag_<name>=1` schaltet nur in der Entwicklung eine Vorschau frei. */
export const isFeatureEnabled = (flag: FeatureFlag): boolean => {
  if (import.meta.env.DEV && typeof window !== "undefined") {
    const override = new URLSearchParams(window.location.search).get(`flag_${flag}`);
    if (override === "1") return true;
  }
  return FEATURE_FLAGS[flag];
};
