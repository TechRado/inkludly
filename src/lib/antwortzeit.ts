/**
 * F4: Antwortzeit als Text für das Sitter-Profil. Kein Prozentwert.
 * null heißt: nichts anzeigen (zu wenige Erstnachrichten oder zu oft keine Antwort).
 */
export function antwortzeitText(medianStunden: number | null | undefined): string | null {
  if (medianStunden == null || !Number.isFinite(medianStunden) || medianStunden < 0) return null;
  if (medianStunden <= 1) return "Antwortet meist innerhalb einer Stunde";
  if (medianStunden < 24) return `Antwortet meist innerhalb von ${Math.ceil(medianStunden)} Stunden`;
  const tage = Math.ceil(medianStunden / 24);
  return tage === 1 ? "Antwortet meist innerhalb eines Tages" : `Antwortet meist innerhalb von ${tage} Tagen`;
}
