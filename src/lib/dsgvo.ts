/**
 * Zentrale DSGVO-Helpers für Health-Data-Consent (Art. 9 Abs. 2 lit. a DSGVO).
 *
 * Single Source of Truth — wird von ElternProfile, KindDetail und allen
 * weiteren Views genutzt, die Gesundheitsdaten lesen oder schreiben.
 *
 * Wichtig: Consent muss bei JEDEM Health-Data-View geprüft werden, nicht nur
 * einmalig im Onboarding. Ein widerrufener Consent (revoked_at != null) zählt
 * als "kein Consent".
 */

import { supabase } from "@/integrations/supabase/client";
import { logAccess } from "@/lib/auditLog";

const CONSENT_TYPE = "health_data_processing" as const;
const CONSENT_TYPE_CHILD = "health_data_processing_child" as const;
export const CONSENT_DOCUMENT_VERSION = "2026-05-14";

/**
 * Prüft, ob der User aktuell eine gültige Einwilligung zur Verarbeitung von
 * Gesundheitsdaten erteilt hat. Returns false bei fehlendem Consent ODER
 * widerrufenem Consent.
 */
export async function checkHealthConsent(userId: string): Promise<boolean> {
  if (!userId) return false;
  const { data, error } = await supabase
    .from("health_data_consents")
    .select("revoked_at")
    .eq("user_id", userId)
    .eq("consent_type", CONSENT_TYPE)
    .maybeSingle();

  if (error || !data) return false;
  return !data.revoked_at;
}

/**
 * Schreibt eine neue Einwilligung (oder reaktiviert eine widerrufene).
 */
export async function recordHealthConsent(userId: string): Promise<{ error: Error | null }> {
  const { error } = await supabase
    .from("health_data_consents")
    .upsert(
      {
        user_id: userId,
        consent_type: CONSENT_TYPE,
        consented_at: new Date().toISOString(),
        revoked_at: null,
      },
      { onConflict: "user_id,consent_type" },
    );
  return { error: error as unknown as Error | null };
}

/**
 * Widerruft die aktuelle Einwilligung. Setzt revoked_at = now().
 */
export async function revokeHealthConsent(userId: string): Promise<{ error: Error | null }> {
  const { error } = await supabase
    .from("health_data_consents")
    .update({ revoked_at: new Date().toISOString() })
    .eq("user_id", userId)
    .eq("consent_type", CONSENT_TYPE);
  return { error: error as unknown as Error | null };
}

// ---------------------------------------------------------------------------
// Pro-Kind-Consent (Art. 9 DSGVO, Zweckbindung pro Kind)
// ---------------------------------------------------------------------------

/**
 * Prüft, ob der User aktuell eine gültige Einwilligung zur Verarbeitung der
 * Gesundheitsdaten **eines konkreten Kindes** erteilt hat.
 */
export async function checkChildHealthConsent(
  userId: string,
  childId: string,
): Promise<boolean> {
  if (!userId || !childId) return false;
  const { data, error } = await supabase
    .from("health_data_consents")
    .select("revoked_at")
    .eq("user_id", userId)
    .eq("child_id", childId)
    .eq("consent_type", CONSENT_TYPE_CHILD)
    .is("revoked_at", null)
    .maybeSingle();

  if (error || !data) return false;
  return true;
}

interface RecordChildConsentMeta {
  userAgent?: string;
  documentVersion?: string;
  ipAddress?: string;
}

/**
 * Schreibt eine neue Einwilligung pro Kind (oder reaktiviert eine widerrufene).
 * Loggt zusätzlich `consent_granted` im Audit-Trail.
 */
export async function recordChildHealthConsent(
  userId: string,
  childId: string,
  meta: RecordChildConsentMeta = {},
): Promise<{ error: Error | null }> {
  const userAgent =
    meta.userAgent ?? (typeof navigator !== "undefined" ? navigator.userAgent : undefined);
  const documentVersion = meta.documentVersion ?? CONSENT_DOCUMENT_VERSION;

  // Erst eventuelle widerrufene Einträge säubern, dann neuen Eintrag setzen.
  // (Partial-Unique-Index erlaubt nur EINEN aktiven Consent pro user_id+child_id.)
  await supabase
    .from("health_data_consents")
    .delete()
    .eq("user_id", userId)
    .eq("child_id", childId)
    .eq("consent_type", CONSENT_TYPE_CHILD)
    .not("revoked_at", "is", null);

  const { error } = await supabase.from("health_data_consents").insert({
    user_id: userId,
    child_id: childId,
    consent_type: CONSENT_TYPE_CHILD,
    consented_at: new Date().toISOString(),
    revoked_at: null,
    user_agent: userAgent ?? null,
    document_version: documentVersion,
    ip_address: meta.ipAddress ?? null,
  });

  if (!error) {
    void logAccess("consent_granted", "health_data_consent", childId, {
      reason: "child_health_data_consent",
      documentVersion,
    });
  }

  return { error: error as unknown as Error | null };
}

/**
 * Widerruft die Einwilligung für ein Kind, löscht die zugehörigen
 * Gesundheitsdaten am Kind-Datensatz (DSGVO Art. 17) und loggt `consent_revoked`.
 *
 * Schlägt das Löschen der Gesundheitsdaten fehl, wird der Consent-Widerruf
 * zurückgerollt (revoked_at wieder auf NULL gesetzt) und der Fehler
 * zurückgegeben. So bleibt der State konsistent — entweder beides oder nichts.
 */
export async function revokeChildHealthConsent(
  userId: string,
  childId: string,
): Promise<{ error: Error | null; healthDataDeleted: boolean }> {
  const revokedAt = new Date().toISOString();

  const { error: revokeError } = await supabase
    .from("health_data_consents")
    .update({ revoked_at: revokedAt })
    .eq("user_id", userId)
    .eq("child_id", childId)
    .eq("consent_type", CONSENT_TYPE_CHILD)
    .is("revoked_at", null);

  if (revokeError) {
    return {
      error: revokeError as unknown as Error,
      healthDataDeleted: false,
    };
  }

  // Sensible Felder am Kind-Datensatz nullen (Art. 17 DSGVO).
  const { error: wipeError } = await supabase
    .from("children")
    .update({
      health_insurance: null,
      insurance_number: null,
      notes: null,
      // NOT NULL in der DB: leeres Array statt null, sonst schlägt das Leeren fehl
      diagnoses: [],
      care_level: null,
      mental_cognitive_needs: [],
      physical_medical_needs: [],
    })
    .eq("id", childId)
    .eq("parent_id", userId);

  if (wipeError) {
    // Rollback: Consent-Widerruf rückgängig machen, damit der State konsistent
    // bleibt (Consent ist noch aktiv, da Daten nicht gelöscht werden konnten).
    const { error: rollbackError } = await supabase
      .from("health_data_consents")
      .update({ revoked_at: null })
      .eq("user_id", userId)
      .eq("child_id", childId)
      .eq("consent_type", CONSENT_TYPE_CHILD)
      .eq("revoked_at", revokedAt);

    if (rollbackError) {
      console.error(
        "[dsgvo] CRITICAL: Health-Data-Wipe fehlgeschlagen UND Rollback fehlgeschlagen.",
        { wipeError, rollbackError, userId, childId },
      );
    }

    return {
      error: wipeError as unknown as Error,
      healthDataDeleted: false,
    };
  }

  // Förderbedarfe aus der Auswahl liegen in einer eigenen Tabelle.
  const { error: needsError } = await supabase
    .from("child_care_needs")
    .delete()
    .eq("child_id", childId);
  if (needsError) {
    console.error("[dsgvo] child_care_needs konnten nicht gelöscht werden.", { childId });
    return { error: needsError as unknown as Error, healthDataDeleted: false };
  }

  // #76: Fähigkeiten, die das Kind braucht, beschreiben auch den Bedarf.
  const { error: skillsError } = await supabase
    .from("child_required_skills")
    .delete()
    .eq("child_id", childId);
  if (skillsError) {
    console.error("[dsgvo] child_required_skills konnten nicht gelöscht werden.", { childId });
    return { error: skillsError as unknown as Error, healthDataDeleted: false };
  }

  void logAccess("consent_revoked", "health_data_consent", childId, {
    reason: "child_health_data_consent",
    healthDataDeleted: true,
  });

  return { error: null, healthDataDeleted: true };
}
