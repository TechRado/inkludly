import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";

const MIGRATION = readFileSync(
  resolve("supabase/migrations/20261216000900_fuehrungszeugnis_retention_7_days.sql"),
  "utf8",
);

async function freshDb(withVault: boolean): Promise<PGlite> {
  const db = new PGlite();
  await db.exec(`
    CREATE ROLE anon NOINHERIT;
    CREATE ROLE authenticated NOINHERIT;
    CREATE ROLE service_role NOINHERIT;
    CREATE TABLE public.sitter_documents (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      sitter_profile_id uuid NOT NULL,
      document_type text,
      file_path text,
      created_at timestamptz NOT NULL DEFAULT now(),
      copy_purged_at timestamptz
    );
  `);
  if (withVault) {
    await db.exec(`
      CREATE SCHEMA vault;
      CREATE TABLE vault.secrets (name text PRIMARY KEY, secret text NOT NULL, description text);
      CREATE VIEW vault.decrypted_secrets AS
        SELECT name, secret AS decrypted_secret, description FROM vault.secrets;
      CREATE FUNCTION vault.create_secret(new_secret text, new_name text, new_description text)
      RETURNS uuid LANGUAGE plpgsql AS $$
      BEGIN
        INSERT INTO vault.secrets (name, secret, description) VALUES (new_name, new_secret, new_description);
        RETURN gen_random_uuid();
      END;
      $$;
    `);
  }
  return db;
}

describe("Migration 20261216000900 ohne Vault und ohne pg_cron", () => {
  let db: PGlite;

  beforeAll(async () => {
    db = await freshDb(false);
    await db.exec(MIGRATION);
  });

  it("setzt die Frist auf 7 Tage", async () => {
    const res = await db.query<{ days: number }>(
      "SELECT public.fuehrungszeugnis_unprocessed_retention_days() AS days",
    );
    expect(res.rows[0].days).toBe(7);
  });

  it("legt die Spalte für die Erinnerung an", async () => {
    const res = await db.query<{ n: number }>(`
      SELECT count(*)::int AS n FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'sitter_documents'
        AND column_name = 'sighting_reminder_sent_at'
    `);
    expect(res.rows[0].n).toBe(1);
  });

  it("ohne Vault ist jedes Geheimnis falsch", async () => {
    const res = await db.query<{ ok: boolean }>(
      "SELECT public.fuehrungszeugnis_purge_cron_secret_ok($1) AS ok",
      ["x".repeat(64)],
    );
    expect(res.rows[0].ok).toBe(false);
  });

  it("läuft ein zweites Mal ohne Fehler", async () => {
    await expect(db.exec(MIGRATION)).resolves.toBeDefined();
  });
});

describe("Migration 20261216000900 mit Vault", () => {
  let db: PGlite;
  let secret: string;

  beforeAll(async () => {
    db = await freshDb(true);
    await db.exec(MIGRATION);
    const res = await db.query<{ decrypted_secret: string }>(
      "SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'purge_fuehrungszeugnis_cron_secret'",
    );
    secret = res.rows[0].decrypted_secret;
  });

  it("erzeugt ein zufälliges Geheimnis mit 64 Zeichen", () => {
    expect(secret).toMatch(/^[0-9a-f]{64}$/);
  });

  it("legt beim zweiten Lauf kein neues Geheimnis an", async () => {
    await db.exec(MIGRATION);
    const res = await db.query<{ n: number; s: string }>(
      "SELECT count(*)::int AS n, max(decrypted_secret) AS s FROM vault.decrypted_secrets WHERE name = 'purge_fuehrungszeugnis_cron_secret'",
    );
    expect(res.rows[0].n).toBe(1);
    expect(res.rows[0].s).toBe(secret);
  });

  it("bestätigt nur das richtige Geheimnis", async () => {
    const check = async (candidate: string | null) =>
      (await db.query<{ ok: boolean }>(
        "SELECT public.fuehrungszeugnis_purge_cron_secret_ok($1) AS ok",
        [candidate],
      )).rows[0].ok;
    expect(await check(secret)).toBe(true);
    expect(await check("0".repeat(64))).toBe(false);
    expect(await check("kurz")).toBe(false);
    expect(await check(null)).toBe(false);
  });

  it("nur service_role darf die Prüfung aufrufen", async () => {
    const res = await db.query<{ role: string; allowed: boolean }>(`
      SELECT r AS role,
             has_function_privilege(r, 'public.fuehrungszeugnis_purge_cron_secret_ok(text)', 'EXECUTE') AS allowed
      FROM unnest(ARRAY['anon', 'authenticated', 'service_role']) AS r
    `);
    const byRole = Object.fromEntries(res.rows.map((row) => [row.role, row.allowed]));
    expect(byRole).toEqual({ anon: false, authenticated: false, service_role: true });
  });
});

describe("Migration 20261216000900 Inhalt", () => {
  it("enthält keinen Service-Role-Key und kein festes Geheimnis", () => {
    expect(MIGRATION).not.toMatch(/service_role_key/i);
    expect(MIGRATION).not.toMatch(/"role"\s*:\s*"service_role"/);
    for (const token of MIGRATION.match(/eyJ[\w-]+\.([\w-]+)\.[\w-]+/g) ?? []) {
      const payload = JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString("utf8"));
      expect(payload.role).toBe("anon");
    }
  });

  it("plant täglich 03:15 UTC mit mode retention", () => {
    expect(MIGRATION).toContain("'15 3 * * *'");
    expect(MIGRATION).toContain(`'{"mode":"retention"}'::jsonb`);
    expect(MIGRATION).toContain("'x-purge-cron-secret', s.decrypted_secret");
    expect(MIGRATION).toContain("/functions/v1/purge-fuehrungszeugnis-copies");
  });

  it("löscht in SQL keine Dateien und keine Zeilen", () => {
    expect(MIGRATION).not.toMatch(/DELETE\s+FROM/i);
    expect(MIGRATION).not.toMatch(/storage\.objects/i);
  });
});
