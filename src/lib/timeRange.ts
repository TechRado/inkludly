// Time-of-day ranges ("HH:MM" or "HH:MM:SS") that may cross midnight.
//
// Availability slots, bookings and manual trackings store start/end as
// time-of-day plus an explicit `ends_next_day` flag. The flag is explicit
// on purpose: treating "end before start" as overnight would make a typo
// like 17:00–09:00 bill as 16 hours. Without the flag, end-before-start is
// invalid.

export const MINUTES_PER_DAY = 24 * 60;

export function toMinutes(time: string): number {
  const [h, m] = time.slice(0, 5).split(":").map(Number);
  return h * 60 + m;
}

/** Raw length in minutes. Can be <= 0 for an invalid unflagged range. */
export function durationMinutes(start: string, end: string, endsNextDay = false): number {
  const offset = endsNextDay ? MINUTES_PER_DAY : 0;
  return toMinutes(end) + offset - toMinutes(start);
}

/** A range is valid if it has positive length and lasts less than a day. */
export function isValidTimeRange(start: string, end: string, endsNextDay = false): boolean {
  const d = durationMinutes(start, end, endsNextDay);
  return d > 0 && d < MINUTES_PER_DAY;
}

/** Hours to bill. Invalid ranges bill 0 rather than a negative or inflated amount. */
export function billableHours(start: string, end: string, endsNextDay = false): number {
  if (!isValidTimeRange(start, end, endsNextDay)) return 0;
  return durationMinutes(start, end, endsNextDay) / 60;
}

export function formatTimeRange(start: string, end: string, endsNextDay = false): string {
  const base = `${start.slice(0, 5)}–${end.slice(0, 5)}`;
  return endsNextDay ? `${base} (+1 Tag)` : base;
}

export interface TimeRangeInput {
  start: string;
  end: string;
  endsNextDay?: boolean;
  /** Shift the whole range by whole days, e.g. -1 for yesterday's range. */
  dayOffset?: number;
}

function toInterval(r: TimeRangeInput): [number, number] {
  const shift = (r.dayOffset ?? 0) * MINUTES_PER_DAY;
  const startMin = toMinutes(r.start) + shift;
  return [startMin, startMin + durationMinutes(r.start, r.end, r.endsNextDay)];
}

/** Half-open overlap: back-to-back ranges (17:00 end, 17:00 start) don't overlap. */
export function rangesOverlap(a: TimeRangeInput, b: TimeRangeInput): boolean {
  const [aStart, aEnd] = toInterval(a);
  const [bStart, bEnd] = toInterval(b);
  return aStart < bEnd && aEnd > bStart;
}
