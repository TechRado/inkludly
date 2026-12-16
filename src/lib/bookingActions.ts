import { supabase } from "@/integrations/supabase/client";
import { bookingWriteError } from "@/lib/bookingWriteError";

/**
 * Zentrale Booking-Mutationen, damit Detailseite und Listen die GLEICHE Logik nutzen.
 * Keine Duplikate – BookingManager / MyBookingsList sollen perspektivisch hierauf umstellen.
 */

export type ActionResult =
  | { ok: true; alreadyDone?: boolean; message?: string }
  | { ok: false; message: string; conflict?: boolean };

/** Sitter: Anfrage bestätigen oder ablehnen. */
export async function respondToBooking(
  bookingId: string,
  status: "confirmed" | "rejected",
  responseNote = "",
): Promise<ActionResult> {
  const { error } = await supabase
    .from("bookings")
    .update({ status, response_note: responseNote })
    .eq("id", bookingId);

  if (error) return { ok: false, message: bookingWriteError(error) };
  return { ok: true };
}

/** Parent ODER Sitter: Zeiten nach Einsatz gegenzeichnen. Konflikt-sicher. */
export async function confirmBookingTimes(
  bookingId: string,
  role: "parent" | "sitter",
): Promise<ActionResult> {
  const column = role === "parent" ? "parent_confirmed_at" : "sitter_confirmed_at";

  // Vorab-Check: schon bestätigt?
  const { data: current } = await supabase
    .from("bookings")
    .select(`${column}`)
    .eq("id", bookingId)
    .maybeSingle();

  if (current && (current as any)[column]) {
    return { ok: true, alreadyDone: true };
  }

  const { error } = await supabase
    .from("bookings")
    .update({ [column]: new Date().toISOString() } as any)
    .eq("id", bookingId)
    .is(column as any, null);

  if (error) {
    const code = (error as any).code;
    const isConflict = code === "23505" || /conflict|duplicate|already/i.test(error.message);
    return {
      ok: false,
      conflict: isConflict,
      message: isConflict
        ? "Dieser Einsatz wurde bereits bestätigt."
        : code === "42501"
          ? "Du bist nicht berechtigt, diese Buchung zu bestätigen."
          : bookingWriteError(error),
    };
  }

  return { ok: true };
}
