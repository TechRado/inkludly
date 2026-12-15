// Day-of-week helpers.
// Bookings (TimeSlotGrid) store day_of_week with Monday=0 … Sunday=6 (ISO).
// JS Date.getDay() returns Sunday=0 … Saturday=6 — convert with toIsoWeekday().
// Callers of Berlin helpers: CreateBillingDialog.tsx (service dates), BillingAssistant.tsx.
// Existing file — extended only. No data-file I/O. Date format: YYYY-MM-DD / HH:MM (Europe/Berlin).
// User instruction: "Okay, mach bitte, die nächsten Action Points, die jetzt am wichtigsten sind, die dir auffallen, und setz sie als Codebase auch um, bitte."

export const DAYS_SHORT = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"]; // Monday=0

export const BERLIN_TZ = "Europe/Berlin";

export function toIsoWeekday(jsDay: number): number {
  return jsDay === 0 ? 6 : jsDay - 1;
}

/** YYYY-MM-DD in Europe/Berlin — never use toISOString().slice(0, 10) for local service dates. */
export function formatBerlinDateISO(input: string | Date): string {
  const d = typeof input === "string" ? new Date(input) : input;
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: BERLIN_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
}

/** HH:MM in Europe/Berlin. */
export function formatBerlinHHMM(input: string | Date): string {
  const d = typeof input === "string" ? new Date(input) : input;
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat("de-DE", {
    timeZone: BERLIN_TZ,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(d);
}
