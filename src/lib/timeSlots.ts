import { MINUTES_PER_DAY, durationMinutes, toMinutes } from "@/lib/timeRange";

// Single source of truth for the availability blocks sitters tick in the
// weekly grid and parents book from. Previously three copies disagreed
// (the booking dialog used 08–12 / 12–18 / 18–23 while sitters were shown
// 07–12 / 12–17 / 17–23); these are the times sitters actually committed to.

export type TimeSlotType = "vormittags" | "nachmittags" | "abends" | "nachts";

export interface TimeSlotDefinition {
  value: TimeSlotType;
  label: string;
  start: string; // HH:MM
  end: string;   // HH:MM
  endsNextDay: boolean;
}

export const TIME_SLOTS: TimeSlotDefinition[] = [
  { value: "vormittags", label: "Vormittags", start: "07:00", end: "12:00", endsNextDay: false },
  { value: "nachmittags", label: "Nachmittags", start: "12:00", end: "17:00", endsNextDay: false },
  { value: "abends", label: "Abends", start: "17:00", end: "23:00", endsNextDay: false },
  { value: "nachts", label: "Nachts", start: "23:00", end: "07:00", endsNextDay: true },
];

export function getTimeSlot(value: TimeSlotType): TimeSlotDefinition {
  const slot = TIME_SLOTS.find((s) => s.value === value);
  if (!slot) throw new Error(`Unknown time slot: ${value}`);
  return slot;
}

export function formatSlotTimes(slot: TimeSlotDefinition): string {
  return `${slot.start}–${slot.end}`;
}

export interface SlotBookingTimes {
  /** ISO weekday (Monday = 0) the booking actually takes place on. */
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  endsNextDay: boolean;
}

/**
 * Validates a requested start/end inside `slot` on ISO weekday `dayOfWeek`
 * and maps it to the stored booking fields, or returns null if invalid.
 *
 * Night-block times after midnight belong to the following weekday:
 * "Monday night 01:00–05:00" is stored as Tuesday 01:00–05:00, so a
 * booking's own day, times and ends_next_day flag stay unambiguous.
 */
export function resolveSlotBooking(
  slot: TimeSlotDefinition,
  dayOfWeek: number,
  startTime: string,
  endTime: string,
): SlotBookingTimes | null {
  const slotStart = toMinutes(slot.start);
  const slotLength = durationMinutes(slot.start, slot.end, slot.endsNextDay);
  // Position of a time-of-day inside the block, measured from the block start.
  const offsetInSlot = (t: string) => (toMinutes(t) - slotStart + MINUTES_PER_DAY) % MINUTES_PER_DAY;

  const relStart = offsetInSlot(startTime);
  const relEnd = offsetInSlot(endTime);
  if (!(relStart < relEnd && relEnd <= slotLength)) return null;

  const absStart = slotStart + relStart;
  const absEnd = slotStart + relEnd;
  const start = startTime.slice(0, 5);
  const end = endTime.slice(0, 5);

  if (absStart >= MINUTES_PER_DAY) {
    return { dayOfWeek: (dayOfWeek + 1) % 7, startTime: start, endTime: end, endsNextDay: false };
  }
  return { dayOfWeek, startTime: start, endTime: end, endsNextDay: absEnd >= MINUTES_PER_DAY };
}
