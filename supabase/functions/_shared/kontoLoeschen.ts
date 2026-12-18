// Konto selbst löschen (F7). Reine Logik ohne Deno-APIs, damit vitest sie prüfen kann.

/** Alle Buckets legen Dateien unter `${user_id}/...` ab. */
export const KONTO_BUCKETS = ["avatars", "sitter-documents", "billing-pdfs"] as const;

/** Der Nutzer tippt dieses Wort zur Bestätigung. */
export const BESTAETIGUNGSWORT = "LÖSCHEN";

export function bestaetigungOk(body: unknown): boolean {
  if (!body || typeof body !== "object") return false;
  const wert = (body as Record<string, unknown>).bestaetigung;
  return typeof wert === "string" && wert.trim().toLocaleUpperCase("de-DE") === BESTAETIGUNGSWORT;
}

/** Nur Pfade im eigenen Ordner, nie fremde Dateien. */
export function eigenePfade(userId: string, namen: string[]): string[] {
  if (!/^[0-9a-f-]{36}$/i.test(userId)) return [];
  return namen
    .filter((n) => typeof n === "string" && n.length > 0 && !n.includes("/") && n !== "." && n !== "..")
    .map((n) => `${userId}/${n}`);
}

/** Antworttexte ohne interne Details. */
export const KONTO_FEHLER = {
  unauthorized: "Bitte melde dich an.",
  bestaetigung: "Bitte bestätige mit dem Wort LÖSCHEN.",
  admin: "Admin-Konten können nicht selbst gelöscht werden.",
  fehler: "Das Konto konnte nicht gelöscht werden. Bitte schreib uns.",
} as const;
