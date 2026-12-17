import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  monthToDate,
  nachweisKindForDocument,
  nachweisNeverToAi,
  nachweisSightingInsert,
  latestSightingForDocument,
  selectUnprocessedCopiesDue,
  UNPROCESSED_NACHWEIS_RETENTION_DAYS,
  type NachweisSightingInput,
} from "./nachweisSighting";
import { sightingPurgeAllowed } from "../../supabase/functions/_shared/nachweise";
import {
  copyMayBePurged,
  purgeDocumentCopy,
  saveSightingThenRemoveCopy,
} from "../../supabase/functions/_shared/fuehrungszeugnisCopy";
import {
  AUSWEIS_DATA_HINT,
  AUSWEIS_NAME_QUESTION,
  AUSWEIS_UPLOAD_LABEL,
  NACHWEIS_ADMIN_ARIA,
  NACHWEIS_ADMIN_BUTTON,
  NACHWEIS_CONFIRM_INSUFFICIENT,
  NACHWEIS_CONFIRM_SEEN,
  NACHWEIS_DIALOG_BODY,
  NACHWEIS_DIALOG_TITLE,
  NACHWEIS_ERROR_TEXT,
  NACHWEIS_KIND_LABELS,
  NACHWEIS_REASON_LABEL,
  NACHWEIS_SITTER_HINT,
  MANUAL_REVIEW_LABEL,
  UPLOAD_AI_FAILED_LABEL,
  PRAXIS_UPLOAD_LABEL,
  nachweisSitterStatusLabel,
} from "./verificationCopy";

const SITTER_USER = "11111111-1111-4111-8111-111111111111";
const base = {
  sitterProfileId: "s1",
  documentId: "d1",
  viewedOn: "2026-12-16",
  today: "2026-12-16",
  recordedBy: "admin",
};

describe("nachweisKindForDocument", () => {
  it("maps stored types to the four kinds", () => {
    expect(nachweisKindForDocument("fuehrungszeugnis")).toBe("fuehrungszeugnis");
    expect(nachweisKindForDocument("qualification", "Erweitertes Führungszeugnis")).toBe("fuehrungszeugnis");
    expect(nachweisKindForDocument("ausweis")).toBe("ausweis");
    expect(nachweisKindForDocument("praxisnachweis")).toBe("praxis");
    expect(nachweisKindForDocument("arbeitszeugnis")).toBe("praxis");
    expect(nachweisKindForDocument("qualification", "Erzieher/in")).toBe("ausbildung");
    expect(nachweisKindForDocument("erste_hilfe_kind")).toBeNull();
    expect(nachweisKindForDocument("spezial_zertifikat")).toBeNull();
    expect(nachweisKindForDocument(null)).toBeNull();
  });

  it("keeps Ausweis and Praxis away from the AI", () => {
    expect(nachweisNeverToAi("ausweis")).toBe(true);
    expect(nachweisNeverToAi("praxisnachweis")).toBe(true);
    expect(nachweisNeverToAi("qualification")).toBe(false);
  });
});

describe("nachweisSightingInsert", () => {
  it("builds an Ausweis row without number, birth date or picture", () => {
    const result = nachweisSightingInsert({ ...base, kind: "ausweis", outcome: "eingesehen", nameMatches: true });
    expect(result.ok).toBe(true);
    if (result.ok !== true) return;
    expect(result.row).toMatchObject({ kind: "ausweis", outcome: "eingesehen", name_matches: true, reason: null });
    expect(Object.keys(result.row).join(" ")).not.toMatch(/nummer|number|geburt|birth|bild|image|photo/i);
  });

  it("requires the name answer for an Ausweis", () => {
    expect(nachweisSightingInsert({ ...base, kind: "ausweis", outcome: "eingesehen" }))
      .toEqual({ ok: false, error: "name_match_required" });
  });

  const praxis: NachweisSightingInput = {
    ...base,
    kind: "praxis",
    outcome: "eingesehen",
    taetigkeit: "integrationshilfe",
    careNeeds: ["autismus_spektrum", "autismus_spektrum"],
    startedMonth: "2019-08",
    ongoing: true,
    nachweisArt: "arbeitszeugnis",
  };

  it("builds a Praxis row with month dates and 'laufend'", () => {
    const result = nachweisSightingInsert(praxis);
    expect(result.ok).toBe(true);
    if (result.ok !== true) return;
    expect(result.row).toMatchObject({
      taetigkeit: "integrationshilfe",
      care_needs: ["autismus_spektrum"],
      started_on: "2019-08-01",
      ended_on: null,
      nachweis_art: "arbeitszeugnis",
      name_matches: null,
      abschluss: null,
    });
  });

  it("checks the Praxis fields", () => {
    expect(nachweisSightingInsert({ ...praxis, careNeeds: [] })).toEqual({ ok: false, error: "care_needs_required" });
    expect(nachweisSightingInsert({ ...praxis, taetigkeit: "x" })).toEqual({ ok: false, error: "taetigkeit_required" });
    expect(nachweisSightingInsert({ ...praxis, startedMonth: "" })).toEqual({ ok: false, error: "start_required" });
    expect(nachweisSightingInsert({ ...praxis, startedMonth: "2027-01" })).toEqual({ ok: false, error: "start_in_future" });
    expect(nachweisSightingInsert({ ...praxis, ongoing: false })).toEqual({ ok: false, error: "end_required" });
    expect(nachweisSightingInsert({ ...praxis, ongoing: false, endedMonth: "2018-01" }))
      .toEqual({ ok: false, error: "end_before_start" });
    expect(nachweisSightingInsert({ ...praxis, ongoing: false, endedMonth: "2027-02" }))
      .toEqual({ ok: false, error: "end_in_future" });
    expect(nachweisSightingInsert({ ...praxis, nachweisArt: undefined }))
      .toEqual({ ok: false, error: "nachweis_art_required" });
    const ended = nachweisSightingInsert({ ...praxis, ongoing: false, endedMonth: "2026-12" });
    expect(ended.ok && ended.row.ended_on).toBe("2026-12-01");
  });

  it("builds an Ausbildung row from QUALIFICATION_OPTIONS", () => {
    const result = nachweisSightingInsert({
      ...base, kind: "ausbildung", outcome: "eingesehen", abschluss: "sonderpaedagogik", abschlussStatus: "laufend",
    });
    expect(result.ok && result.row).toMatchObject({ abschluss: "sonderpaedagogik", abschluss_status: "laufend" });
    expect(nachweisSightingInsert({ ...base, kind: "ausbildung", outcome: "eingesehen", abschluss: "zauberer", abschlussStatus: "laufend" }))
      .toEqual({ ok: false, error: "abschluss_required" });
  });

  it("'nicht ausreichend' needs a reason and carries no other fields", () => {
    expect(nachweisSightingInsert({ ...praxis, outcome: "nicht_ausreichend", reason: "  " }))
      .toEqual({ ok: false, error: "reason_required" });
    const result = nachweisSightingInsert({ ...praxis, outcome: "nicht_ausreichend", reason: " unleserlich " });
    expect(result.ok && result.row).toMatchObject({
      outcome: "nicht_ausreichend", reason: "unleserlich", taetigkeit: null, care_needs: null, started_on: null,
    });
  });

  it("rejects a future date of sighting", () => {
    expect(nachweisSightingInsert({ ...praxis, viewedOn: "2026-12-17" })).toEqual({ ok: false, error: "viewed_in_future" });
  });

  it("monthToDate", () => {
    expect(monthToDate("2024-03")).toBe("2024-03-01");
    expect(monthToDate("2024-13")).toBeNull();
    expect(monthToDate(undefined)).toBeNull();
  });

  it("has an error text for every error", () => {
    const errors = [
      "viewed_on_required", "viewed_in_future", "reason_required", "reason_too_long", "name_match_required",
      "taetigkeit_required", "care_needs_required", "start_required", "start_in_future", "end_required",
      "end_before_start", "end_in_future", "nachweis_art_required", "abschluss_required", "abschluss_status_required",
    ];
    for (const e of errors) expect(NACHWEIS_ERROR_TEXT[e]).toBeTruthy();
  });

  it("latestSightingForDocument picks the newest", () => {
    const rows = [
      { document_id: "d1", viewed_at: "2026-12-01", outcome: "nicht_ausreichend" },
      { document_id: "d1", viewed_at: "2026-12-10", outcome: "eingesehen" },
      { document_id: "d2", viewed_at: "2026-12-12", outcome: "eingesehen" },
    ];
    expect(latestSightingForDocument(rows, "d1")?.viewed_at).toBe("2026-12-10");
    expect(latestSightingForDocument(rows, "d3")).toBeNull();
  });
});

describe("Ablauf: Upload, Eingesehen, Datei weg (#77)", () => {
  it("writes the Vermerk first, then removes the file from the bucket", async () => {
    const filePath = `${SITTER_USER}/1734300000_zeugnis.pdf`;
    const bucketFiles = new Set([filePath]);
    const sightings: { document_id: string }[] = [];
    let copyPurgedAt: string | null = null;
    const doc = { id: "doc-1", document_type: "praxisnachweis", education_label: "Praxisnachweis", file_path: filePath };

    const insert = nachweisSightingInsert({
      ...base,
      documentId: doc.id,
      kind: "praxis",
      outcome: "eingesehen",
      taetigkeit: "schulbegleitung",
      careNeeds: ["autismus_spektrum"],
      startedMonth: "2020-01",
      ongoing: true,
      nachweisArt: "traegerbescheinigung",
    });
    expect(insert.ok).toBe(true);

    const outcome = await saveSightingThenRemoveCopy({
      save: async () => {
        sightings.push({ document_id: doc.id });
        return { ok: true };
      },
      removeCopy: async () => {
        // So entscheidet die Edge Function im Modus "sighting".
        const allowed = sightingPurgeAllowed({
          kind: nachweisKindForDocument(doc.document_type, doc.education_label, doc.file_path),
          hasNachweisSighting: sightings.some((s) => s.document_id === doc.id),
        });
        if (allowed.ok === false) return { ok: false, error: allowed.error };
        const owner = copyMayBePurged({
          documentType: doc.document_type, filePath: doc.file_path, ownerUserId: SITTER_USER,
        });
        if (owner.ok === false) return { ok: false, error: owner.error };
        const result = await purgeDocumentCopy({
          bucket: {
            remove: async (paths) => {
              paths.forEach((p) => bucketFiles.delete(p));
              return { error: null };
            },
          },
          filePath: doc.file_path,
          markPurged: async () => {
            copyPurgedAt = "2026-12-16T22:00:00Z";
            return { error: null };
          },
        });
        return result.fileDeleted === false ? { ok: false, error: result.error } : { ok: true };
      },
    });

    expect(outcome).toEqual({ saved: true, fileDeleted: true, saveError: null, deleteError: null });
    expect(sightings).toHaveLength(1);
    expect(bucketFiles.has(filePath)).toBe(false);
    expect(copyPurgedAt).not.toBeNull();
  });

  it("does not purge a Nachweis without a Vermerk", () => {
    expect(sightingPurgeAllowed({ kind: "ausweis", hasNachweisSighting: false }))
      .toEqual({ ok: false, error: "no_sighting" });
    expect(sightingPurgeAllowed({ kind: null, hasNachweisSighting: true }))
      .toEqual({ ok: false, error: "not_nachweis" });
    expect(sightingPurgeAllowed({ kind: "fuehrungszeugnis", hasNachweisSighting: false })).toEqual({ ok: true });
  });
});

describe("Unbearbeitete Dateien: Löschung nach 30 Tagen", () => {
  const now = new Date("2026-12-16T03:15:00Z");
  const daysAgo = (d: number) => new Date(now.getTime() - d * 24 * 60 * 60 * 1000).toISOString();
  const doc = (id: string, document_type: string, age: number, extra: Partial<{ copy_purged_at: string }> = {}) => ({
    id,
    document_type,
    education_label: null,
    file_path: `${SITTER_USER}/${id}.pdf`,
    created_at: daysAgo(age),
    copy_purged_at: null,
    ...extra,
  });

  it("uses 30 days", () => {
    expect(UNPROCESSED_NACHWEIS_RETENTION_DAYS).toBe(30);
  });

  it("deletes a Nachweis lying 31 days unprocessed, keeps younger, sighted, purged and other documents", () => {
    const docs = [
      doc("ausweis-31", "ausweis", 31),
      doc("praxis-31", "praxisnachweis", 31),
      doc("alt-31", "arbeitszeugnis", 31),
      doc("ausbildung-31", "qualification", 31),
      doc("fz-31", "fuehrungszeugnis", 31),
      doc("ausweis-29", "ausweis", 29),
      doc("praxis-sighted", "praxisnachweis", 40),
      doc("ausweis-purged", "ausweis", 40, { copy_purged_at: daysAgo(5) }),
      doc("erste-hilfe-60", "erste_hilfe_kind", 60),
    ];
    const due = selectUnprocessedCopiesDue({
      docs,
      sightedDocumentIds: new Set(["praxis-sighted"]),
      now,
      nachweisRetentionStart: new Date(daysAgo(365)),
    });
    expect(due.map((d) => d.id).sort()).toEqual(["alt-31", "ausbildung-31", "ausweis-31", "fz-31", "praxis-31"]);
  });

  it("Übergangsfrist: alte Uploads bleiben bis Stichtag + 30 Tage, das Führungszeugnis nicht", () => {
    const docs = [
      doc("ausbildung-alt", "qualification", 400),
      doc("alt-zeugnis", "arbeitszeugnis", 200),
      doc("ausweis-alt", "ausweis", 90),
      doc("fz-alt", "fuehrungszeugnis", 90),
    ];
    const ids = (startDaysAgo: number | null) =>
      selectUnprocessedCopiesDue({
        docs,
        sightedDocumentIds: new Set(),
        now,
        nachweisRetentionStart: startDaysAgo === null ? null : new Date(daysAgo(startDaysAgo)),
      }).map((d) => d.id).sort();
    // Migration heute eingespielt: nur das Führungszeugnis ist fällig.
    expect(ids(0)).toEqual(["fz-alt"]);
    // 29 Tage nach dem Einspielen: noch immer nur das Führungszeugnis.
    expect(ids(29)).toEqual(["fz-alt"]);
    // 30 Tage nach dem Einspielen: jetzt auch die alten Nachweise.
    expect(ids(30)).toEqual(["alt-zeugnis", "ausbildung-alt", "ausweis-alt", "fz-alt"]);
    // Ohne Stichtag (Tabelle fehlt): von Ausweis, Praxis, Ausbildung nichts.
    expect(ids(null)).toEqual(["fz-alt"]);
  });

  it("a new upload after the cutover still waits its own 30 days", () => {
    const docs = [doc("ausweis-10", "ausweis", 10), doc("ausweis-31", "ausweis", 31)];
    const due = selectUnprocessedCopiesDue({
      docs,
      sightedDocumentIds: new Set(),
      now,
      nachweisRetentionStart: new Date(daysAgo(60)),
    });
    expect(due.map((d) => d.id)).toEqual(["ausweis-31"]);
  });

  it("the Edge Function uses the shared selection and stops when the Vermerke cannot be read", () => {
    const fn = readFileSync(resolve("supabase/functions/purge-fuehrungszeugnis-copies/index.ts"), "utf8");
    expect(fn).toMatch(/selectUnprocessedCopiesDue\(/);
    expect(fn).toMatch(/from\("sitter_nachweis_sightings"\)/);
    expect(fn).toMatch(/sightings_unavailable/);
    expect(fn).toMatch(/from\("nachweis_retention_cutover"\)/);
    expect(fn).toMatch(/nachweisRetentionStart:/);
    expect(fn).toMatch(/sightingPurgeAllowed\(/);
    expect(fn).not.toMatch(/DELETE FROM storage\.objects/i);
  });
});

describe("Texte: eingesehen, nie geprüft oder verifiziert", () => {
  it("formats the sitter status", () => {
    expect(nachweisSitterStatusLabel(null)).toBe("Wartet auf Einsicht");
    expect(nachweisSitterStatusLabel({ outcome: "eingesehen", viewed_at: "2026-12-16" }))
      .toBe("Von inkludly eingesehen am 16.12.2026");
    expect(nachweisSitterStatusLabel({ outcome: "nicht_ausreichend", viewed_at: "2026-12-16", reason: "unleserlich" }))
      .toBe("Nicht ausreichend: unleserlich");
  });

  it("tells the sitter before the upload what parents see and that the file is deleted", () => {
    for (const part of ["Eltern sehen", "Bedarf", "Jahre", "eingesehen am", "löschen"]) {
      expect(NACHWEIS_SITTER_HINT).toContain(part);
    }
  });

  it("upload toasts say 'Einsicht', never 'geprüft'", () => {
    expect(MANUAL_REVIEW_LABEL).toBe("Wartet auf Einsicht durch inkludly");
    expect(UPLOAD_AI_FAILED_LABEL).not.toMatch(/prüf/i);
    const profile = readFileSync(resolve("src/pages/SitterProfile.tsx"), "utf8");
    expect(profile).not.toMatch(/geprüft|Prüfung fehlgeschlagen/);
  });

  it("new texts contain neither 'geprüft' nor 'verifiziert'", () => {
    const texts = [
      AUSWEIS_DATA_HINT, AUSWEIS_NAME_QUESTION, AUSWEIS_UPLOAD_LABEL, NACHWEIS_ADMIN_ARIA, NACHWEIS_ADMIN_BUTTON,
      NACHWEIS_CONFIRM_INSUFFICIENT, NACHWEIS_CONFIRM_SEEN, NACHWEIS_DIALOG_BODY, NACHWEIS_DIALOG_TITLE,
      NACHWEIS_REASON_LABEL, NACHWEIS_SITTER_HINT, PRAXIS_UPLOAD_LABEL, MANUAL_REVIEW_LABEL, UPLOAD_AI_FAILED_LABEL,
      ...Object.values(NACHWEIS_KIND_LABELS), ...Object.values(NACHWEIS_ERROR_TEXT),
      nachweisSitterStatusLabel({ outcome: "eingesehen", viewed_at: "2026-12-16" }),
    ];
    for (const text of texts) {
      expect(text).not.toMatch(/geprüft|gepruft|verifiziert|verified/i);
    }
  });
});
