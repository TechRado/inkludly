/**
 * Gemeinsame Adress-Formatierung für PDF-Ausgabe und UI-Vorschau.
 * Beide Seiten müssen identisch formatieren, damit die Live-Bestätigung
 * in der Vorschau exakt dem späteren PDF-Inhalt entspricht.
 */

export const normWhitespace = (v: string | undefined | null): string =>
  (v ?? "").replace(/\s+/g, " ").trim();

export const composeStreetLine = (
  street: string | undefined | null,
  houseNumber: string | undefined | null,
  legacy?: string | undefined | null,
): string => {
  const s = normWhitespace(street);
  const h = normWhitespace(houseNumber).replace(/^(nr\.?|no\.?)\s*/i, "");
  if (s && h) return `${s} ${h}`;
  if (s) return s;
  if (h) return h;
  return normWhitespace(legacy);
};

export const composePlzCity = (
  plz: string | undefined | null,
  city: string | undefined | null,
): string => {
  const p = normWhitespace(plz).replace(/\s+/g, "");
  const c = normWhitespace(city);
  if (p && c) return `${p} ${c}`;
  return p || c;
};

export const composeAddressOneLine = (
  streetLine: string,
  plzCity: string,
): string => [streetLine, plzCity].filter(Boolean).join(", ");
