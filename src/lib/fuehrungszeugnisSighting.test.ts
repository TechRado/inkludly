import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  fuehrungszeugnisCopyDueForDeletion,
  latestValidUntil,
  profileReleasePatch,
  showVerifiedBadge,
  sightingInsert,
  sightingIsRecordable,
  sitterReleaseAllowed,
  UNPROCESSED_FUEHRUNGSZEUGNIS_RETENTION_DAYS,
  verificationRankingPoints,
} from "./fuehrungszeugnisSighting";

const TODAY = "2026-12-16";
const SITTER = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const DOC = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

describe("sitter release without a verification row", () => {
  it("refuses release when no sighting exists", () => {
    expect(sitterReleaseAllowed(null, TODAY)).toBe(false);
    expect(sitterReleaseAllowed(undefined, TODAY)).toBe(false);
    expect(profileReleasePatch(null, TODAY)).toBeNull();
    expect(latestValidUntil([], SITTER)).toBeNull();
  });

  it("refuses release when gültig bis is before today", () => {
    expect(sitterReleaseAllowed("2026-12-15", TODAY)).toBe(false);
    expect(profileReleasePatch("2026-12-15", TODAY)).toBeNull();
  });

  it("allows release when gültig bis is today", () => {
    expect(sitterReleaseAllowed(TODAY, TODAY)).toBe(true);
    expect(profileReleasePatch(TODAY, TODAY)).toEqual({
      is_verified: true,
      verification_status: "manual_approved",
    });
  });

  it("records the sighting without a sitter_verifications id", () => {
    expect(sightingIsRecordable({
      viewedOn: TODAY,
      validUntil: "2027-03-16",
    }).ok).toBe(true);

    const insert = sightingInsert({
      sitterProfileId: SITTER,
      documentId: DOC,
      viewedOn: TODAY,
      validUntil: "2027-03-16",
      recordedBy: null,
    });

    expect(insert.table).toBe("fuehrungszeugnis_sightings");
    expect(insert.row).not.toHaveProperty("verification_id");
    expect(insert.row).not.toHaveProperty("sitter_verification_id");
    expect(insert.row.document_id).toBe(DOC);
  });

  it("rejects a gültig-bis date before the viewing date", () => {
    expect(sightingIsRecordable({
      viewedOn: TODAY,
      validUntil: "2026-12-01",
    })).toEqual({ ok: false, reason: "valid_before_viewed" });
    expect(() => sightingInsert({
      sitterProfileId: SITTER,
      documentId: DOC,
      viewedOn: TODAY,
      validUntil: "2026-12-01",
      recordedBy: null,
    })).toThrow("valid_before_viewed");
  });
});

describe("ranking ignores a stored flag", () => {
  it("does not give ranking points for a stored is_verified flag", () => {
    expect(verificationRankingPoints({ fuehrungszeugnis_current: false })).toBe(0);
    expect(verificationRankingPoints({})).toBe(0);
    expect(showVerifiedBadge({})).toBe(false);
    expect(verificationRankingPoints({ fuehrungszeugnis_current: true })).toBe(50);
    expect(showVerifiedBadge({ fuehrungszeugnis_current: true })).toBe(true);
  });
});

describe("copy deletion", () => {
  const now = new Date("2026-12-16T12:00:00.000Z");

  it("keeps an unprocessed copy that is 6 days old", () => {
    expect(UNPROCESSED_FUEHRUNGSZEUGNIS_RETENTION_DAYS).toBe(7);
    expect(fuehrungszeugnisCopyDueForDeletion({
      isFuehrungszeugnis: true,
      createdAt: new Date(now.getTime() - 6 * 24 * 60 * 60 * 1000),
      now,
      sighted: false,
      alreadyPurged: false,
    })).toBe(false);
  });

  it("does not schedule a non-Führungszeugnis, a sighted copy, or an already purged copy", () => {
    const old = new Date("2026-10-01T12:00:00.000Z");
    expect(fuehrungszeugnisCopyDueForDeletion({
      isFuehrungszeugnis: false,
      createdAt: old,
      now,
      sighted: false,
      alreadyPurged: false,
    })).toBe(false);
    expect(fuehrungszeugnisCopyDueForDeletion({
      isFuehrungszeugnis: true,
      createdAt: old,
      now,
      sighted: true,
      alreadyPurged: false,
    })).toBe(false);
    expect(fuehrungszeugnisCopyDueForDeletion({
      isFuehrungszeugnis: true,
      createdAt: old,
      now,
      sighted: false,
      alreadyPurged: true,
    })).toBe(false);
  });

  it("marks an unprocessed Führungszeugnis copy due after 8 days", () => {
    expect(fuehrungszeugnisCopyDueForDeletion({
      isFuehrungszeugnis: true,
      createdAt: new Date(now.getTime() - 8 * 24 * 60 * 60 * 1000),
      now,
      sighted: false,
      alreadyPurged: false,
    })).toBe(true);
  });

  it("marks the copy due exactly at 7 days", () => {
    expect(fuehrungszeugnisCopyDueForDeletion({
      isFuehrungszeugnis: true,
      createdAt: new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000),
      now,
      sighted: false,
      alreadyPurged: false,
    })).toBe(true);
  });
});

describe("approval trigger migration", () => {
  const migration = readFileSync(
    resolve("supabase/migrations/20261216000600_fuehrungszeugnis_sighting.sql"),
    "utf8",
  );

  it("gates profile approval on a current Führungszeugnis sighting", () => {
    const fn = migration.slice(
      migration.indexOf("CREATE OR REPLACE FUNCTION public.block_function_profile_verification"),
      migration.indexOf("-- sighting policies"),
    );
    expect(fn).toMatch(/fuehrungszeugnis_sightings/);
    expect(fn).toMatch(/valid_until >= CURRENT_DATE/);
    expect(fn).not.toMatch(/sitter_verifications/);
  });

  it("lets an admin insert a sighting without a verification row", () => {
    expect(migration).toMatch(/CREATE TABLE IF NOT EXISTS public\.fuehrungszeugnis_sightings/);
    expect(migration).toMatch(/Admins can insert fuehrungszeugnis sightings/);
    const policyStart = migration.indexOf('CREATE POLICY "Admins can insert fuehrungszeugnis sightings"');
    const policy = migration.slice(policyStart, policyStart + 500);
    expect(policy).toMatch(/is_admin\(auth\.uid\(\)\)/);
    expect(policy).toMatch(/recorded_by = auth\.uid\(\)/);
    expect(policy).not.toMatch(/sitter_verifications/);
  });

  it("does not require a verification row in the admin action", () => {
    const admin = readFileSync(resolve("src/pages/Admin.tsx"), "utf8");
    const fn = admin.slice(
      admin.indexOf("const handleFuehrungszeugnisSighting"),
      admin.indexOf("const handleFeedbackRead"),
    );
    expect(fn).toMatch(/sightingInsert/);
    expect(fn).toMatch(/profileReleasePatch/);
    expect(fn).toMatch(/saveSightingThenRemoveCopy/);
    expect(fn).not.toMatch(/storage\.from\("sitter-documents"\)\.remove/);
    expect(fn).not.toMatch(/sitter_verifications/);
  });

  it("does not delete storage rows in SQL and keeps old AI extracts", () => {
    expect(migration).toMatch(/SELECT 30/);
    expect(migration).not.toMatch(/DELETE FROM storage\.objects/);
    expect(migration).not.toMatch(/DELETE FROM public\.sitter_verifications/);
  });
});
