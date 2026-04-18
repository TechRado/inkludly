import { supabase } from "@/integrations/supabase/client";

export const MAX_TRACKING_HOURS = 10;

export interface TimeRange {
  date: string;       // YYYY-MM-DD
  startTime: string;  // HH:MM
  endTime: string;    // HH:MM
}

const toMinutes = (t: string): number => {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
};

export const minutesBetween = (start: string, end: string): number =>
  toMinutes(end) - toMinutes(start);

export interface ValidationResult {
  ok: boolean;
  error?: string;
}

/**
 * Plausibility checks for a sitter time entry:
 * 1. End must be after start
 * 2. Date+endTime must not be in the future
 * 3. Duration must be ≤ 10h
 * 4. Must not overlap existing trackings or bookings of the same sitter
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

  // 1. End > Start
  const startMin = toMinutes(startTime);
  const endMin = toMinutes(endTime);
  if (endMin <= startMin) {
    return { ok: false, error: "Endzeit muss nach der Startzeit liegen." };
  }

  // 2. Not in the future (date+endTime)
  const endDateTime = new Date(`${date}T${endTime}:00`);
  if (endDateTime.getTime() > Date.now()) {
    return { ok: false, error: "Der Einsatz darf nicht in der Zukunft liegen." };
  }

  // 3. Max 10 hours
  if (endMin - startMin > MAX_TRACKING_HOURS * 60) {
    return {
      ok: false,
      error: `Ein Einsatz darf maximal ${MAX_TRACKING_HOURS} Stunden dauern. Bitte teile längere Zeiträume in mehrere Einsätze auf.`,
    };
  }

  // 4. Overlap with other manual_trackings for same sitter on same date
  const { data: trackings } = await supabase
    .from("manual_trackings")
    .select("id, start_time, end_time")
    .eq("sitter_profile_id", sitterProfileId)
    .eq("date", date);

  const overlapsTracking = (trackings ?? []).some((t) => {
    if (options.excludeTrackingId && t.id === options.excludeTrackingId) return false;
    const tStart = toMinutes((t.start_time as string).slice(0, 5));
    const tEnd = toMinutes((t.end_time as string).slice(0, 5));
    return startMin < tEnd && endMin > tStart;
  });
  if (overlapsTracking) {
    return {
      ok: false,
      error: "Es gibt bereits einen erfassten Einsatz für diesen Zeitraum. Eine Fachkraft kann nicht gleichzeitig bei zwei Familien sein.",
    };
  }

  // 5. Overlap with bookings for same sitter on same date (using actual_start/end if present)
  const dayStart = `${date}T00:00:00`;
  const dayEnd = `${date}T23:59:59`;
  const { data: bookings } = await supabase
    .from("bookings")
    .select("id, actual_start, actual_end, day_of_week, start_time, end_time, status")
    .eq("sitter_profile_id", sitterProfileId)
    .or(`actual_start.gte.${dayStart},actual_start.lte.${dayEnd}`);

  const dow = new Date(`${date}T12:00:00`).getDay();
  const overlapsBooking = (bookings ?? []).some((b) => {
    if (options.excludeBookingId && b.id === options.excludeBookingId) return false;
    if (b.status === "cancelled" || b.status === "rejected") return false;

    let bStartMin: number | null = null;
    let bEndMin: number | null = null;
    if (b.actual_start && b.actual_end) {
      const s = new Date(b.actual_start);
      const e = new Date(b.actual_end);
      if (s.toISOString().slice(0, 10) !== date) return false;
      bStartMin = s.getHours() * 60 + s.getMinutes();
      bEndMin = e.getHours() * 60 + e.getMinutes();
    } else if (b.day_of_week === dow && b.start_time && b.end_time) {
      bStartMin = toMinutes((b.start_time as string).slice(0, 5));
      bEndMin = toMinutes((b.end_time as string).slice(0, 5));
    } else {
      return false;
    }
    return startMin < bEndMin && endMin > bStartMin;
  });
  if (overlapsBooking) {
    return {
      ok: false,
      error: "An diesem Tag existiert bereits eine Buchung im selben Zeitfenster für diese Fachkraft.",
    };
  }

  return { ok: true };
}
