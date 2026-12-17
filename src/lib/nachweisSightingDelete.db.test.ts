import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { beforeEach, describe, expect, it } from "vitest";

// #77 + #87: Ein Sitter mit Nachweis-Vermerk laesst sich ganz loeschen
// (Art. 17 DSGVO). Einzelne Vermerke und einzelne Dokumente mit Vermerk
// bleiben gesperrt. Laeuft gegen die echten Funktionen aus 0200, 0600, 1200
// und, sobald sie im Branch liegt, 1300 (#88).
// Testdaten, keine echten Personen.

const ADMIN = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const SITTER_USER = "11111111-1111-4111-8111-111111111111";
const SITTER_PROFILE = "22222222-2222-4222-8222-222222222222";
const SITTER = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const DOC_AUSWEIS = "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee1";
const DOC_PRAXIS = "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee2";
const DOC_FZ = "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee3";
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

const M1300_PATH = "supabase/migrations/20261216001300_sitter_delete_with_sighting.sql";
const m0200 = read("supabase/migrations/20261216000200_verify_certificate_no_auto_verify.sql");
const m0600 = read("supabase/migrations/20261216000600_fuehrungszeugnis_sighting.sql");
const m1200 = read("supabase/migrations/20261216001200_nachweis_sightings.sql");
const r1200 = read("supabase/rollbacks/20261216001200_rollback.sql");
const has1300 = existsSync(resolve(M1300_PATH));

async function setup(opts: { with1300?: boolean; withFzSighting?: boolean } = {}) {
  const db = new PGlite();
  await db.exec(`
    CREATE ROLE anon NOINHERIT;
    CREATE ROLE authenticated NOINHERIT;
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
    CREATE TYPE public.care_need_type AS ENUM ('autismus_spektrum', 'epilepsie');
    CREATE TABLE auth.users (id uuid PRIMARY KEY);
    CREATE TABLE public.profiles (
      id uuid PRIMARY KEY,
      user_id uuid NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
      is_blocked boolean NOT NULL DEFAULT false
    );
    CREATE TABLE public.sitter_profiles (
      id uuid PRIMARY KEY,
      profile_id uuid NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE
    );
    CREATE OR REPLACE FUNCTION public.get_own_sitter_profile_id(_user_id uuid) RETURNS uuid
    LANGUAGE sql STABLE SECURITY DEFINER AS $$
      SELECT sp.id FROM public.sitter_profiles sp
      JOIN public.profiles p ON p.id = sp.profile_id
      WHERE p.user_id = _user_id LIMIT 1
    $$;
    CREATE TABLE public.sitter_documents (
      id uuid PRIMARY KEY,
      sitter_profile_id uuid NOT NULL REFERENCES public.sitter_profiles(id) ON DELETE CASCADE,
      document_type text,
      education_label text,
      file_path text,
      created_at timestamptz NOT NULL DEFAULT now(),
      copy_purged_at timestamptz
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
  await db.exec(m1200);
  if (opts.with1300) await db.exec(read(M1300_PATH));

  await db.exec(`
    INSERT INTO auth.users (id) VALUES ('${SITTER_USER}'), ('${OTHER_USER}');
    INSERT INTO public.profiles (id, user_id) VALUES
      ('${SITTER_PROFILE}', '${SITTER_USER}'), ('${OTHER_PROFILE}', '${OTHER_USER}');
    INSERT INTO public.sitter_profiles (id, profile_id) VALUES
      ('${SITTER}', '${SITTER_PROFILE}'), ('${OTHER}', '${OTHER_PROFILE}');
    INSERT INTO public.sitter_documents (id, sitter_profile_id, document_type, file_path) VALUES
      ('${DOC_AUSWEIS}', '${SITTER}', 'ausweis', '${SITTER_USER}/ausweis.pdf'),
      ('${DOC_PRAXIS}', '${SITTER}', 'praxisnachweis', '${SITTER_USER}/zeugnis.pdf'),
      ('${DOC_FZ}', '${SITTER}', 'fuehrungszeugnis', '${SITTER_USER}/fz.pdf'),
      ('${OTHER_DOC}', '${OTHER}', 'ausweis', '${OTHER_USER}/ausweis.pdf');
  `);
  // Vermerke mit Admin-JWT, damit die Trigger auch audit_logs schreiben.
  await asJwt(db, "authenticated", ADMIN, `
    INSERT INTO public.sitter_nachweis_sightings
      (sitter_profile_id, document_id, kind, outcome, name_matches)
    VALUES
      ('${SITTER}', '${DOC_AUSWEIS}', 'ausweis', 'eingesehen', true),
      ('${OTHER}', '${OTHER_DOC}', 'ausweis', 'eingesehen', true);
    INSERT INTO public.sitter_nachweis_sightings
      (sitter_profile_id, document_id, kind, outcome, taetigkeit, care_needs, started_on, nachweis_art)
    VALUES
      ('${SITTER}', '${DOC_PRAXIS}', 'praxis', 'eingesehen', 'schulbegleitung',
       ARRAY['autismus_spektrum']::public.care_need_type[],
       date_trunc('month', CURRENT_DATE)::date - interval '3 years', 'arbeitszeugnis');
  `);
  if (opts.withFzSighting) {
    await asJwt(db, "authenticated", ADMIN, `
      INSERT INTO public.fuehrungszeugnis_sightings (sitter_profile_id, document_id, viewed_at, valid_until)
      VALUES ('${SITTER}', '${DOC_FZ}', CURRENT_DATE, CURRENT_DATE + 365);
    `);
  }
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

async function expectSitterGone(db: PGlite) {
  expect(await count(db, `auth.users WHERE id = '${SITTER_USER}'`)).toBe(0);
  expect(await count(db, `public.profiles WHERE id = '${SITTER_PROFILE}'`)).toBe(0);
  expect(await count(db, `public.sitter_profiles WHERE id = '${SITTER}'`)).toBe(0);
  expect(await count(db, `public.sitter_documents WHERE sitter_profile_id = '${SITTER}'`)).toBe(0);
  expect(await count(db, `public.sitter_nachweis_sightings WHERE sitter_profile_id = '${SITTER}'`)).toBe(0);
  expect(await count(db, `public.fuehrungszeugnis_sightings WHERE sitter_profile_id = '${SITTER}'`)).toBe(0);
  // Der andere Sitter bleibt unberuehrt.
  expect(await count(db, `public.sitter_nachweis_sightings WHERE sitter_profile_id = '${OTHER}'`)).toBe(1);
  expect(await count(db, `public.sitter_documents WHERE id = '${OTHER_DOC}'`)).toBe(1);
}

describe("Sitter-Loeschung mit Nachweis-Vermerk (#77, ohne #88)", () => {
  let db: PGlite;
  beforeEach(async () => {
    db = await setup();
  });

  it("Admin-Weg: delete-user loescht Profil und Auth-User, Vermerke gehen mit", async () => {
    await asJwt(db, "service_role", null, `
      DELETE FROM public.sitter_profiles WHERE profile_id = '${SITTER_PROFILE}';
      DELETE FROM public.profiles WHERE user_id = '${SITTER_USER}';
    `);
    // auth.admin.deleteUser laeuft als supabase_auth_admin ohne JWT.
    await db.exec(`DELETE FROM auth.users WHERE id = '${SITTER_USER}';`);
    await expectSitterGone(db);
  });

  it("Selbstloeschung: Loeschen des Auth-Users raeumt per Kaskade alles ab, auch mit Nutzer-JWT", async () => {
    await asJwt(db, "authenticated", SITTER_USER, `DELETE FROM auth.users WHERE id = '${SITTER_USER}';`);
    await expectSitterGone(db);
  });

  it("sperrt das Aendern eines einzelnen Vermerks, auch fuer service_role", async () => {
    await expect(
      asJwt(db, "service_role", null, `
        UPDATE public.sitter_nachweis_sightings SET viewed_at = CURRENT_DATE - 1
        WHERE sitter_profile_id = '${SITTER}';
      `),
    ).rejects.toThrow(/nicht geaendert/);
    // document_id leeren geht nur, wenn das Dokument schon weg ist.
    await expect(
      asJwt(db, "authenticated", ADMIN, `
        UPDATE public.sitter_nachweis_sightings SET document_id = NULL
        WHERE sitter_profile_id = '${SITTER}';
      `),
    ).rejects.toThrow(/nicht geaendert/);
    expect(await count(db, `public.sitter_nachweis_sightings WHERE sitter_profile_id = '${SITTER}' AND document_id IS NOT NULL AND viewed_at = CURRENT_DATE`)).toBe(2);
  });

  it("sperrt das Loeschen eines einzelnen Vermerks, solange das Profil steht", async () => {
    await expect(
      asJwt(db, "service_role", null, `
        DELETE FROM public.sitter_nachweis_sightings WHERE sitter_profile_id = '${SITTER}';
      `),
    ).rejects.toThrow(/nicht geloescht/);
    expect(await count(db, `public.sitter_nachweis_sightings WHERE sitter_profile_id = '${SITTER}'`)).toBe(2);
  });

  it("sperrt das Loeschen eines einzelnen Dokuments mit Vermerk, solange das Profil steht", async () => {
    await expect(
      asJwt(db, "service_role", null, `DELETE FROM public.sitter_documents WHERE id = '${DOC_PRAXIS}';`),
    ).rejects.toThrow(/Dokument mit Sichtvermerk/);
    await expect(
      asJwt(db, "authenticated", SITTER_USER, `DELETE FROM public.sitter_documents WHERE id = '${DOC_AUSWEIS}';`),
    ).rejects.toThrow(/Dokument mit Sichtvermerk/);
    expect(await count(db, `public.sitter_documents WHERE sitter_profile_id = '${SITTER}'`)).toBe(3);
  });

  it("laesst Datenbank-Rollen ohne JWT loeschen (Weg fuer die Frist aus #70)", async () => {
    await db.exec(`DELETE FROM public.sitter_nachweis_sightings WHERE kind = 'praxis';`);
    expect(await count(db, `public.sitter_nachweis_sightings WHERE sitter_profile_id = '${SITTER}'`)).toBe(1);
  });

  it("laesst ON DELETE SET NULL zu, wenn das Dokument als Datenbank-Rolle geloescht wird", async () => {
    await db.exec(`DELETE FROM public.sitter_documents WHERE id = '${DOC_AUSWEIS}';`);
    expect(await count(db, `public.sitter_nachweis_sightings WHERE sitter_profile_id = '${SITTER}' AND document_id IS NULL`)).toBe(1);
  });

  it("Rueckweg entfernt den Schutz-Trigger, die Vermerke bleiben in der Sicherung", async () => {
    await db.exec(r1200);
    const trig = await db.query<{ n: number }>(`
      SELECT count(*)::int AS n FROM pg_trigger
      WHERE tgname IN ('trg_protect_nachweis_sighting', 'trg_block_document_delete_after_nachweis_sighting')
    `);
    expect(trig.rows[0].n).toBe(0);
    const fn = await db.query<{ f: string | null }>(`SELECT to_regproc('public.protect_nachweis_sighting')::text AS f`);
    expect(fn.rows[0].f).toBeNull();
    expect(await count(db, "public.sitter_nachweis_sightings_backup_20261216001200")).toBe(3);
  });
});

describe.runIf(has1300)("Sitter-Loeschung mit Fuehrungszeugnis- und Nachweis-Vermerk (#77 mit #88)", () => {
  let db: PGlite;
  beforeEach(async () => {
    db = await setup({ with1300: true, withFzSighting: true });
  });

  it("Admin-Weg loescht Profil und Auth-User", async () => {
    await asJwt(db, "service_role", null, `
      DELETE FROM public.sitter_profiles WHERE profile_id = '${SITTER_PROFILE}';
      DELETE FROM public.profiles WHERE user_id = '${SITTER_USER}';
    `);
    await db.exec(`DELETE FROM auth.users WHERE id = '${SITTER_USER}';`);
    await expectSitterGone(db);
  });

  it("Selbstloeschung mit Nutzer-JWT loescht alles", async () => {
    await asJwt(db, "authenticated", SITTER_USER, `DELETE FROM auth.users WHERE id = '${SITTER_USER}';`);
    await expectSitterGone(db);
  });

  it("einzelne Vermerke und Dokumente bleiben gesperrt", async () => {
    await expect(
      asJwt(db, "service_role", null, `DELETE FROM public.sitter_nachweis_sightings WHERE sitter_profile_id = '${SITTER}';`),
    ).rejects.toThrow(/nicht geloescht/);
    await expect(
      asJwt(db, "service_role", null, `DELETE FROM public.sitter_documents WHERE id = '${DOC_FZ}';`),
    ).rejects.toThrow(/Dokument mit Sichtvermerk/);
    await expect(
      asJwt(db, "service_role", null, `DELETE FROM public.sitter_documents WHERE id = '${DOC_PRAXIS}';`),
    ).rejects.toThrow(/Dokument mit Sichtvermerk/);
  });
});
