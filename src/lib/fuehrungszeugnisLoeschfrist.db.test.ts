import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";

// #70: Sichtvermerke zum Führungszeugnis spätestens 6 Monate nach der letzten
// Tätigkeit löschen. Läuft gegen die echten Funktionen aus 0200, 0600, 1300.
// Testdaten, keine echten Personen.

const ADMIN = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
// Je Sitter: Nutzer, Profil, Sitter-Profil, Dokument.
const ids = (n: number) => ({
  user: `1000000${n}-0000-4000-8000-000000000000`,
  profile: `2000000${n}-0000-4000-8000-000000000000`,
  sitter: `3000000${n}-0000-4000-8000-000000000000`,
  doc: `4000000${n}-0000-4000-8000-000000000000`,
});
const OHNE_TAETIGKEIT = ids(1); // Einsicht vor 7 Monaten, nichts danach
const LOGIN = ids(2); // Einsicht vor 7 Monaten, Login vor 5 Monaten
const BUCHUNG = ids(3); // Einsicht vor 7 Monaten, Buchung vor 5 Monaten, Login vor 8
const FRISCH = ids(4); // Einsicht vor 5 Monaten, nichts danach
const ALLE = [OHNE_TAETIGKEIT, LOGIN, BUCHUNG, FRISCH];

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
const MIGRATION = read("supabase/migrations/20261218000200_fuehrungszeugnis_loeschfrist.sql");
const ROLLBACK = read("supabase/rollbacks/20261218000200_rollback.sql");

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

const vor = (monate: number) => `(now() - interval '${monate} months')`;

describe("Löschfrist Führungszeugnis-Vermerke (#70)", () => {
  let db: PGlite;

  beforeAll(async () => {
    db = new PGlite();
    await db.exec(`
      CREATE ROLE anon NOINHERIT;
      CREATE ROLE authenticated NOINHERIT;
      CREATE ROLE service_role NOINHERIT;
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
      LANGUAGE sql STABLE AS $$ SELECT _user_id = '${ADMIN}'::uuid $$;
      CREATE TABLE auth.users (id uuid PRIMARY KEY, last_sign_in_at timestamptz);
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
      CREATE TABLE public.bookings (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        sitter_profile_id uuid NOT NULL REFERENCES public.sitter_profiles(id) ON DELETE CASCADE,
        status text NOT NULL,
        updated_at timestamptz NOT NULL DEFAULT now()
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
    await db.exec(m1300);

    for (const s of ALLE) {
      await db.exec(`
        INSERT INTO auth.users (id) VALUES ('${s.user}');
        INSERT INTO public.profiles (id, user_id) VALUES ('${s.profile}', '${s.user}');
        INSERT INTO public.sitter_profiles (id, profile_id) VALUES ('${s.sitter}', '${s.profile}');
        INSERT INTO public.sitter_documents (id, sitter_profile_id, document_type, file_path)
          VALUES ('${s.doc}', '${s.sitter}', 'fuehrungszeugnis', '${s.sitter}/fz.pdf');
      `);
    }
    await db.exec(`
      UPDATE auth.users SET last_sign_in_at = ${vor(5)} WHERE id = '${LOGIN.user}';
      UPDATE auth.users SET last_sign_in_at = ${vor(8)} WHERE id = '${BUCHUNG.user}';
      INSERT INTO public.bookings (sitter_profile_id, status, updated_at) VALUES
        ('${BUCHUNG.sitter}', 'completed', ${vor(5)}),
        ('${OHNE_TAETIGKEIT.sitter}', 'rejected', ${vor(1)});
    `);
    // Vermerke mit Admin-JWT, damit der Trigger auch audit_logs schreibt.
    const zeilen = [
      [OHNE_TAETIGKEIT, 7],
      [LOGIN, 7],
      [BUCHUNG, 7],
      [FRISCH, 5],
    ] as const;
    for (const [s, monate] of zeilen) {
      await asJwt(db, "authenticated", ADMIN, `
        INSERT INTO public.fuehrungszeugnis_sightings (sitter_profile_id, document_id, viewed_at, valid_until)
        VALUES ('${s.sitter}', '${s.doc}', ${vor(monate)}::date, (${vor(monate)} + interval '1 year')::date);
      `);
      await db.exec(`
        UPDATE public.audit_logs SET timestamp = ${vor(monate)}
        WHERE metadata ->> 'sitter_profile_id' = '${s.sitter}';
      `);
    }
    // Protokoll eines längst gelöschten Kontos, älter als 6 Monate.
    await db.exec(`
      INSERT INTO public.audit_logs (timestamp, user_id, action, target_type, metadata) VALUES
        (${vor(9)}, '${ADMIN}', 'create', 'sitter_document',
         '{"sighting": true, "sitter_profile_id": "99999999-0000-4000-8000-000000000000", "viewed_at": "2026-01-01", "valid_until": "2027-01-01"}'),
        (${vor(9)}, '${ADMIN}', 'create', 'sitter_document',
         '{"sighting": true, "kind": "ausweis", "sitter_profile_id": "99999999-0000-4000-8000-000000000000", "viewed_at": "2026-01-01"}');
      CREATE TABLE public.fuehrungszeugnis_sightings_backup_20261216000600 AS
        SELECT * FROM public.fuehrungszeugnis_sightings;
    `);
  }, 30_000);

  it("vorher: ohne Löschlauf bleiben alle Vermerke stehen", async () => {
    expect(await count(db, "public.fuehrungszeugnis_sightings")).toBe(4);
  });

  it("Migration läuft zweimal ohne Fehler, auch ohne pg_cron", async () => {
    await db.exec(MIGRATION);
    await db.exec(MIGRATION);
    expect(await count(db, "public.fuehrungszeugnis_sightings")).toBe(4);
  });

  it("nur die Datenbank selbst darf löschen, kein Nutzer und kein service_role", async () => {
    for (const role of ["anon", "authenticated", "service_role"]) {
      await db.exec("BEGIN");
      await db.exec(`SET LOCAL ROLE ${role}`);
      await expect(db.query("SELECT * FROM public.fuehrungszeugnis_vermerke_loeschen()")).rejects.toThrow(
        /permission denied/,
      );
      await db.exec("ROLLBACK");
    }
  });

  it("Löschlauf: 7 Monate ohne Tätigkeit weg, Login oder Buchung vor 5 Monaten bleibt, 5 Monate alter Vermerk bleibt", async () => {
    const res = await db.query<{ vermerke: number; protokoll: number; sicherung: number }>(
      "SELECT * FROM public.fuehrungszeugnis_vermerke_loeschen()",
    );
    expect(res.rows[0]).toEqual({ vermerke: 1, protokoll: 2, sicherung: 1 });

    const bleibt = await db.query<{ sitter_profile_id: string }>(
      "SELECT sitter_profile_id FROM public.fuehrungszeugnis_sightings ORDER BY 1",
    );
    expect(bleibt.rows.map((r) => r.sitter_profile_id)).toEqual([LOGIN.sitter, BUCHUNG.sitter, FRISCH.sitter]);
  });

  it("Protokoll: Einträge zu gelöschten Vermerken sind weg, Nachweis-Protokolle bleiben", async () => {
    expect(
      await count(db, `public.audit_logs WHERE metadata ->> 'sitter_profile_id' = '${OHNE_TAETIGKEIT.sitter}'`),
    ).toBe(0);
    expect(
      await count(db, `public.audit_logs WHERE metadata ->> 'sitter_profile_id' = '${LOGIN.sitter}'`),
    ).toBe(1);
    expect(await count(db, "public.audit_logs WHERE metadata ? 'kind'")).toBe(1);
  });

  it("Sicherungstabelle aus dem Rückweg 0600 hat dieselbe Frist", async () => {
    expect(
      await count(
        db,
        `public.fuehrungszeugnis_sightings_backup_20261216000600 WHERE sitter_profile_id = '${OHNE_TAETIGKEIT.sitter}'`,
      ),
    ).toBe(0);
    expect(await count(db, "public.fuehrungszeugnis_sightings_backup_20261216000600")).toBe(3);
  });

  it("zweiter Löschlauf löscht nichts mehr", async () => {
    const res = await db.query("SELECT * FROM public.fuehrungszeugnis_vermerke_loeschen()");
    expect(res.rows[0]).toEqual({ vermerke: 0, protokoll: 0, sicherung: 0 });
  });

  it("Rollback entfernt Funktionen, Vermerke bleiben", async () => {
    await db.exec(ROLLBACK);
    await expect(db.query("SELECT * FROM public.fuehrungszeugnis_vermerke_loeschen()")).rejects.toThrow(
      /does not exist/,
    );
    expect(await count(db, "public.fuehrungszeugnis_sightings")).toBe(3);
  });

  it("Datenschutzseite nennt die Frist", () => {
    const page = read("src/pages/Datenschutz.tsx");
    expect(page).toMatch(/Vermerk zur Einsicht ins Führungszeugnis/);
    expect(page).toMatch(/Spätestens 6 Monate nach der letzten Tätigkeit/);
  });
});
