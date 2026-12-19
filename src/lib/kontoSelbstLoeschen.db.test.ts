import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";

// Konto selbst löschen (F7). Läuft mit den echten Schutz-Triggern aus 0200, 0600, 1300.
// Testdaten, keine echten Personen.
const ADMIN = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const ELTERN = "11111111-1111-4111-8111-111111111111";
const ELTERN_PROFIL = "11111111-0000-4000-8000-000000000001";
const SITTER = "22222222-2222-4222-8222-222222222222";
const SITTER_PROFIL = "22222222-0000-4000-8000-000000000001";
const SITTER_SP = "22222222-0000-4000-8000-000000000002";
const SITTER_DOC = "22222222-0000-4000-8000-000000000003";
const ANDERE = "33333333-3333-4333-8333-333333333333";
const ANDERE_PROFIL = "33333333-0000-4000-8000-000000000001";

const read = (p: string) => readFileSync(resolve(p), "utf8");
function slice(sql: string, from: string, to: string) {
  const start = sql.indexOf(from);
  const end = sql.indexOf(to, start);
  if (start < 0 || end < 0) throw new Error(`Abschnitt nicht gefunden: ${from}`);
  return sql.slice(start, end);
}
const m0200 = read("supabase/migrations/20261216000200_verify_certificate_no_auto_verify.sql");
const m0600 = read("supabase/migrations/20261216000600_fuehrungszeugnis_sighting.sql");
const m1300 = read("supabase/migrations/20261216001300_sitter_delete_with_sighting.sql");
const MIGRATION = read("supabase/migrations/20261218000500_konto_selbst_loeschen.sql");
const ROLLBACK = read("supabase/rollbacks/20261218000500_rollback.sql");
const FIX = read("supabase/migrations/20261219000100_konto_loeschen_private_sitter.sql");
const FIX_ROLLBACK = read("supabase/rollbacks/20261219000100_rollback.sql");

async function asJwt(db: PGlite, role: string, sub: string | null, sql: string) {
  await db.exec("BEGIN");
  try {
    await db.exec(`
      SELECT set_config('request.jwt.claim.role', '${role}', true);
      SELECT set_config('request.jwt.claim.sub', '${sub ?? ""}', true);
      SET LOCAL ROLE ${role};
    `);
    const res = await db.query<Record<string, unknown>>(sql);
    await db.exec("COMMIT");
    return res;
  } catch (error) {
    await db.exec("ROLLBACK");
    throw error;
  }
}

async function count(db: PGlite, sql: string) {
  const res = await db.query<{ n: number }>(`SELECT count(*)::int AS n FROM ${sql}`);
  return res.rows[0].n;
}

describe("Konto selbst löschen (F7)", () => {
  let db: PGlite;

  beforeAll(async () => {
    db = new PGlite();
    await db.exec(`
      CREATE ROLE anon NOINHERIT;
      CREATE ROLE authenticated NOINHERIT;
      CREATE ROLE service_role NOINHERIT;
      CREATE SCHEMA IF NOT EXISTS auth;
      GRANT USAGE ON SCHEMA auth, public TO anon, authenticated, service_role;
      CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid
      LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
      CREATE OR REPLACE FUNCTION auth.role() RETURNS text
      LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('request.jwt.claim.role', true), '') $$;
      CREATE OR REPLACE FUNCTION public.is_admin(_user_id uuid) RETURNS boolean
      LANGUAGE sql STABLE AS $$ SELECT _user_id = '${ADMIN}'::uuid $$;
      CREATE TABLE auth.users (id uuid PRIMARY KEY);
      CREATE TABLE public.profiles (
        id uuid PRIMARY KEY, user_id uuid NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE
      );
      CREATE TABLE public.sitter_profiles (
        id uuid PRIMARY KEY, profile_id uuid NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE
      );
      CREATE TABLE public.sitter_documents (
        id uuid PRIMARY KEY,
        sitter_profile_id uuid NOT NULL REFERENCES public.sitter_profiles(id) ON DELETE CASCADE,
        document_type text, education_label text, file_path text
      );
      CREATE TABLE public.audit_logs (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(), timestamp timestamptz NOT NULL DEFAULT now(),
        user_id uuid NOT NULL, action text NOT NULL, target_type text NOT NULL, target_id uuid,
        metadata jsonb NOT NULL DEFAULT '{}'::jsonb
      );
      CREATE TABLE public.conversations (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), parent_id uuid NOT NULL, sitter_user_id uuid NOT NULL);
      CREATE TABLE public.messages (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        conversation_id uuid NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
        sender_id uuid NOT NULL, content text
      );
      CREATE TABLE public.bookings (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(), parent_id uuid NOT NULL,
        sitter_profile_id uuid NOT NULL REFERENCES public.sitter_profiles(id) ON DELETE CASCADE
      );
      CREATE TABLE public.reviews (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(), parent_id uuid NOT NULL,
        booking_id uuid NOT NULL REFERENCES public.bookings(id) ON DELETE CASCADE
      );
      CREATE TABLE public.children (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        parent_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE, diagnose text
      );
      CREATE TABLE public.feedback (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL, message text);
      CREATE TABLE public.profiles_private (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL, phone text);
    `);
    await db.exec(slice(m0200, "CREATE OR REPLACE FUNCTION public.is_db_migration_actor", "CREATE OR REPLACE FUNCTION public.block_function_profile_verification"));
    await db.exec(slice(m0600, "CREATE TABLE IF NOT EXISTS public.fuehrungszeugnis_sightings", "CREATE INDEX IF NOT EXISTS fuehrungszeugnis_sightings_sitter_idx"));
    await db.exec(slice(m0600, "CREATE OR REPLACE FUNCTION public.enforce_fuehrungszeugnis_sighting", "-- ---------------------------------------------------------------------------\n-- Art. 10"));
    await db.exec(m1300);
    await db.exec(`
      INSERT INTO auth.users VALUES ('${ADMIN}'), ('${ELTERN}'), ('${SITTER}'), ('${ANDERE}');
      INSERT INTO public.profiles VALUES ('${ELTERN_PROFIL}', '${ELTERN}'), ('${SITTER_PROFIL}', '${SITTER}'), ('${ANDERE_PROFIL}', '${ANDERE}');
      INSERT INTO public.sitter_profiles VALUES ('${SITTER_SP}', '${SITTER_PROFIL}');
      INSERT INTO public.sitter_documents (id, sitter_profile_id, document_type, file_path)
        VALUES ('${SITTER_DOC}', '${SITTER_SP}', 'fuehrungszeugnis', '${SITTER}/fz.pdf');
      INSERT INTO public.conversations (parent_id, sitter_user_id) VALUES ('${ELTERN}', '${SITTER}'), ('${ANDERE}', '${SITTER}');
      INSERT INTO public.messages (conversation_id, sender_id, content)
        SELECT id, parent_id, '[TEST]' FROM public.conversations;
      INSERT INTO public.bookings (parent_id, sitter_profile_id) VALUES ('${ELTERN}', '${SITTER_SP}'), ('${ANDERE}', '${SITTER_SP}');
      INSERT INTO public.reviews (parent_id, booking_id) SELECT parent_id, id FROM public.bookings;
      INSERT INTO public.children (parent_id, diagnose) VALUES ('${ELTERN}', '[TEST]'), ('${ANDERE}', '[TEST]');
      INSERT INTO public.feedback (user_id, message) VALUES ('${ELTERN}', '[TEST]'), ('${ANDERE}', '[TEST]');
      INSERT INTO public.profiles_private (user_id, phone) VALUES ('${ELTERN}', '[TEST]'), ('${ANDERE}', '[TEST]');
    `);
    // Wie ein Admin-Aufruf (JWT gesetzt), Tabellenrechte bleiben beim Superuser.
    await db.exec(`
      BEGIN;
      SELECT set_config('request.jwt.claim.role', 'authenticated', true);
      SELECT set_config('request.jwt.claim.sub', '${ADMIN}', true);
      INSERT INTO public.fuehrungszeugnis_sightings (sitter_profile_id, document_id, viewed_at, valid_until)
      VALUES ('${SITTER_SP}', '${SITTER_DOC}', CURRENT_DATE, CURRENT_DATE + 365);
      COMMIT;
    `);
    await db.exec(MIGRATION);
    await db.exec(MIGRATION);
    await db.exec(`GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;`);
  }, 30_000);

  it("vorher: Sitter hat einen Führungszeugnis-Vermerk", async () => {
    expect(await count(db, `public.fuehrungszeugnis_sightings WHERE sitter_profile_id = '${SITTER_SP}'`)).toBe(1);
  });

  it("Nutzer und Eltern können die Funktion nicht aufrufen", async () => {
    await expect(asJwt(db, "authenticated", ELTERN, `SELECT public.konto_daten_loeschen('${ELTERN}')`)).rejects.toThrow(
      /permission denied/,
    );
    await expect(asJwt(db, "anon", null, `SELECT public.konto_daten_loeschen('${ELTERN}')`)).rejects.toThrow(
      /permission denied/,
    );
  });

  it("Admin-Konten werden nicht selbst gelöscht", async () => {
    await expect(asJwt(db, "service_role", null, `SELECT public.konto_daten_loeschen('${ADMIN}')`)).rejects.toThrow(
      /Admin-Konten/,
    );
  });

  it("Eltern: Kinder, Buchungen, Bewertungen, Gespräche, Feedback, private Daten weg, andere bleiben", async () => {
    await asJwt(db, "service_role", null, `SELECT public.konto_daten_loeschen('${ELTERN}')`);
    for (const t of ["children", "bookings", "reviews", "conversations", "feedback", "profiles_private"]) {
      const spalte = t === "feedback" || t === "profiles_private" ? "user_id" : "parent_id";
      expect(await count(db, `public.${t} WHERE ${spalte} = '${ELTERN}'`)).toBe(0);
      expect(await count(db, `public.${t} WHERE ${spalte} = '${ANDERE}'`)).toBe(1);
    }
    expect(await count(db, `public.messages WHERE sender_id = '${ELTERN}'`)).toBe(0);
    expect(await count(db, `public.messages WHERE sender_id = '${ANDERE}'`)).toBe(1);
  });

  it("Sitter: Profil, Dokumente, Vermerke und Gespräche weg, auch trotz Schutz-Trigger", async () => {
    await asJwt(db, "service_role", null, `SELECT public.konto_daten_loeschen('${SITTER}')`);
    expect(await count(db, `public.sitter_profiles WHERE id = '${SITTER_SP}'`)).toBe(0);
    expect(await count(db, `public.sitter_documents WHERE sitter_profile_id = '${SITTER_SP}'`)).toBe(0);
    expect(await count(db, `public.fuehrungszeugnis_sightings WHERE sitter_profile_id = '${SITTER_SP}'`)).toBe(0);
    expect(await count(db, `public.conversations WHERE sitter_user_id = '${SITTER}'`)).toBe(0);
    // Buchungen der anderen Familie bei diesem Sitter gehen per Kaskade mit.
    expect(await count(db, `public.bookings WHERE sitter_profile_id = '${SITTER_SP}'`)).toBe(0);
  });

  it("danach löscht auth.admin.deleteUser den Rest per Kaskade", async () => {
    await db.exec(`DELETE FROM auth.users WHERE id IN ('${ELTERN}', '${SITTER}')`);
    expect(await count(db, `public.profiles WHERE user_id IN ('${ELTERN}', '${SITTER}')`)).toBe(0);
    expect(await count(db, `public.profiles WHERE user_id = '${ANDERE}'`)).toBe(1);
  });

  it("Rollback entfernt die Funktion", async () => {
    await db.exec(ROLLBACK);
    await expect(db.query(`SELECT public.konto_daten_loeschen('${ANDERE}')`)).rejects.toThrow(/does not exist/);
  });
});

describe("Konto löschen, Nachzug private Sitter-Daten (20261219000100)", () => {
  let db: PGlite;
  const SITTER2 = "44444444-4444-4444-8444-444444444444";
  const SITTER2_PROFIL = "44444444-0000-4000-8000-000000000001";
  const SITTER2_SP = "44444444-0000-4000-8000-000000000002";
  const ANDERE2 = "55555555-5555-4555-8555-555555555555";

  beforeAll(async () => {
    db = new PGlite();
    await db.exec(`
      CREATE ROLE anon NOINHERIT;
      CREATE ROLE authenticated NOINHERIT;
      CREATE ROLE service_role NOINHERIT;
      CREATE SCHEMA IF NOT EXISTS auth;
      GRANT USAGE ON SCHEMA auth, public TO anon, authenticated, service_role;
      CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid
      LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
      CREATE OR REPLACE FUNCTION public.is_admin(_user_id uuid) RETURNS boolean
      LANGUAGE sql STABLE AS $$ SELECT false $$;
      CREATE TABLE auth.users (id uuid PRIMARY KEY);
      CREATE TABLE public.profiles (
        id uuid PRIMARY KEY, user_id uuid NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE
      );
      CREATE TABLE public.sitter_profiles (
        id uuid PRIMARY KEY, profile_id uuid NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE
      );
      CREATE TABLE public.sitter_profiles_private (
        sitter_profile_id uuid PRIMARY KEY, user_id uuid NOT NULL, tax_id text, email text, phone text
      );
      CREATE TABLE public.sitter_profile_views (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        sitter_profile_id uuid NOT NULL, viewer_user_id uuid
      );
      CREATE TABLE public.billing_cancellations (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        sitter_profile_id uuid NOT NULL, parent_id uuid NOT NULL
      );
      CREATE TABLE public.billing_submissions (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        sitter_profile_id uuid NOT NULL
      );
      CREATE TABLE public.conversations (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), parent_id uuid NOT NULL, sitter_user_id uuid NOT NULL);
      CREATE TABLE public.bookings (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), parent_id uuid NOT NULL, sitter_profile_id uuid NOT NULL);
      CREATE TABLE public.profiles_private (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL);
    `);
    await db.exec(MIGRATION);
    await db.exec(FIX);
    await db.exec(FIX);
    await db.exec(`
      INSERT INTO auth.users VALUES ('${SITTER2}'), ('${ANDERE2}');
      INSERT INTO public.profiles VALUES ('${SITTER2_PROFIL}', '${SITTER2}');
      INSERT INTO public.sitter_profiles VALUES ('${SITTER2_SP}', '${SITTER2_PROFIL}');
      INSERT INTO public.sitter_profiles_private (sitter_profile_id, user_id, tax_id, email, phone)
        VALUES ('${SITTER2_SP}', '${SITTER2}', '[TEST]', '[TEST]', '[TEST]');
      INSERT INTO public.sitter_profile_views (sitter_profile_id, viewer_user_id)
        VALUES ('${SITTER2_SP}', '${ANDERE2}'), ('${SITTER2_SP}', NULL);
      INSERT INTO public.billing_cancellations (sitter_profile_id, parent_id)
        VALUES ('${SITTER2_SP}', '${ANDERE2}');
      INSERT INTO public.billing_submissions (sitter_profile_id) VALUES ('${SITTER2_SP}');
      INSERT INTO public.profiles_private (user_id) VALUES ('${SITTER2}');
    `);
    await db.exec(`GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;`);
  }, 30_000);

  it("vorher: private Sitter-Zeile und die Tabellen ohne CASCADE sind da", async () => {
    expect(await count(db, `public.sitter_profiles_private WHERE user_id = '${SITTER2}'`)).toBe(1);
    expect(await count(db, `public.sitter_profile_views WHERE sitter_profile_id = '${SITTER2_SP}'`)).toBe(2);
    expect(await count(db, `public.billing_cancellations WHERE sitter_profile_id = '${SITTER2_SP}'`)).toBe(1);
    expect(await count(db, `public.billing_submissions WHERE sitter_profile_id = '${SITTER2_SP}'`)).toBe(1);
  });

  it("nach dem Löschen des Sitter-Kontos sind die privaten Zeilen weg", async () => {
    await asJwt(db, "service_role", null, `SELECT public.konto_daten_loeschen('${SITTER2}')`);
    expect(await count(db, `public.sitter_profiles WHERE id = '${SITTER2_SP}'`)).toBe(0);
    expect(await count(db, `public.sitter_profiles_private WHERE user_id = '${SITTER2}'`)).toBe(0);
    expect(await count(db, `public.sitter_profiles_private WHERE sitter_profile_id = '${SITTER2_SP}'`)).toBe(0);
    expect(await count(db, `public.sitter_profile_views WHERE sitter_profile_id = '${SITTER2_SP}'`)).toBe(0);
    expect(await count(db, `public.billing_cancellations WHERE sitter_profile_id = '${SITTER2_SP}'`)).toBe(0);
    expect(await count(db, `public.billing_submissions WHERE sitter_profile_id = '${SITTER2_SP}'`)).toBe(0);
    expect(await count(db, `public.profiles_private WHERE user_id = '${SITTER2}'`)).toBe(0);
  });

  it("Rückweg stellt die Funktion von 0500 wieder her", async () => {
    await db.exec(FIX_ROLLBACK);
    const def = await db.query<{ d: string }>(
      `SELECT pg_get_functiondef('public.konto_daten_loeschen(uuid)'::regprocedure) AS d`,
    );
    expect(def.rows[0].d).not.toMatch(/sitter_profiles_private/);
    await db.exec(ROLLBACK);
    await expect(db.query(`SELECT public.konto_daten_loeschen('${ANDERE2}')`)).rejects.toThrow(/does not exist/);
  });
});
