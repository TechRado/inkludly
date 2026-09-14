import { supabase } from "@/integrations/supabase/client";
import { durationMinutes, isValidTimeRange, rangesOverlap, toMinutes } from "@/lib/timeRange";
import { toIsoWeekday } from "@/lib/dateUtils";

export const MAX_TRACKING_HOURS = 10;

export interface TimeRange {
  date: string;       // YYYY-MM-DD
  startTime: string;  // HH:MM
  endTime: string;    // HH:MM
  /** End time falls on the day after `date`. */
  endsNextDay?: boolean;
}

export interface ValidationResult {
  ok: boolean;
  error?: string;
}

/** Shift a local YYYY-MM-DD date by whole days. */
function addDays(date: string, days: number): string {
  const d = new Date(`${date}T12:00:00`);
  d.setDate(d.getDate() + days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/**
 * Plausibility checks for a sitter time entry:
 * 1. End must be after start (overnight only with endsNextDay)
 * 2. Date+endTime must not be in the future
 * 3. Duration must be ≤ 10h
 * 4. Must not overlap existing trackings or bookings of the same sitter,
 *    including ones from the neighbouring days that cross midnight
 */
export async function validateTrackingTime(
  range: TimeRange,
  sitterProfileId: string,
  options: {
    excludeTrackingId?: string;
    excludeBookingId?: string;
  } = {},
): Promise<ValidationResult> {
  const { date, startTime, endTime } = range;
  const endsNextDay = range.endsNextDay ?? false;
  const self = { start: startTime, end: endTime, endsNextDay };

  // 1. Valid range
  if (!isValidTimeRange(startTime, endTime, endsNextDay)) {
    return {
      ok: false,
      error: endsNextDay
        ? "Mit „endet am nächsten Tag“ muss der Einsatz kürzer als 24 Stunden sein."
        : "Endzeit muss nach der Startzeit liegen. Geht der Einsatz über Mitternacht, setze das Häkchen „endet am nächsten Tag“.",
    };
  }

  // 2. Not in the future (date+endTime, on the next day if flagged)
  const endDate = endsNextDay ? addDays(date, 1) : date;
  const endDateTime = new Date(`${endDate}T${endTime.slice(0, 5)}:00`);
  if (endDateTime.getTime() > Date.now()) {
    return { ok: false, error: "Der Einsatz darf nicht in der Zukunft liegen." };
  }

  // 3. Max 10 hours
  if (durationMinutes(startTime, endTime, endsNextDay) > MAX_TRACKING_HOURS * 60) {
    return {
      ok: false,
      error: `Ein Einsatz darf maximal ${MAX_TRACKING_HOURS} Stunden dauern. Bitte teile längere Zeiträume in mehrere Einsätze auf.`,
    };
  }

  // 4. Overlap with other manual_trackings for the same sitter.
  // Neighbouring days matter once ranges can cross midnight.
  const prevDate = addDays(date, -1);
  const nextDate = addDays(date, 1);
  const { data: trackings } = await supabase
    .from("manual_trackings")
    .select("id, date, start_time, end_time, ends_next_day")
    .eq("sitter_profile_id", sitterProfileId)
    .in("date", [prevDate, date, nextDate]);

  const dayOffsetOf = (d: string) => (d === prevDate ? -1 : d === nextDate ? 1 : 0);
  const overlapsTracking = (trackings ?? []).some((t) => {
    if (options.excludeTrackingId && t.id === options.excludeTrackingId) return false;
    return rangesOverlap(self, {
      start: t.start_time as string,
      end: t.end_time as string,
      endsNextDay: !!t.ends_next_day,
      dayOffset: dayOffsetOf(t.date as string),
    });
  });
  if (overlapsTracking) {
    return {
      ok: false,
      error: "Es gibt bereits einen erfassten Einsatz für diesen Zeitraum. Eine Fachkraft kann nicht gleichzeitig bei zwei Familien sein.",
    };
  }

  // 5. Overlap with bookings for the same sitter (actual_start/end if present)
  const dayStart = `${date}T00:00:00`;
  const dayEnd = `${date}T23:59:59`;
  const { data: bookings } = await supabase
    .from("bookings")
    .select("id, actual_start, actual_end, day_of_week, start_time, end_time, ends_next_day, status")
    .eq("sitter_profile_id", sitterProfileId)
    .or(`actual_start.gte.${dayStart},actual_start.lte.${dayEnd}`);

  const dayMidnight = new Date(`${date}T00:00:00`).getTime();
  const selfStart = toMinutes(startTime);
  const selfEnd = selfStart + durationMinutes(startTime, endTime, endsNextDay);
  // bookings.day_of_week is ISO (Monday = 0); JS getDay() is Sunday = 0.
  const dow = toIsoWeekday(new Date(`${date}T12:00:00`).getDay());
  const prevDow = (dow + 6) % 7;
  const nextDow = (dow + 1) % 7;

  const overlapsBooking = (bookings ?? []).some((b) => {
    if (options.excludeBookingId && b.id === options.excludeBookingId) return false;
    if (b.status === "cancelled" || b.status === "rejected") return false;

    if (b.actual_start && b.actual_end) {
      // Real timestamps already carry the date, so midnight needs no flag:
      // measure both ends in minutes from this entry's local midnight.
      const bStart = (new Date(b.actual_start).getTime() - dayMidnight) / 60000;
      const bEnd = (new Date(b.actual_end).getTime() - dayMidnight) / 60000;
      return selfStart < bEnd && selfEnd > bStart;
    }

    if (!b.start_time || !b.end_time) return false;
    const other = {
      start: b.start_time as string,
      end: b.end_time as string,
      endsNextDay: !!b.ends_next_day,
    };
    if (b.day_of_week === dow && rangesOverlap(self, other)) return true;
    if (b.day_of_week === prevDow && rangesOverlap(self, { ...other, dayOffset: -1 })) return true;
    if (b.day_of_week === nextDow && rangesOverlap(self, { ...other, dayOffset: 1 })) return true;
    return false;
  });
  if (overlapsBooking) {
    return {
      ok: false,
      error: "An diesem Tag existiert bereits eine Buchung im selben Zeitfenster für diese Fachkraft.",
    };
  }

  return { ok: true };
}
