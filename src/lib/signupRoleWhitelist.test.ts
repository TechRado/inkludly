// @vitest-environment node
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, expect, test } from "vitest";

// Läuft in CI über `bun run test` (Job test) gegen eine PGlite-Wegwerf-DB.
// Kein Kontakt zur Live-Datenbank.

const migration = readFileSync(
  resolve("supabase/migrations/20261216000300_signup_role_whitelist.sql"),
  "utf8",
);

const fixture = `
CREATE SCHEMA IF NOT EXISTS auth;
CREATE TABLE auth.users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text,
  raw_user_meta_data jsonb NOT NULL DEFAULT '{}'::jsonb
);
CREATE OR REPLACE FUNCTION auth.role() RETURNS text
LANGUAGE sql STABLE AS $$
  SELECT nullif(current_setting('request.jwt.claim.role', true), '')
$$;
CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid
LANGUAGE sql STABLE AS $$
  SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN CREATE ROLE anon NOLOGIN; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN CREATE ROLE authenticated NOLOGIN; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN CREATE ROLE service_role NOLOGIN BYPASSRLS; END IF;
END $$;
CREATE TYPE public.app_role AS ENUM ('eltern', 'fachkraft', 'admin');
CREATE TABLE public.profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL DEFAULT ''
);
CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
$$;
CREATE OR REPLACE FUNCTION public.is_admin(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.has_role(_user_id, 'admin')
$$;
GRANT ALL ON TABLE public.user_roles TO anon, authenticated, service_role;
GRANT ALL ON TABLE public.profiles TO anon, authenticated, service_role;
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
`;

let db: PGlite;

beforeAll(async () => {
  db = new PGlite();
  await db.exec(fixture);
  await db.exec(migration);
});

afterAll(async () => {
  await db?.close();
});

async function rolesOf(userId: string): Promise<string[]> {
  const result = await db.query<{ role: string }>(
    "SELECT role::text AS role FROM public.user_roles WHERE user_id = $1 ORDER BY role",
    [userId],
  );
  return result.rows.map((row) => row.role);
}

test("Eltern-Anmeldung bleibt eltern, ein späterer Trigger darf nicht auf fachkraft drehen", async () => {
  const parent = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1";
  await db.exec(
    `INSERT INTO auth.users (id, raw_user_meta_data) VALUES ('${parent}', '{"role":"parent","full_name":"Eltern"}'::jsonb)`,
  );
  expect(await rolesOf(parent)).toEqual(["eltern"]);

  const promoted = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2";
  await db.exec(`
    CREATE OR REPLACE FUNCTION public.zzz_promote_parent()
    RETURNS trigger LANGUAGE plpgsql AS $fn$
    BEGIN
      UPDATE public.user_roles
      SET role = 'fachkraft'
      WHERE user_id = NEW.id AND role = 'eltern';
      RETURN NEW;
    END;
    $fn$;
    DROP TRIGGER IF EXISTS zzz_promote_parent ON auth.users;
    CREATE TRIGGER zzz_promote_parent
      AFTER INSERT ON auth.users
      FOR EACH ROW EXECUTE FUNCTION public.zzz_promote_parent();
  `);
  await expect(
    db.exec(
      `INSERT INTO auth.users (id, raw_user_meta_data) VALUES ('${promoted}', '{"role":"parent"}'::jsonb)`,
    ),
  ).rejects.toThrow(/unzulässige Rolle fachkraft/);
  expect(await rolesOf(promoted)).toEqual([]);
  await db.exec("DROP TRIGGER IF EXISTS zzz_promote_parent ON auth.users");
});
