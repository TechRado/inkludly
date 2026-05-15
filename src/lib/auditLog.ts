import { supabase } from "@/integrations/supabase/client";

/**
 * DSGVO Art. 5 Abs. 2 — Rechenschaftspflicht.
 * Schreibt einen unveränderlichen Audit-Eintrag, wenn auf sensible Daten
 * (Gesundheitsdaten Art. 9 DSGVO, Versichertennummern, Sitter-Zertifikate,
 * Consent-Aktionen, PDF-Exports) zugegriffen wird.
 *
 * Niemals werfen — Logging darf den User-Flow nie blockieren.
 *
 * Schema-Hinweis: `audit_logs` hat (action, target_type, target_id, user_id,
 * metadata jsonb, timestamp). Zusatzfelder (user_role, user_agent, app_version,
 * reason, success, ip_address) werden in `metadata` mitgeschrieben — kein
 * Schema-Change nötig.
 */

export const APP_VERSION = "2026.05.14";

/**
 * SHA-256 Hash eines Blobs als hex-String.
 * Wird in audit_logs.metadata.pdfHash protokolliert, um Manipulation
 * eines exportierten Dokuments nachträglich erkennen zu können
 * (Best-Practice §126b BGB / DSGVO Art. 32).
 */
export async function sha256Hex(blob: Blob): Promise<string> {
  try {
    const buf = await blob.arrayBuffer();
    const digest = await crypto.subtle.digest("SHA-256", buf);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  } catch {
    return "";
  }
}

export type AuditAction =
  // Legacy / spezifische Aktionen (bleiben weiter unterstützt)
  | "view_child_diagnosis"
  | "view_child_insurance"
  | "view_sitter_certificate"
  | "generate_billing_pdf"
  | "approve_sitter_document"
  // Generische CRUD- und DSGVO-Aktionen
  | "view"
  | "create"
  | "update"
  | "delete"
  | "export"
  | "consent_granted"
  | "consent_revoked";

export type AuditTargetType =
  | "child"
  | "sitter_document"
  | "billing"
  | "sitter_profile"
  | "child_diagnosis"
  | "medical_notes"
  | "insurance_number"
  | "health_data_consent"
  | "billing_pdf";

export type AuditUserRole = "eltern" | "fachkraft" | "admin" | "unknown";

export interface AuditMetadata {
  userRole?: AuditUserRole;
  reason?: string;
  ipAddress?: string;
  success?: boolean;
  // beliebige weitere Schlüssel werden mitgeschrieben
  [key: string]: unknown;
}

const ROLE_CACHE_TTL_MS = 5 * 60 * 1000; // 5 Minuten — Rollenwechsel innerhalb der Session abdecken
let cachedRole: { userId: string; role: AuditUserRole; expiresAt: number } | null = null;

async function resolveRole(userId: string): Promise<AuditUserRole> {
  const now = Date.now();
  if (cachedRole?.userId === userId && cachedRole.expiresAt > now) {
    return cachedRole.role;
  }
  try {
    const { data } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", userId);
    const roles = (data ?? []).map((r) => r.role as string);
    let role: AuditUserRole = "unknown";
    if (roles.includes("admin")) role = "admin";
    else if (roles.includes("fachkraft")) role = "fachkraft";
    else if (roles.includes("eltern")) role = "eltern";
    cachedRole = { userId, role, expiresAt: now + ROLE_CACHE_TTL_MS };
    return role;
  } catch {
    return "unknown";
  }
}

export async function logAccess(
  action: AuditAction,
  targetType: AuditTargetType,
  targetId: string | null,
  metadata: AuditMetadata = {},
): Promise<void> {
  try {
    const { data: sess } = await supabase.auth.getSession();
    const userId = sess.session?.user?.id;
    if (!userId) return;

    const userRole = metadata.userRole ?? (await resolveRole(userId));

    const enrichedMetadata = {
      success: true,
      ...metadata,
      userRole,
      userAgent:
        typeof navigator !== "undefined" ? navigator.userAgent : "server",
      appVersion: APP_VERSION,
    };

    await supabase.from("audit_logs").insert({
      user_id: userId,
      action,
      target_type: targetType,
      target_id: targetId,
      metadata: enrichedMetadata as never,
    });
  } catch (e) {
    // intentional swallow — audit muss best-effort sein
    console.warn("audit log failed", e);
  }
}
