const TRIGGER_TEXT: Record<string, string> = {
  INKLUDLY_BOOKING_END_NOT_REACHED: "Abschluss ist erst nach Terminende möglich",
  INKLUDLY_SIGNATURE_MISSING: "Abschluss braucht die Unterschrift der Fachkraft",
  INKLUDLY_BOOKING_START_NOT_REACHED: "Nicht erschienen ist erst nach Terminbeginn möglich",
  INKLUDLY_REVIEW_NEEDS_FAMILY: "Bewertung ist erst möglich, wenn die Familie den Abschluss bestätigt hat",
  INKLUDLY_COMPLETION_NOT_CONFIRMED: "Der Abschluss lässt sich jetzt nicht bestätigen",
};

/** Nur eigene Trigger-Codes werden übersetzt. Alles andere bleibt allgemein. */
export function bookingWriteError(error: { message?: string } | null | undefined): string {
  const message = error?.message ?? "";
  for (const [code, text] of Object.entries(TRIGGER_TEXT)) {
    if (message.includes(code)) return text;
  }
  return "Das hat nicht geklappt. Bitte später erneut versuchen.";
}
