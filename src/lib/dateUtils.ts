// Day-of-week helpers.
// Bookings (TimeSlotGrid) store day_of_week with Monday=0 … Sunday=6 (ISO).
// JS Date.getDay() returns Sunday=0 … Saturday=6 — convert with toIsoWeekday().

export const DAYS_SHORT = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"]; // Monday=0

export function toIsoWeekday(jsDay: number): number {
  return jsDay === 0 ? 6 : jsDay - 1;
}
