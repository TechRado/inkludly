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
    for (const documentType of ["qualification", "arbeitszeugnis", "erste_hilfe_kind", "spezial_zertifikat"]) {
      expect(routeDocument({ documentType })).toBe("ai_suggestion");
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
    expect(source).toMatch(/routeDocument\(/);
    expect(source).toMatch(/createSignedUrl\(filePath, SIGNED_URL_TTL_SECONDS\)/);
    expect(source).not.toMatch(/Analysiere dieses erweiterte Führungszeugnis/);
    expect(source.indexOf("routeDocument(")).toBeLessThan(source.indexOf("createSignedUrl("));
    expect(source.indexOf("routeDocument(")).toBeLessThan(source.indexOf("ai.gateway.lovable.dev"));

    const caller = readFileSync(resolve("src/pages/SitterProfile.tsx"), "utf8");
    const invoke = caller.slice(caller.indexOf('invoke("verify-certificate"'));
    expect(invoke.slice(0, 250)).not.toMatch(/file_path/);
    expect(invoke).toMatch(/document_id:\s*docData\.id/);

    const detail = readFileSync(resolve("src/pages/SitterDetail.tsx"), "utf8");
    expect(detail).toMatch(/verification_source === "referenz" && v\.status === "admin_confirmed"/);
  });
});
