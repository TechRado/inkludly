import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { beforeEach, describe, expect, it } from "vitest";

// #87: Ein Sitter mit Sichtvermerk laesst sich loeschen, einzelne Vermerke
// bleiben gesperrt. Laeuft gegen die echten Funktionen aus 0200, 0600, 1300.

const ADMIN = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const SITTER_USER = "11111111-1111-4111-8111-111111111111";
const SITTER_PROFILE = "22222222-2222-4222-8222-222222222222";
const SITTER = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const DOC = "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee";
const OTHER_USER = "33333333-3333-4333-8333-333333333333";
const OTHER_PROFILE = "44444444-4444-4444-8444-444444444444";
const OTHER = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
const OTHER_DOC = "ffffffff-ffff-4fff-8fff-ffffffffffff";

function read(path: string) {
  return readFileSync(resolve(path), "utf8");
}

function slice(sql: string, from: string, to: string) {
  const start = sql.indexOf(from);
  const end = sql.indexOf(to, start);
  if (start < 0 || end < 0) throw new Error(`Abschnitt nicht gefunden: ${from}`);
  return sql.slice(start, end);
}

const m0200 = read("supabase/migrations/20261216000200_verify_certificate_no_auto_verify.sql");
const m0600 = read("supabase/migrations/20261216000600_fuehrungszeugnis_sighting.sql");
const m1300 = read("supabase/migrations/20261216001300_sitter_delete_with_sighting.sql");
const r1300 = read("supabase/rollbacks/20261216001300_rollback.sql");

async function setup(withFix: boolean) {
  const db = new PGlite();
  await db.exec(`
    CREATE SCHEMA IF NOT EXISTS auth;
    CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid
    LANGUAGE sql STABLE AS $$
      SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
    $$;
    CREATE OR REPLACE FUNCTION auth.role() RETURNS text
    LANGUAGE sql STABLE AS $$
      SELECT nullif(current_setting('request.jwt.claim.role', true), '')
    $$;
    CREATE OR REPLACE FUNCTION public.is_admin(_user_id uuid) RETURNS boolean
    LANGUAGE sql STABLE AS $$
      SELECT _user_id = '${ADMIN}'::uuid
    $$;
    CREATE TABLE auth.users (id uuid PRIMARY KEY);
    CREATE TABLE public.profiles (
      id uuid PRIMARY KEY,
      user_id uuid NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE
    );
    CREATE TABLE public.sitter_profiles (
      id uuid PRIMARY KEY,
      profile_id uuid NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE
    );
    CREATE TABLE public.sitter_documents (
      id uuid PRIMARY KEY,
      sitter_profile_id uuid NOT NULL REFERENCES public.sitter_profiles(id) ON DELETE CASCADE,
      document_type text,
      education_label text,
      file_path text
    );
    CREATE TABLE public.audit_logs (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      timestamp timestamptz NOT NULL DEFAULT now(),
      user_id uuid NOT NULL,
      action text NOT NULL,
      target_type text NOT NULL,
      target_id uuid,
      metadata jsonb NOT NULL DEFAULT '{}'::jsonb
    );
  `);
  await db.exec(slice(m0200, "CREATE OR REPLACE FUNCTION public.is_db_migration_actor", "CREATE OR REPLACE FUNCTION public.block_function_profile_verification"));
  await db.exec(slice(m0600, "CREATE TABLE IF NOT EXISTS public.fuehrungszeugnis_sightings", "CREATE INDEX IF NOT EXISTS fuehrungszeugnis_sightings_sitter_idx"));
  await db.exec(slice(m0600, "CREATE OR REPLACE FUNCTION public.enforce_fuehrungszeugnis_sighting", "-- ---------------------------------------------------------------------------\n-- Art. 10"));
  if (withFix) await db.exec(m1300);

  await db.exec(`
    INSERT INTO auth.users (id) VALUES ('${SITTER_USER}'), ('${OTHER_USER}');
    INSERT INTO public.profiles (id, user_id) VALUES
      ('${SITTER_PROFILE}', '${SITTER_USER}'), ('${OTHER_PROFILE}', '${OTHER_USER}');
    INSERT INTO public.sitter_profiles (id, profile_id) VALUES
      ('${SITTER}', '${SITTER_PROFILE}'), ('${OTHER}', '${OTHER_PROFILE}');
    INSERT INTO public.sitter_documents (id, sitter_profile_id, document_type, file_path) VALUES
      ('${DOC}', '${SITTER}', 'fuehrungszeugnis', '${SITTER}/fz.pdf'),
      ('${OTHER_DOC}', '${OTHER}', 'fuehrungszeugnis', '${OTHER}/fz.pdf');
  `);
  // Zwei Vermerke fuer den Sitter, einer fuer den anderen. Mit Admin-JWT,
  // damit enforce_fuehrungszeugnis_sighting auch audit_logs schreibt.
  await asJwt(db, "authenticated", ADMIN, `
    INSERT INTO public.fuehrungszeugnis_sightings (sitter_profile_id, document_id, viewed_at, valid_until)
    VALUES
      ('${SITTER}', '${DOC}', CURRENT_DATE - 400, CURRENT_DATE - 30),
      ('${SITTER}', '${DOC}', CURRENT_DATE, CURRENT_DATE + 365),
      ('${OTHER}', '${OTHER_DOC}', CURRENT_DATE, CURRENT_DATE + 365);
  `);
  return db;
}

// Simuliert einen API-Aufruf: JWT-Rolle gesetzt, also kein Migrations-Akteur.
// Die Tabellenrechte bleiben beim Superuser; geprueft werden nur die Trigger.
async function asJwt(db: PGlite, role: string, sub: string | null, sql: string) {
  await db.exec("BEGIN");
  try {
    await db.exec(`
      SELECT set_config('request.jwt.claim.role', '${role}', true);
      SELECT set_config('request.jwt.claim.sub', '${sub ?? ""}', true);
      ${sql}
    `);
    await db.exec("COMMIT");
  } catch (error) {
    await db.exec("ROLLBACK");
    throw error;
  }
}

async function count(db: PGlite, sql: string) {
  const res = await db.query<{ n: number }>(`SELECT count(*)::int AS n FROM ${sql}`);
  return res.rows[0].n;
}

describe("Sitter-Loeschung mit Sichtvermerk (#87)", () => {
  describe("ohne Migration 1300", () => {
    it("scheitert das Loeschen des Profils am Sperr-Trigger (Befund aus #87)", async () => {
      const db = await setup(false);
      await expect(
        asJwt(db, "service_role", null, `DELETE FROM public.sitter_profiles WHERE id = '${SITTER}';`),
      ).rejects.toThrow(/Sichtvermerk/);
      expect(await count(db, `public.sitter_profiles WHERE id = '${SITTER}'`)).toBe(1);
      // PGlite-Aufbau im Test selbst: auf vollen CI-Runnern dauert er länger als 5 s.
    }, 30_000);
  });

  describe("mit Migration 1300", () => {
    let db: PGlite;
    beforeEach(async () => {
      db = await setup(true);
    }, 30_000);

    it("Admin-Weg: delete-user loescht sitter_profiles mit service_role, Vermerke gehen mit", async () => {
      await asJwt(db, "service_role", null, `
        DELETE FROM public.sitter_profiles WHERE profile_id = '${SITTER_PROFILE}';
        DELETE FROM public.profiles WHERE user_id = '${SITTER_USER}';
      `);
      // auth.admin.deleteUser laeuft als supabase_auth_admin ohne JWT.
      await db.exec(`DELETE FROM auth.users WHERE id = '${SITTER_USER}';`);

      expect(await count(db, `public.sitter_profiles WHERE id = '${SITTER}'`)).toBe(0);
      expect(await count(db, `public.sitter_documents WHERE sitter_profile_id = '${SITTER}'`)).toBe(0);
      expect(await count(db, `public.fuehrungszeugnis_sightings WHERE sitter_profile_id = '${SITTER}'`)).toBe(0);
      // Der andere Sitter bleibt unberuehrt.
      expect(await count(db, `public.fuehrungszeugnis_sightings WHERE sitter_profile_id = '${OTHER}'`)).toBe(1);
      expect(await count(db, `public.sitter_documents WHERE id = '${OTHER_DOC}'`)).toBe(1);
    });

    it("Selbstloeschung: Loeschen des Auth-Users raeumt per Kaskade alles ab, auch mit Nutzer-JWT", async () => {
      await asJwt(db, "authenticated", SITTER_USER, `
        DELETE FROM auth.users WHERE id = '${SITTER_USER}';
      `);
      expect(await count(db, `public.profiles WHERE id = '${SITTER_PROFILE}'`)).toBe(0);
      expect(await count(db, `public.sitter_profiles WHERE id = '${SITTER}'`)).toBe(0);
      expect(await count(db, `public.sitter_documents WHERE sitter_profile_id = '${SITTER}'`)).toBe(0);
      expect(await count(db, `public.fuehrungszeugnis_sightings WHERE sitter_profile_id = '${SITTER}'`)).toBe(0);
      expect(await count(db, `public.fuehrungszeugnis_sightings WHERE sitter_profile_id = '${OTHER}'`)).toBe(1);
    });

    it("audit_logs behalten keinen Namen, nur IDs und Daten", async () => {
      await asJwt(db, "service_role", null, `DELETE FROM public.sitter_profiles WHERE id = '${SITTER}';`);
      const res = await db.query<{ keys: string[] }>(`
        SELECT array_agg(DISTINCT k ORDER BY k) AS keys
        FROM public.audit_logs, jsonb_object_keys(metadata) AS k
        WHERE metadata ->> 'sighting' = 'true'
      `);
      expect(res.rows[0].keys).toEqual(["sighting", "sitter_profile_id", "valid_until", "viewed_at"]);
    });

    it("sperrt das Aendern eines einzelnen Vermerks, auch fuer service_role", async () => {
      await expect(
        asJwt(db, "service_role", null, `
          UPDATE public.fuehrungszeugnis_sightings
          SET valid_until = CURRENT_DATE + 1000
          WHERE sitter_profile_id = '${SITTER}';
        `),
      ).rejects.toThrow(/nicht geaendert/);
      await expect(
        asJwt(db, "authenticated", ADMIN, `
          UPDATE public.fuehrungszeugnis_sightings
          SET document_id = NULL
          WHERE sitter_profile_id = '${SITTER}';
        `),
      ).rejects.toThrow(/nicht geaendert/);
      expect(await count(db, `public.fuehrungszeugnis_sightings WHERE sitter_profile_id = '${SITTER}' AND document_id = '${DOC}' AND valid_until < CURRENT_DATE + 1000`)).toBe(2);
    });

    it("sperrt das Loeschen eines einzelnen Vermerks, solange das Profil steht", async () => {
      await expect(
        asJwt(db, "service_role", null, `
          DELETE FROM public.fuehrungszeugnis_sightings WHERE sitter_profile_id = '${SITTER}';
        `),
      ).rejects.toThrow(/nicht geloescht/);
      expect(await count(db, `public.fuehrungszeugnis_sightings WHERE sitter_profile_id = '${SITTER}'`)).toBe(2);
    });

    it("sperrt das Loeschen eines einzelnen Dokuments mit Vermerk, solange das Profil steht", async () => {
      await expect(
        asJwt(db, "service_role", null, `DELETE FROM public.sitter_documents WHERE id = '${DOC}';`),
      ).rejects.toThrow(/Dokument mit Sichtvermerk/);
      expect(await count(db, `public.sitter_documents WHERE id = '${DOC}'`)).toBe(1);
    });

    it("laesst Datenbank-Rollen ohne JWT loeschen (Weg fuer die Frist aus #70)", async () => {
      await db.exec(`
        DELETE FROM public.fuehrungszeugnis_sightings
        WHERE sitter_profile_id = '${SITTER}' AND valid_until < CURRENT_DATE;
      `);
      expect(await count(db, `public.fuehrungszeugnis_sightings WHERE sitter_profile_id = '${SITTER}'`)).toBe(1);
    });

    it("laesst ON DELETE SET NULL zu, wenn das Dokument als Datenbank-Rolle geloescht wird", async () => {
      await db.exec(`DELETE FROM public.sitter_documents WHERE id = '${DOC}';`);
      expect(await count(db, `public.fuehrungszeugnis_sightings WHERE sitter_profile_id = '${SITTER}' AND document_id IS NULL`)).toBe(2);
    });

    it("Rueckweg stellt den alten Zustand her", async () => {
      await db.exec(r1300);
      const trig = await db.query<{ n: number }>(`
        SELECT count(*)::int AS n FROM pg_trigger WHERE tgname = 'trg_protect_fuehrungszeugnis_sighting'
      `);
      expect(trig.rows[0].n).toBe(0);
      await expect(
        asJwt(db, "service_role", null, `DELETE FROM public.sitter_profiles WHERE id = '${SITTER}';`),
      ).rejects.toThrow(/Sichtvermerk/);
    });
  });
});
