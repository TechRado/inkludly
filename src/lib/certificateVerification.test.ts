import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  SIGNED_URL_TTL_SECONDS,
  aiSuggestionDecision,
  callerMayAccessDocument,
  filePathBelongsToUser,
  isFuehrungszeugnis,
  isUuid,
  nextDocumentStatus,
  routeDocument,
  certificateAiReviewEnabled,
  certificateRateLimitAllows,
  corsAllowOrigin,
  corsHeadersFor,
  reviewRoute,
  storedDocumentType,
} from "../../supabase/functions/_shared/certificateVerification";

const OWNER = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";

describe("callerMayAccessDocument", () => {
  it("allows the owner when the stored path starts with their user id", () => {
    expect(callerMayAccessDocument({
      authUserId: OWNER,
      ownerUserId: OWNER.toUpperCase(),
      filePath: `${OWNER}/1710000000_zeugnis.pdf`,
    })).toBe(true);
  });

  it("rejects a document owned by someone else", () => {
    expect(callerMayAccessDocument({
      authUserId: OWNER,
      ownerUserId: OTHER,
      filePath: `${OWNER}/1710000000_zeugnis.pdf`,
    })).toBe(false);
  });

  it("rejects a matching owner whose stored path points at another user", () => {
    expect(callerMayAccessDocument({
      authUserId: OWNER,
      ownerUserId: OWNER,
      filePath: `${OTHER}/secret.pdf`,
    })).toBe(false);
  });

  it("rejects a missing document owner", () => {
    expect(callerMayAccessDocument({
      authUserId: OWNER,
      ownerUserId: null,
      filePath: `${OWNER}/file.pdf`,
    })).toBe(false);
  });
});

describe("filePathBelongsToUser", () => {
  it("rejects traversal out of the user folder", () => {
    expect(filePathBelongsToUser(`${OWNER}/../${OTHER}/secret.pdf`, OWNER)).toBe(false);
    expect(filePathBelongsToUser(`${OTHER}/secret.pdf`, OWNER)).toBe(false);
    expect(filePathBelongsToUser(`/${OWNER}/file.pdf`, OWNER)).toBe(false);
    expect(filePathBelongsToUser(`${OWNER}`, OWNER)).toBe(false);
    expect(filePathBelongsToUser(`${OWNER}/`, OWNER)).toBe(false);
    expect(filePathBelongsToUser("", OWNER)).toBe(false);
  });

  it("allows a nested file that stays under the user prefix", () => {
    expect(filePathBelongsToUser(`${OWNER}/extra/file.pdf`, OWNER)).toBe(true);
  });
});

describe("Führungszeugnis routing", () => {
  it("routes the stored document type to manual review", () => {
    expect(isFuehrungszeugnis("fuehrungszeugnis")).toBe(true);
    expect(routeDocument({ documentType: "fuehrungszeugnis" })).toBe("manual_review");
    expect(routeDocument({
      documentType: "qualification",
      educationLabel: "Erweitertes Führungszeugnis",
    })).toBe("manual_review");
  });

  it("still sends qualification documents to the suggestion flow", () => {
    for (const documentType of ["qualification", "erste_hilfe_kind", "spezial_zertifikat"]) {
      expect(routeDocument({ documentType })).toBe("ai_suggestion");
    }
  });

  it("never sends Ausweis or Praxisnachweise to the AI (#77)", () => {
    for (const documentType of ["ausweis", "praxisnachweis", "arbeitszeugnis", "Ausweis"]) {
      expect(routeDocument({ documentType })).toBe("manual_review");
      expect(reviewRoute({ aiEnabled: true, documentType })).toBe("manual_review");
    }
  });
});

describe("AI suggestion", () => {
  it("never validates the document or verifies the profile, even at full confidence", () => {
    const decision = aiSuggestionDecision({
      confidenceScore: 100,
      educationMatch: true,
      educationLabel: "Erzieher/in",
      documentType: "qualification",
    });

    expect(decision.verificationStatus).toBe("ai_checked");
    expect(decision.documentStatus).toBe("ai_checked");
    expect(decision.profileUpdate).toBeNull();
    expect(decision.confidenceScore).toBe(100);
  });

  it("keeps a low score as a suggestion instead of a rejection", () => {
    const decision = aiSuggestionDecision({
      confidenceScore: 10,
      educationMatch: false,
      educationLabel: "Pflegefachkraft",
      documentType: "qualification",
    });

    expect(decision.verificationStatus).toBe("ai_checked");
    expect(decision.documentStatus).toBe("ai_checked");
    expect(decision.confidenceScore).toBe(0);
    expect(decision.educationMatch).toBe(false);
  });

  it("marks Arbeitszeugnisse as referenz suggestions", () => {
    expect(aiSuggestionDecision({
      confidenceScore: 88,
      educationMatch: true,
      educationLabel: null,
      documentType: "arbeitszeugnis",
    }).verificationSource).toBe("referenz");
  });

  it("does not overwrite an admin decision on the document", () => {
    expect(nextDocumentStatus("pending")).toBe("ai_checked");
    expect(nextDocumentStatus("ai_checked")).toBe("ai_checked");
    expect(nextDocumentStatus("validated")).toBeNull();
    expect(nextDocumentStatus("rejected")).toBeNull();
  });
});

describe("AI review flag", () => {
  it("stays off unless the server value is exactly true", () => {
    expect(certificateAiReviewEnabled(undefined)).toBe(false);
    expect(certificateAiReviewEnabled(null)).toBe(false);
    expect(certificateAiReviewEnabled("")).toBe(false);
    expect(certificateAiReviewEnabled("false")).toBe(false);
    expect(certificateAiReviewEnabled("TRUE")).toBe(false);
    expect(certificateAiReviewEnabled("1")).toBe(false);
    expect(certificateAiReviewEnabled("true")).toBe(true);
  });

  it("does not ask Arbeitszeugnis prompts for diagnoses or Behinderungsbilder", () => {
    const source = readFileSync(
      resolve("supabase/functions/verify-certificate/index.ts"),
      "utf8",
    );
    const system = source.slice(
      source.indexOf('if (documentType === "arbeitszeugnis")'),
      source.indexOf("return `Du bist ein Experte für die Verifizierung"),
    );
    const user = source.slice(
      source.indexOf("Analysiere dieses Arbeitszeugnis"),
      source.indexOf("Analysiere dieses Dokument"),
    );
    expect(system).not.toMatch(/Diagnosen/);
    expect(system).not.toMatch(/Behinderungsbilder/);
    expect(user).not.toMatch(/Diagnosen/);
    expect(user).not.toMatch(/Behinderungsbilder/);
    expect(source.indexOf("certificateAiReviewEnabled(")).toBeGreaterThan(-1);
    expect(source.indexOf("manual_review: true")).toBeLessThan(source.indexOf("ai.gateway.lovable.dev"));
    expect(source.indexOf("certificateAiReviewEnabled(")).toBeLessThan(source.indexOf("ai.gateway.lovable.dev"));
    expect(source).toMatch(/Wartet auf Einsicht durch inkludly/);
    expect(source).not.toMatch(/geprüft/);
    for (const documentType of ["qualification", "arbeitszeugnis", "erste_hilfe_kind", "spezial_zertifikat", "fuehrungszeugnis"]) {
      expect(reviewRoute({ aiEnabled: false, documentType })).toBe("manual_review");
    }
  });

  it("hides AI skill accept controls while the frontend flag is off", () => {
    const flags = readFileSync(resolve("src/config/flags.ts"), "utf8");
    const profile = readFileSync(resolve("src/pages/SitterProfile.tsx"), "utf8");
    const suggestions = readFileSync(resolve("src/components/AiSkillSuggestions.tsx"), "utf8");
    expect(flags).toMatch(/export const aiVerificationEnabled = false/);
    expect(flags).toMatch(/accept_ai_skill_suggestion/);
    expect(flags).toMatch(/AiSkillSuggestions/);
    const copy = readFileSync(resolve("src/lib/verificationCopy.ts"), "utf8");
    expect(copy).toMatch(/MANUAL_REVIEW_LABEL = "Wartet auf Einsicht durch inkludly"/);
    expect(copy).not.toMatch(/Wird manuell geprüft/);
    expect(profile).toMatch(/MANUAL_REVIEW_LABEL/);
    expect(profile).toMatch(/aiVerificationEnabled && aiSuggestions\.length > 0/);
    expect(profile).not.toMatch(/accept_ai_skill_suggestion/);
    expect(suggestions).toMatch(/if \(!aiVerificationEnabled/);
  });
});

describe("document type, rate limit and CORS", () => {
  it("does not let a client qualification label bypass a stored Führungszeugnis", () => {
    expect(reviewRoute({
      aiEnabled: true,
      documentType: "fuehrungszeugnis",
      clientDocumentType: "qualification",
    })).toBe("manual_review");
    expect(reviewRoute({
      aiEnabled: true,
      documentType: "qualification",
      educationLabel: "Erweitertes Führungszeugnis",
      clientDocumentType: "qualification",
    })).toBe("manual_review");
    expect(reviewRoute({
      aiEnabled: true,
      documentType: "qualification",
      filePath: "11111111-1111-4111-8111-111111111111/fuehrungszeugnis.pdf",
      clientDocumentType: "qualification",
    })).toBe("manual_review");
    expect(storedDocumentType({
      documentType: "qualification",
      educationLabel: "Erweitertes Führungszeugnis",
    })).toBe("fuehrungszeugnis");
  });

  it("rejects the eleventh call in the window and foreign origins", () => {
    expect(certificateRateLimitAllows(9)).toBe(true);
    expect(certificateRateLimitAllows(10)).toBe(false);
    expect(certificateRateLimitAllows(Number.NaN)).toBe(false);
    const hook = readFileSync(resolve("supabase/functions/auth-email-hook/index.ts"), "utf8");
    const projectUrl = hook.match(/SAMPLE_PROJECT_URL = "([^"]+)"/)?.[1];
    expect(projectUrl).toBe("https://spezial-sitter-connect.lovable.app");
    expect(corsAllowOrigin("https://inkludly.de")).toBe("https://inkludly.de");
    expect(corsAllowOrigin("https://www.inkludly.de")).toBe("https://www.inkludly.de");
    expect(corsAllowOrigin(projectUrl)).toBe(projectUrl);
    expect(corsAllowOrigin("https://id-preview--550e8400-e29b-41d4-a716-446655440000.lovableproject.com")).toBeNull();
    expect(corsAllowOrigin("https://other.lovable.app")).toBeNull();
    expect(corsAllowOrigin("http://inkludly.de")).toBeNull();
    expect(corsAllowOrigin("https://inkludly.de.evil.com")).toBeNull();
    expect(corsAllowOrigin("https://evil.example")).toBeNull();
    expect(corsAllowOrigin("https://lovable.app.evil.com")).toBeNull();
    expect(corsHeadersFor("https://evil.example")["Access-Control-Allow-Origin"]).toBeUndefined();
  });

  it("normalizes a Führungszeugnis that was uploaded as qualification", () => {
    const migration = readFileSync(
      resolve("supabase/migrations/20261216000600_fuehrungszeugnis_sighting.sql"),
      "utf8",
    );
    expect(migration).toMatch(/normalize_fuehrungszeugnis_document_type/);
    expect(migration).toMatch(/certificate_review_attempts/);
    expect(migration).toMatch(/NEW\.document_type := 'fuehrungszeugnis'/);
  });
});

describe("request contract", () => {
  it("accepts only uuid document ids", () => {
    expect(isUuid(OWNER)).toBe(true);
    expect(isUuid("not-a-uuid")).toBe(false);
    expect(isUuid(`${OWNER}/file.pdf`)).toBe(false);
  });

  it("keeps the signed url ttl at 60 seconds", () => {
    expect(SIGNED_URL_TTL_SECONDS).toBe(60);
  });

  it("does not let the edge function verify a profile or trust a client file path", () => {
    const source = readFileSync(
      resolve("supabase/functions/verify-certificate/index.ts"),
      "utf8",
    );

    expect(source).not.toMatch(/is_verified/);
    expect(source).not.toMatch(/verification_status/);
    expect(source).not.toMatch(/is_ai_verified/);
    expect(source).not.toMatch(/createSignedUrl\([^)]*600\)/);
    expect(source).toMatch(/SIGNED_URL_TTL_SECONDS/);
    expect(source).toMatch(/reviewRoute\(/);
    expect(source).toMatch(/storedDocumentType\(/);
    expect(source).toMatch(/createSignedUrl\(filePath, SIGNED_URL_TTL_SECONDS\)/);
    expect(source).not.toMatch(/Analysiere dieses erweiterte Führungszeugnis/);
    expect(source).not.toMatch(/body\??\.document_type/);
    expect(source).not.toMatch(/"Access-Control-Allow-Origin": "\*"/);
    expect(source.indexOf("reviewRoute(")).toBeLessThan(source.indexOf("createSignedUrl("));
    expect(source.indexOf("consume_certificate_review_attempt")).toBeLessThan(source.indexOf("ai.gateway.lovable.dev"));
    expect(source.indexOf("reviewRoute(")).toBeLessThan(source.indexOf("ai.gateway.lovable.dev"));

    const caller = readFileSync(resolve("src/pages/SitterProfile.tsx"), "utf8");
    const invoke = caller.slice(caller.indexOf('invoke("verify-certificate"'));
    expect(invoke.slice(0, 250)).not.toMatch(/file_path/);
    expect(invoke).toMatch(/document_id:\s*docData\.id/);

    const detail = readFileSync(resolve("src/pages/SitterDetail.tsx"), "utf8");
    // Nur von einem Menschen eingesehene Referenzen, gefiltert in der Datenbank.
    expect(detail).toMatch(/rpc\("get_sitter_referenzen"/);
    const referenzen = readFileSync(resolve("supabase/migrations/20261218000100_referenzen_fuer_eltern.sql"), "utf8");
    expect(referenzen).toMatch(/v\.verification_source = 'referenz'\s+AND v\.status = 'admin_confirmed'/);
    expect(detail).not.toMatch(/is_ai_verified/);
    expect(detail).not.toMatch(/KI-vorgeprüft/);

    const badge = readFileSync(resolve("src/components/NachweisHaken.tsx"), "utf8");
    const card = readFileSync(resolve("src/components/SitterCard.tsx"), "utf8");
    expect(badge).not.toMatch(/KI-vorgeprüft/);
    expect(badge).toMatch(/if \(!nachweis\?\.haken\) return null/);
    expect(card).not.toMatch(/KI-vorgeprüft/);
    expect(card).not.toMatch(/is_ai_verified/);
    expect(card).toMatch(/NachweisHakenButton nachweis=\{nachweis\}/);
    // #78: Ranking nur noch im Server, die Karte rechnet keine Punkte.
    expect(card).not.toMatch(/verificationRankingPoints/);

    expect(source).toMatch(/authClient\s*\.from\("sitter_documents"\)/);
    expect(source).toMatch(/error: "Internal error"/);
    expect(source).not.toMatch(/Unknown error/);
    expect(source).toMatch(/idempotent/);
    const serviceRead = source.indexOf('createClient(supabaseUrl, serviceRoleKey)');
    const docRead = source.indexOf('authClient\n      .from("sitter_documents")');
    expect(docRead).toBeGreaterThan(-1);
    expect(serviceRead).toBeGreaterThan(docRead);
  });
});

describe("verification reset migration", () => {
  const migration = readFileSync(
    resolve("supabase/migrations/20261216000200_verify_certificate_no_auto_verify.sql"),
    "utf8",
  );
  const rollback = readFileSync(
    resolve("supabase/rollbacks/20261216000200_rollback.sql"),
    "utf8",
  );

  it("backs rows up before it changes them", () => {
    const backupAt = migration.indexOf("INSERT INTO public.verification_reset_backup_20261216");
    const profileUpdate = migration.indexOf("UPDATE public.sitter_profiles");
    const competencyUpdate = migration.indexOf("UPDATE public.sitter_care_competencies");
    expect(backupAt).toBeGreaterThan(-1);
    expect(backupAt).toBeLessThan(profileUpdate);
    expect(backupAt).toBeLessThan(competencyUpdate);
    expect(migration).toMatch(/ENABLE ROW LEVEL SECURITY/);
    expect(migration.match(/SET search_path = pg_catalog, public/g)).toHaveLength(4);
    expect(migration).toMatch(/ai_pre_verified/);
    expect(migration).toMatch(/is_ai_verified = false/);
    expect(migration).toMatch(/admin_confirmed/);
  });

  it("restores every backed-up table from the rollback script", () => {
    expect(rollback).toMatch(/verification_reset_backup_20261216/);
    expect(rollback).toMatch(/UPDATE public\.sitter_profiles/);
    expect(rollback).toMatch(/UPDATE public\.sitter_documents/);
    expect(rollback).toMatch(/UPDATE public\.sitter_care_competencies/);
  });
});
