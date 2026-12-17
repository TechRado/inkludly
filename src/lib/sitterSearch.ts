import { CARE_NEED_LABELS } from "@/lib/careNeedLabels";

// Höchster Umkreis für Suche und Sitterprofil. Die DB prüft dasselbe
// (CHECK sitter_profiles_max_radius_km_range, 1 bis 50).
export const MAX_RADIUS_KM = 50;
export const MIN_RADIUS_KM = 1;

// Die Suche zeigt zuerst so viele Sitter, danach je so viele mehr.
export const SEARCH_PAGE_SIZE = 5;

export const SEARCH_EMPTY_TEXT =
  "Gerade gibt es noch keinen passenden Sitter in eurer Nähe. Wir sind neu und wachsen. Schaut in ein paar Tagen wieder rein.";

// Eltern ohne PLZ oder mit PLZ ohne Geodaten: der Server findet dann nie
// jemanden. Das ist ein fehlendes Profilfeld, kein leerer Markt.
export const SEARCH_MISSING_PLZ_TITLE = "Bitte tragt eure PLZ im Profil ein.";
export const SEARCH_MISSING_PLZ_TEXT =
  "Wir zeigen euch Sitter bis 50 km um eure PLZ. Ohne PLZ können wir keine Entfernung rechnen. Steht sie schon drin, prüft bitte, ob sie stimmt.";
export const SEARCH_MISSING_PLZ_LINK = "PLZ eintragen";

export const SEARCH_ERROR_TEXT = "Die Suche konnte nicht geladen werden.";
export const SEARCH_RETRY_LABEL = "Erneut versuchen";

export const SEARCH_SHOW_MORE_LABEL = "Weitere passende Sitter anzeigen";

export function clampRadiusKm(value: number | null | undefined, fallback = 10): number {
  const n = typeof value === "number" && Number.isFinite(value) ? Math.round(value) : fallback;
  return Math.min(MAX_RADIUS_KM, Math.max(MIN_RADIUS_KM, n));
}

// Entfernung kommt vom Server schon auf ganze km gerundet. Hier nur absichern.
export function roundedDistanceKm(distance: number | string | null | undefined): number | null {
  if (distance === null || distance === undefined || distance === "") return null;
  const n = typeof distance === "number" ? distance : Number(distance);
  if (!Number.isFinite(n)) return null;
  return Math.round(n);
}

export function distanceLabel(distanceKm: number | null): string | null {
  if (distanceKm === null) return null;
  if (distanceKm < 1) return "unter 1 km";
  return `ca. ${distanceKm} km`;
}

// Eine Zeile statt Prozentwert, zum Beispiel
// "Passt zu: Autismus-Spektrum, UK / Talker · ca. 8 km".
export function matchSummaryLine(matchedNeeds: string[], distanceKm: number | null): string | null {
  const labels = [...new Set(matchedNeeds)].map((n) => CARE_NEED_LABELS[n] || n);
  const distance = distanceLabel(distanceKm);
  const parts: string[] = [];
  if (labels.length > 0) parts.push(`Passt zu: ${labels.join(", ")}`);
  if (distance) parts.push(labels.length > 0 ? distance : `${distance} entfernt`);
  return parts.length > 0 ? parts.join(" · ") : null;
}

// Zusätzlicher Umkreis-Filter in der Suche ("all" = bis 50 km, das macht
// schon der Server).
export function withinRadiusFilter(distanceKm: number | null, radius: string): boolean {
  if (radius === "all") return true;
  const limit = Number(radius);
  if (!Number.isFinite(limit)) return true;
  return distanceKm !== null && distanceKm <= limit;
}
