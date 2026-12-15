import { supabase } from "@/integrations/supabase/client";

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

  if (error) return { ok: false, message: error.message };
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
          : error.message,
    };
  }

  return { ok: true };
}

/**
 * Start/End setzen nur die eigene Rolle-Spalte.
 * Status + actual_start/actual_end setzt der DB-Trigger guard_booking_update,
 * sobald beide Seiten bestätigt haben.
 *
 * Callers: Dashboard.tsx, SitterDashboardView.tsx, MyBookingsList.tsx
 * Existing module — extended. Writes bookings.parent_* / sitter_* timestamps (ISO timestamptz).
 * User instruction: "Okay, mach bitte, die nächsten Action Points, die jetzt am wichtigsten sind, die dir auffallen, und setz sie als Codebase auch um, bitte."
 */
export async function startBookingSession(
  bookingId: string,
  role: "parent" | "sitter",
): Promise<ActionResult> {
  const column = role === "parent" ? "parent_started_at" : "sitter_started_at";
  const { data: current, error: readErr } = await supabase
    .from("bookings")
    .select("parent_started_at, sitter_started_at, status")
    .eq("id", bookingId)
    .maybeSingle();

  if (readErr) return { ok: false, message: readErr.message };
  if (!current) return { ok: false, message: "Buchung nicht gefunden." };
  if ((current as Record<string, unknown>)[column]) {
    return { ok: true, alreadyDone: true, message: "Start bereits bestätigt." };
  }

  const { error } = await supabase
    .from("bookings")
    .update({ [column]: new Date().toISOString() } as never)
    .eq("id", bookingId)
    .is(column as never, null);

  if (error) {
    return {
      ok: false,
      message:
        (error as { code?: string }).code === "42501"
          ? "Du bist nicht berechtigt, diesen Einsatz zu starten."
          : error.message,
    };
  }

  const other =
    role === "parent" ? current.sitter_started_at : current.parent_started_at;
  return {
    ok: true,
    message: other
      ? "Einsatz gestartet — beide Seiten haben bestätigt."
      : "Start bestätigt — warte auf die Gegenseite.",
  };
}

export async function endBookingSession(
  bookingId: string,
  role: "parent" | "sitter",
): Promise<ActionResult> {
  const column = role === "parent" ? "parent_ended_at" : "sitter_ended_at";
  const { data: current, error: readErr } = await supabase
    .from("bookings")
    .select("parent_ended_at, sitter_ended_at, status")
    .eq("id", bookingId)
    .maybeSingle();

  if (readErr) return { ok: false, message: readErr.message };
  if (!current) return { ok: false, message: "Buchung nicht gefunden." };
  if ((current as Record<string, unknown>)[column]) {
    return { ok: true, alreadyDone: true, message: "Ende bereits bestätigt." };
  }

  const { error } = await supabase
    .from("bookings")
    .update({ [column]: new Date().toISOString() } as never)
    .eq("id", bookingId)
    .is(column as never, null);

  if (error) {
    return {
      ok: false,
      message:
        (error as { code?: string }).code === "42501"
          ? "Du bist nicht berechtigt, diesen Einsatz zu beenden."
          : error.message,
    };
  }

  const other = role === "parent" ? current.sitter_ended_at : current.parent_ended_at;
  return {
    ok: true,
    message: other
      ? "Einsatz abgeschlossen — bereit zur Abrechnung."
      : "Ende bestätigt — warte auf die Gegenseite.",
  };
}
