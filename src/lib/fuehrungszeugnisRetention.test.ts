import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it, vi } from "vitest";
import {
  SIGHTING_REMINDER_AFTER_DAYS,
  UNPROCESSED_COPY_RETENTION_DAYS,
  constantTimeEqual,
  retentionCallAllowed,
  sightingReminderIsDue,
  sightingReminderNotification,
  unprocessedCopyIsDue,
} from "../../supabase/functions/_shared/fuehrungszeugnisCopy";
import { FUEHRUNGSZEUGNIS_HINT } from "./verificationCopy";

const DAY = 24 * 60 * 60 * 1000;
const now = new Date("2026-12-16T03:15:00.000Z");
const daysAgo = (d: number) => new Date(now.getTime() - d * DAY);

describe("Frist 7 Tage (#41)", () => {
  it("nutzt 7 Tage Löschfrist und 3 Tage Erinnerung", () => {
    expect(UNPROCESSED_COPY_RETENTION_DAYS).toBe(7);
    expect(SIGHTING_REMINDER_AFTER_DAYS).toBe(3);
  });

  it("behält eine nicht eingesehene Kopie nach 6 Tagen", () => {
    expect(unprocessedCopyIsDue({
      isFuehrungszeugnis: true, createdAt: daysAgo(6), now, sighted: false, alreadyPurged: false,
    })).toBe(false);
  });

  it("löscht eine nicht eingesehene Kopie nach 8 Tagen", () => {
    expect(unprocessedCopyIsDue({
      isFuehrungszeugnis: true, createdAt: daysAgo(8), now, sighted: false, alreadyPurged: false,
    })).toBe(true);
  });

  it("löscht nach 8 Tagen nichts, was kein Führungszeugnis ist oder schon eingesehen wurde", () => {
    expect(unprocessedCopyIsDue({
      isFuehrungszeugnis: false, createdAt: daysAgo(8), now, sighted: false, alreadyPurged: false,
    })).toBe(false);
    expect(unprocessedCopyIsDue({
      isFuehrungszeugnis: true, createdAt: daysAgo(8), now, sighted: true, alreadyPurged: false,
    })).toBe(false);
  });
});

describe("Erinnerung nach 3 Tagen", () => {
  const base = {
    isFuehrungszeugnis: true,
    sighted: false,
    alreadyPurged: false,
    reminderSentAt: null,
    now,
  };

  it("erinnert nicht vor 3 Tagen", () => {
    expect(sightingReminderIsDue({ ...base, createdAt: daysAgo(2) })).toBe(false);
    expect(sightingReminderIsDue({ ...base, createdAt: new Date(now.getTime() - 3 * DAY + 1000) })).toBe(false);
  });

  it("erinnert ab 3 Tagen bis zur Löschung", () => {
    expect(sightingReminderIsDue({ ...base, createdAt: daysAgo(3) })).toBe(true);
    expect(sightingReminderIsDue({ ...base, createdAt: daysAgo(6) })).toBe(true);
  });

  it("erinnert nicht mehr, wenn die Kopie ohnehin gelöscht wird", () => {
    expect(sightingReminderIsDue({ ...base, createdAt: daysAgo(7) })).toBe(false);
    expect(sightingReminderIsDue({ ...base, createdAt: daysAgo(8) })).toBe(false);
  });

  it("erinnert nur einmal und nicht nach Sichtvermerk oder Löschung", () => {
    expect(sightingReminderIsDue({ ...base, createdAt: daysAgo(4), reminderSentAt: daysAgo(1) })).toBe(false);
    expect(sightingReminderIsDue({ ...base, createdAt: daysAgo(4), sighted: true })).toBe(false);
    expect(sightingReminderIsDue({ ...base, createdAt: daysAgo(4), alreadyPurged: true })).toBe(false);
    expect(sightingReminderIsDue({ ...base, createdAt: daysAgo(4), isFuehrungszeugnis: false })).toBe(false);
  });

  it("nennt nur eine Anzahl, keine Namen, IDs oder Inhalte", () => {
    const one = sightingReminderNotification(1);
    expect(one.title).toBe("Führungszeugnis wartet auf Einsicht");
    expect(one.body).toContain("1 Führungszeugnis wartet seit mindestens 3 Tagen auf Einsicht");
    expect(one.body).toContain("7 Tage");
    expect(one.link).toBe("/admin");
    const many = sightingReminderNotification(4);
    expect(many.body).toContain("4 Führungszeugnisse warten");
    for (const text of [one.title, one.body, one.link, many.body]) {
      expect(text).not.toMatch(/[0-9a-f]{8}-[0-9a-f]{4}/i);
      expect(text).not.toMatch(/\.pdf|geprüft|Diagnose|Eintrag|Pflegegrad/i);
    }
  });
});

describe("Zeitplan-Aufruf", () => {
  const SERVICE = "service-role-key-abc";
  const SECRET = "a".repeat(64);

  it("erlaubt den Service-Role-Key", async () => {
    const matches = vi.fn(async () => false);
    await expect(retentionCallAllowed({
      authHeader: `Bearer ${SERVICE}`, serviceRoleKey: SERVICE, cronSecretHeader: null, cronSecretMatches: matches,
    })).resolves.toBe(true);
    expect(matches).not.toHaveBeenCalled();
  });

  it("erlaubt das Zeitplan-Geheimnis nur, wenn die Datenbank es bestätigt", async () => {
    await expect(retentionCallAllowed({
      authHeader: "Bearer public-anon", serviceRoleKey: SERVICE, cronSecretHeader: SECRET,
      cronSecretMatches: async (c) => c === SECRET,
    })).resolves.toBe(true);
    await expect(retentionCallAllowed({
      authHeader: "Bearer public-anon", serviceRoleKey: SERVICE, cronSecretHeader: "b".repeat(64),
      cronSecretMatches: async (c) => c === SECRET,
    })).resolves.toBe(false);
  });

  it("lehnt fehlende, kurze oder fehlerhafte Prüfungen ab", async () => {
    const matches = vi.fn(async () => true);
    await expect(retentionCallAllowed({
      authHeader: "Bearer public-anon", serviceRoleKey: SERVICE, cronSecretHeader: null, cronSecretMatches: matches,
    })).resolves.toBe(false);
    await expect(retentionCallAllowed({
      authHeader: "Bearer public-anon", serviceRoleKey: SERVICE, cronSecretHeader: "kurz", cronSecretMatches: matches,
    })).resolves.toBe(false);
    expect(matches).not.toHaveBeenCalled();
    await expect(retentionCallAllowed({
      authHeader: "Bearer public-anon", serviceRoleKey: SERVICE, cronSecretHeader: SECRET,
      cronSecretMatches: async () => { throw new Error("rpc down"); },
    })).resolves.toBe(false);
  });

  it("vergleicht Zeichenketten vollständig", () => {
    expect(constantTimeEqual("abc", "abc")).toBe(true);
    expect(constantTimeEqual("abc", "abd")).toBe(false);
    expect(constantTimeEqual("abc", "abcd")).toBe(false);
    expect(constantTimeEqual("", "")).toBe(true);
  });
});

describe("Texte nennen 7 Tage", () => {
  it("Sitter-Hinweis nennt 7 Tage", () => {
    expect(FUEHRUNGSZEUGNIS_HINT).toContain("7 Tagen");
    expect(FUEHRUNGSZEUGNIS_HINT).not.toMatch(/30 Tag/);
  });

  it("Datenschutzseite nennt 7 Tage für die Führungszeugnis-Datei", () => {
    const page = readFileSync(resolve("src/pages/Datenschutz.tsx"), "utf8");
    expect(page).toContain("höchstens 7 Tage nach dem Hochladen");
    expect(page).not.toMatch(/Führungszeugnis[^<]*30 Tage/);
  });
});

describe("Edge Function purge-fuehrungszeugnis-copies", () => {
  const source = readFileSync(
    resolve("supabase/functions/purge-fuehrungszeugnis-copies/index.ts"),
    "utf8",
  );

  it("schreibt die Erinnerung in notifications und markiert die Dokumente", () => {
    expect(source).toContain('.from("notifications")');
    expect(source).toContain("sighting_reminder_sent_at");
    expect(source).toContain('.eq("role", "admin")');
  });

  it("loggt keine Dokumentdaten", () => {
    const logs = source.match(/console\.(log|error|warn|info)\([^)]*\)/g) ?? [];
    for (const line of logs) {
      expect(line).not.toMatch(/doc|file_path|education_label|sitter/i);
    }
  });
});
