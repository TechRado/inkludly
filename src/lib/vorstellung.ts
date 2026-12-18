/**
 * Vorstellungstext im Sitterprofil (Entscheidung Alex, 18.12.2026).
 * Jeder Sitter, ob Fachkraft oder Privatperson, schreibt, warum er oder sie
 * geeignet ist. Gespeichert in profiles.bio. Kurzfassung auf der Karte in der
 * Suche, voller Text auf der Profilseite.
 */
export const VORSTELLUNG_MIN_ZEICHEN = 150;
export const VORSTELLUNG_KURZ_ZEICHEN = 140;

export const VORSTELLUNG_LABEL = "Deine Vorstellung: Warum bist du geeignet?";
export const VORSTELLUNG_PLACEHOLDER =
  "Erzähl Eltern, was du mitbringst. Zum Beispiel: Erfahrung mit einem eigenen Kind mit Behinderung, im Beruf, im Ehrenamt oder in der Familie. Was macht dir Freude? Worauf achtest du?";
export const VORSTELLUNG_HINWEIS = `Mindestens ${VORSTELLUNG_MIN_ZEICHEN} Zeichen, etwa drei Sätze. Eltern sehen in der Suche den Anfang und auf deinem Profil den ganzen Text.`;
export const VORSTELLUNG_FEHLT = "Bitte schreib, warum du geeignet bist";
export const VORSTELLUNG_ZU_KURZ = `Mindestens ${VORSTELLUNG_MIN_ZEICHEN} Zeichen, damit Eltern dich kennenlernen`;
export const VORSTELLUNG_DETAIL_TITEL = "Warum ich geeignet bin";

/** Kurzfassung für die Karte: am Wortende kürzen, mit "…". */
export function vorstellungKurz(text: string | null | undefined, max = VORSTELLUNG_KURZ_ZEICHEN): string | null {
  const t = (text ?? "").replace(/\s+/g, " ").trim();
  if (!t) return null;
  if (t.length <= max) return t;
  const cut = t.slice(0, max);
  const lastSpace = cut.lastIndexOf(" ");
  return `${(lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).replace(/[\s,.;:!?-]+$/, "")} …`;
}
