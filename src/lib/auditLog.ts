import { supabase } from "@/integrations/supabase/client";

/**
 * DSGVO Art. 5 Abs. 2 — Rechenschaftspflicht.
 * Schreibt einen unveränderlichen Audit-Eintrag wenn auf sensible Daten
 * (Gesundheitsdaten Art. 9 DSGVO, Versichertennummern, Sitter-Zertifikate) zugegriffen wird.
 *
 * Niemals werfen — Logging darf den User-Flow nie blockieren.
 */
export type AuditAction =
  | "view_child_diagnosis"
  | "view_child_insurance"
  | "view_sitter_certificate"
  | "generate_billing_pdf"
  | "approve_sitter_document";

export type AuditTargetType = "child" | "sitter_document" | "billing" | "sitter_profile";

export async function logAccess(
  action: AuditAction,
  targetType: AuditTargetType,
  targetId: string | null,
  metadata: Record<string, unknown> = {},
): Promise<void> {
  try {
    const { data: sess } = await supabase.auth.getSession();
    const userId = sess.session?.user?.id;
    if (!userId) return;

    await supabase.from("audit_logs").insert({
      user_id: userId,
      action,
      target_type: targetType,
      target_id: targetId,
      metadata: metadata as never,
    });
  } catch (e) {
    // intentional swallow — audit muss best-effort sein
    console.warn("audit log failed", e);
  }
}
