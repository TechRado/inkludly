import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  ADMIN_SITTER_RELEASE_BADGE,
  ADMIN_SITTER_RELEASE_COLUMN,
  AI_COMPETENCE_RELEASE_HINT,
  AI_NOT_YET_SEEN,
  AI_SUGGESTION_RELEASE_HINT,
  CHECKLIST_DOCUMENT_SEEN,
  DOCUMENT_DELETE_HINT,
  REFERENCE_SEEN_LABEL,
  SITTER_STEP_SUBMIT_DOCUMENTS,
  TRUST_SCORE_HINT,
  documentStatusLabel,
  fuehrungszeugnisPublicBadgeLabel,
  fuehrungszeugnisSitterStatusLabel,
  referenceSeenLabel,
} from "./verificationCopy";

describe("Führungszeugnis labels", () => {
  it("uses Alex's public badge and the sitter status from the spec", () => {
    expect(fuehrungszeugnisPublicBadgeLabel("2026-03-04")).toBe(
      "Führungszeugnis eingesehen am 04.03.2026",
    );
    expect(fuehrungszeugnisSitterStatusLabel("2026-03-04")).toBe(
      "Von inkludly eingesehen am 04.03.2026",
    );
  });
});

describe("Sitter-Nachweise heißen 'eingesehen' (#66)", () => {
  it("formats the reference label with and without a date", () => {
    expect(REFERENCE_SEEN_LABEL).toBe("Referenz eingesehen");
    expect(referenceSeenLabel("2026-12-01T10:15:00Z")).toBe("Referenz eingesehen am 01.12.2026");
    expect(referenceSeenLabel(null)).toBe("Referenz eingesehen");
    expect(referenceSeenLabel("kein Datum")).toBe("Referenz eingesehen");
  });

  it("maps document status to seen wording", () => {
    expect(documentStatusLabel("validated")).toBe("Eingesehen ✓");
    expect(documentStatusLabel("rejected")).toBe("Abgelehnt");
    expect(documentStatusLabel("pending")).toBe("Wartet auf Einsicht");
    expect(documentStatusLabel(null)).toBe("Wartet auf Einsicht");
  });

  it("never calls sitters or their documents verified or checked", () => {
    const texts = [
      REFERENCE_SEEN_LABEL,
      referenceSeenLabel("2026-12-01"),
      documentStatusLabel("validated"),
      documentStatusLabel("pending"),
      CHECKLIST_DOCUMENT_SEEN,
      SITTER_STEP_SUBMIT_DOCUMENTS,
      TRUST_SCORE_HINT,
      AI_SUGGESTION_RELEASE_HINT,
      AI_COMPETENCE_RELEASE_HINT,
      AI_NOT_YET_SEEN,
      DOCUMENT_DELETE_HINT,
      ADMIN_SITTER_RELEASE_COLUMN,
      ADMIN_SITTER_RELEASE_BADGE,
    ];
    for (const text of texts) {
      expect(text).not.toMatch(/verifiz|geprüft|verified/i);
    }
  });

  it("keeps the old wording out of the screens", () => {
    const files = [
      "src/components/SitterCard.tsx",
      "src/components/SitterDashboardView.tsx",
      "src/pages/SitterDetail.tsx",
      "src/pages/SitterProfile.tsx",
    ];
    for (const file of files) {
      const source = readFileSync(resolve(file), "utf8");
      expect(source, file).not.toMatch(/Durch Referenz verifiziert/);
      expect(source, file).not.toMatch(/Geprüft ✓/);
      expect(source, file).not.toMatch(/Dokument geprüft/);
      expect(source, file).not.toMatch(/Verifiziert wird/);
      expect(source, file).not.toMatch(/Noch nicht verifiziert/);
      expect(source, file).not.toMatch(/KI-Verifizierung/);
      expect(source, file).not.toMatch(/>\s*Verifizierung|Verifizierung \+/);
    }
    const admin = readFileSync(resolve("src/pages/Admin.tsx"), "utf8");
    expect(admin).not.toMatch(/<TableHead>Verifiziert<\/TableHead>/);
    expect(admin).not.toMatch(/\/> Verifiziert/);
  });

  it("Admin-Bereich sagt nie geprüft, verifiziert oder validiert (#92)", () => {
    const admin = readFileSync(resolve("src/pages/Admin.tsx"), "utf8");
    expect(admin).not.toMatch(/geprüft/i);
    expect(admin).not.toMatch(/verifiziert/i);
    expect(admin).not.toMatch(/validiert|validieren/i);
    expect(admin).toMatch(/KI-Vorschlag/);
  });
});

describe("Anfrage ohne eingesehenes Führungszeugnis (F3)", () => {
  it("Hinweis spricht Eltern mit ihr an und sagt nie geprüft", async () => {
    const { ANFRAGE_OHNE_FZ_HINWEIS } = await import("./verificationCopy");
    expect(ANFRAGE_OHNE_FZ_HINWEIS).toMatch(/eingesehen/);
    expect(ANFRAGE_OHNE_FZ_HINWEIS).toMatch(/könnt ihr/);
    expect(ANFRAGE_OHNE_FZ_HINWEIS).not.toMatch(/geprüft|verifiziert/i);
  });
});
