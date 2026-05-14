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
