/**
 * Decision rules for verify-certificate.
 *
 * The client never supplies the storage path. Callers must load the document
 * by id, confirm profiles.user_id matches the JWT subject, and only then use
 * the file_path stored on that row.
 *
 * Erweiterte Führungszeugnisse are never sent to the AI gateway.
 * An AI result is only a suggestion: it must not set sitter_profiles.is_verified
 * or sitter_profiles.verification_status. An admin releases those fields.
 */

/** Shortest TTL that still lets the AI gateway fetch the object once. */
export const SIGNED_URL_TTL_SECONDS = 60;

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_RE.test(value);
}

/**
 * True for the document type stored by the uploader (`fuehrungszeugnis`)
 * and for labels such as "Erweitertes Führungszeugnis".
 */
export function isFuehrungszeugnis(
  documentType: string | null | undefined,
  educationLabel?: string | null,
  filePath?: string | null,
): boolean {
  const blob = `${documentType ?? ""} ${educationLabel ?? ""} ${filePath ?? ""}`.toLowerCase();
  return blob.includes("fuehrungszeugnis") || blob.includes("führungszeugnis");
}

/**
 * Type used for routing. A client-supplied type is not an argument:
 * Führungszeugnis stored as qualification still stays out of the model
 * when the upload row's label or file path says so.
 */
export function storedDocumentType(input: {
  documentType: string | null | undefined;
  educationLabel?: string | null;
  filePath?: string | null;
}): string {
  if (isFuehrungszeugnis(input.documentType, input.educationLabel, input.filePath)) {
    return "fuehrungszeugnis";
  }
  const stored = input.documentType?.trim();
  return stored || "qualification";
}

export function reviewRoute(input: {
  aiEnabled: boolean;
  documentType: string | null | undefined;
  educationLabel?: string | null;
  filePath?: string | null;
  /** Ignored. Present so a caller cannot accidentally switch the route. */
  clientDocumentType?: string | null;
}): DocumentRoute {
  void input.clientDocumentType;
  const documentType = storedDocumentType(input);
  if (!input.aiEnabled) return "manual_review";
  return routeDocument({ documentType, educationLabel: input.educationLabel });
}

export type DocumentRoute = "manual_review" | "ai_suggestion";

export function routeDocument(input: {
  documentType: string | null | undefined;
  educationLabel?: string | null;
}): DocumentRoute {
  return isFuehrungszeugnis(input.documentType, input.educationLabel)
    ? "manual_review"
    : "ai_suggestion";
}

/**
 * Storage objects live at `{auth.uid}/{filename}`.
 * The first segment must be the caller, and `..` cannot escape that folder.
 */
export function filePathBelongsToUser(
  filePath: string | null | undefined,
  userId: string | null | undefined,
): boolean {
  if (typeof filePath !== "string" || typeof userId !== "string") return false;
  const path = filePath.trim();
  const uid = userId.trim();
  if (!path || !uid) return false;
  if (path.includes("\\") || path.includes("\0")) return false;
  if (path.startsWith("/") || path.startsWith("./")) return false;

  const segments = path.split("/");
  if (segments.length < 2) return false;
  if (segments.some((segment) => segment === "" || segment === "." || segment === "..")) {
    return false;
  }
  if (segments[0].toLowerCase() !== uid.toLowerCase()) return false;
  return true;
}

export function callerMayAccessDocument(input: {
  authUserId: string | null | undefined;
  ownerUserId: string | null | undefined;
  filePath: string | null | undefined;
}): boolean {
  if (typeof input.authUserId !== "string" || typeof input.ownerUserId !== "string") {
    return false;
  }
  if (input.authUserId.trim().toLowerCase() !== input.ownerUserId.trim().toLowerCase()) {
    return false;
  }
  return filePathBelongsToUser(input.filePath, input.authUserId);
}

export type AiSuggestionDecision = {
  confidenceScore: number;
  educationMatch: boolean;
  /** Stored on sitter_verifications. Never "verified". */
  verificationStatus: "ai_checked";
  /** Stored on sitter_documents. Never "validated". */
  documentStatus: "ai_checked";
  verificationSource: "referenz" | "formal";
  /**
   * The AI path must not write sitter_profiles.is_verified
   * or sitter_profiles.verification_status.
   */
  profileUpdate: null;
};

/**
 * Confidence is advisory only. High confidence does not validate the document
 * and does not verify the sitter profile.
 */
export function aiSuggestionDecision(input: {
  confidenceScore: number | null | undefined;
  educationMatch: boolean | null | undefined;
  educationLabel: string | null | undefined;
  documentType: string | null | undefined;
}): AiSuggestionDecision {
  const raw = typeof input.confidenceScore === "number" && Number.isFinite(input.confidenceScore)
    ? Math.round(input.confidenceScore)
    : 0;
  let confidenceScore = Math.max(0, Math.min(100, raw));
  const educationMatch = input.educationMatch !== false;
  const documentType = input.documentType || "qualification";

  if (!educationMatch && input.educationLabel && documentType === "qualification") {
    confidenceScore = Math.max(0, confidenceScore - 20);
  }

  return {
    confidenceScore,
    educationMatch,
    verificationStatus: "ai_checked",
    documentStatus: "ai_checked",
    verificationSource: documentType === "arbeitszeugnis" ? "referenz" : "formal",
    profileUpdate: null,
  };
}

export function certificateAiReviewEnabled(raw: string | null | undefined): boolean {
  return raw === "true";
}

/** Authenticated calls to verify-certificate, per user, in the window below. */
export const CERTIFICATE_REVIEW_LIMIT = 10;
export const CERTIFICATE_REVIEW_WINDOW_SECONDS = 60 * 60;

export function certificateRateLimitAllows(attemptsInWindow: number): boolean {
  if (!Number.isFinite(attemptsInWindow) || attemptsInWindow < 0) return false;
  return attemptsInWindow < CERTIFICATE_REVIEW_LIMIT;
}

/**
 * Preview hosts from src/integrations/supabase/previewAuthStorage.ts.
 * Exact production origins plus those zones. No wildcard origin.
 */
const LOVABLE_PREVIEW_ZONES = [
  "lovableproject.com",
  "lovableproject-dev.com",
  "lovable.app",
  "gpt-eng.com",
  "gptengineer.run",
] as const;

export function corsAllowOrigin(origin: string | null | undefined): string | null {
  if (typeof origin !== "string" || origin !== origin.trim() || origin.includes("\\")) return null;
  let url: URL;
  try {
    url = new URL(origin);
  } catch {
    return null;
  }
  if (url.origin !== origin) return null;
  if (origin === "https://inkludly.de" || origin === "https://www.inkludly.de") return origin;
  if (url.protocol !== "https:") return null;
  const host = url.hostname.toLowerCase();
  const preview = LOVABLE_PREVIEW_ZONES.some((zone) => host === zone || host.endsWith(`.${zone}`));
  return preview ? origin : null;
}

export function corsHeadersFor(origin: string | null | undefined): Record<string, string> {
  const headers: Record<string, string> = {
    "Access-Control-Allow-Headers":
      "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    Vary: "Origin",
  };
  const allowed = corsAllowOrigin(origin);
  if (allowed) headers["Access-Control-Allow-Origin"] = allowed;
  return headers;
}

/**
 * Only move a document into the admin's "KI-geprüft" queue.
 * Leave `validated` and `rejected` untouched so a replay cannot overwrite
 * an admin decision.
 */
export function nextDocumentStatus(current: string | null | undefined): "ai_checked" | null {
  if (current === "pending" || current === "ai_checked") return "ai_checked";
  return null;
}
