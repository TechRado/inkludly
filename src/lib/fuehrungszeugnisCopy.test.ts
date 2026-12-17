import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it, vi } from "vitest";
import {
  copyMayBePurged,
  purgeDocumentCopy,
  saveSightingThenRemoveCopy,
} from "../../supabase/functions/_shared/fuehrungszeugnisCopy";

describe("purgeDocumentCopy", () => {
  it("marks the copy purged only after storage.remove succeeds", async () => {
    const markPurged = vi.fn(async () => ({ error: null }));
    const bucket = {
      remove: vi.fn(async () => ({ error: null })),
    };

    const result = await purgeDocumentCopy({
      bucket,
      filePath: "user/fuehrungszeugnis.pdf",
      markPurged,
    });

    expect(result).toEqual({ fileDeleted: true });
    expect(bucket.remove).toHaveBeenCalledWith(["user/fuehrungszeugnis.pdf"]);
    expect(markPurged).toHaveBeenCalledOnce();
  });

  it("rejects a copy that is not a Nachweis or not owned by the sitter", () => {
    const owner = "11111111-1111-4111-8111-111111111111";
    expect(copyMayBePurged({
      documentType: "erste_hilfe_kind",
      educationLabel: "Erste Hilfe am Kind",
      filePath: `${owner}/kurs.pdf`,
      ownerUserId: owner,
    })).toEqual({ ok: false, error: "not_nachweis" });
    for (const documentType of ["qualification", "ausweis", "praxisnachweis", "arbeitszeugnis"]) {
      expect(copyMayBePurged({
        documentType,
        filePath: `${owner}/nachweis.pdf`,
        ownerUserId: owner,
      })).toEqual({ ok: true });
    }
    expect(copyMayBePurged({
      documentType: "fuehrungszeugnis",
      filePath: `${owner}/../other/file.pdf`,
      ownerUserId: owner,
    }).ok).toBe(false);
  });

  it("does not mark the copy purged when storage.remove fails", async () => {
    const markPurged = vi.fn(async () => ({ error: null }));
    const bucket = {
      remove: vi.fn(async () => ({ error: { message: "storage down" } })),
    };

    const result = await purgeDocumentCopy({
      bucket,
      filePath: "user/fuehrungszeugnis.pdf",
      markPurged,
    });

    expect(result).toEqual({ fileDeleted: false, error: "storage down" });
    expect(markPurged).not.toHaveBeenCalled();
  });
});

describe("saveSightingThenRemoveCopy", () => {
  it("keeps the sighting when the file delete fails", async () => {
    const save = vi.fn(async () => ({ ok: true as const }));
    const removeCopy = vi.fn(async () => ({ ok: false as const, error: "storage down" }));

    const result = await saveSightingThenRemoveCopy({ save, removeCopy });

    expect(save).toHaveBeenCalledOnce();
    expect(result).toEqual({
      saved: true,
      fileDeleted: false,
      saveError: null,
      deleteError: "storage down",
    });
  });

  it("does not delete the file when the sighting cannot be saved", async () => {
    const save = vi.fn(async () => ({ ok: false as const, error: "insert failed" }));
    const removeCopy = vi.fn(async () => ({ ok: true as const }));

    const result = await saveSightingThenRemoveCopy({ save, removeCopy });

    expect(removeCopy).not.toHaveBeenCalled();
    expect(result.saved).toBe(false);
    expect(result.fileDeleted).toBe(false);
    expect(result.saveError).toBe("insert failed");
  });
});

describe("migration does not delete storage rows", () => {
  it("has no DELETE FROM storage.objects", () => {
    const migration = readFileSync(
      resolve("supabase/migrations/20261216000600_fuehrungszeugnis_sighting.sql"),
      "utf8",
    );
    const fn = readFileSync(
      resolve("supabase/functions/purge-fuehrungszeugnis-copies/index.ts"),
      "utf8",
    );
    expect(migration).not.toMatch(/DELETE FROM storage\.objects/);
    expect(fn).toMatch(/purgeDocumentCopy/);
    expect(fn).toMatch(/storage\.from\(BUCKET\)/);
    const shared = readFileSync(
      resolve("supabase/functions/_shared/fuehrungszeugnisCopy.ts"),
      "utf8",
    );
    expect(shared).toMatch(/bucket\.remove/);
    expect(shared).toMatch(/setCopyPurgedAt/);
  });
});
