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
): boolean {
  const blob = `${documentType ?? ""} ${educationLabel ?? ""}`.toLowerCase();
  return blob.includes("fuehrungszeugnis") || blob.includes("führungszeugnis");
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

/**
 * Only move a document into the admin's "KI-geprüft" queue.
 * Leave `validated` and `rejected` untouched so a replay cannot overwrite
 * an admin decision.
 */
export function nextDocumentStatus(current: string | null | undefined): "ai_checked" | null {
  if (current === "pending" || current === "ai_checked") return "ai_checked";
  return null;
}
