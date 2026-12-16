/**
 * Sichtvermerk für ein erweitertes Führungszeugnis.
 * Die Freigabe des Sitter-Profils hängt an `valid_until >= heute`.
 * Eine Zeile in `sitter_verifications` ist dafür nicht nötig.
 */
export { isFuehrungszeugnis } from "../../supabase/functions/_shared/certificateVerification";

export function utcToday(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export function sitterReleaseAllowed(
  validUntil: string | null | undefined,
  today: string,
): boolean {
  if (!validUntil || !/^\d{4}-\d{2}-\d{2}$/.test(validUntil)) return false;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(today)) return false;
  return validUntil >= today;
}

export function sightingIsRecordable(input: {
  viewedOn: string;
  validUntil: string;
}): { ok: true } | { ok: false; reason: "dates_required" | "valid_before_viewed" } {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.viewedOn) || !/^\d{4}-\d{2}-\d{2}$/.test(input.validUntil)) {
    return { ok: false, reason: "dates_required" };
  }
  if (input.validUntil < input.viewedOn) {
    return { ok: false, reason: "valid_before_viewed" };
  }
  return { ok: true };
}

/** Latest `gültig bis` for the sitter, or null when no sighting exists. */
export function latestValidUntil(
  sightings: { sitter_profile_id: string; valid_until: string }[],
  sitterProfileId: string,
): string | null {
  const dates = sightings
    .filter((row) => row.sitter_profile_id === sitterProfileId && row.valid_until)
    .map((row) => row.valid_until)
    .sort();
  return dates.length > 0 ? dates[dates.length - 1] : null;
}

export function profileReleasePatch(
  validUntil: string | null | undefined,
  today: string,
): { is_verified: true; verification_status: "manual_approved" } | null {
  if (!sitterReleaseAllowed(validUntil, today)) return null;
  return { is_verified: true, verification_status: "manual_approved" };
}

export function sightingInsert(input: {
  sitterProfileId: string;
  documentId: string;
  viewedOn: string;
  validUntil: string;
  recordedBy: string | null;
}): {
  table: "fuehrungszeugnis_sightings";
  row: {
    sitter_profile_id: string;
    document_id: string;
    viewed_at: string;
    valid_until: string;
    recorded_by: string | null;
  };
} {
  const check = sightingIsRecordable({
    viewedOn: input.viewedOn,
    validUntil: input.validUntil,
  });
  if (!check.ok) {
    throw new Error(check.reason);
  }
  return {
    table: "fuehrungszeugnis_sightings",
    row: {
      sitter_profile_id: input.sitterProfileId,
      document_id: input.documentId,
      viewed_at: input.viewedOn,
      valid_until: input.validUntil,
      recorded_by: input.recordedBy,
    },
  };
}
