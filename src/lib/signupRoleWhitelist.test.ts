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

async function setJwt(role: string, sub = "") {
  await db.exec(`SELECT set_config('request.jwt.claim.role', '${role}', false)`);
  await db.exec(`SELECT set_config('request.jwt.claim.sub', '${sub}', false)`);
}

async function clearJwt() {
  await setJwt("", "");
}

async function signup(userId: string, role: string) {
  await clearJwt();
  await db.exec(
    `INSERT INTO auth.users (id, raw_user_meta_data) VALUES ('${userId}', jsonb_build_object('role', '${role}', 'full_name', 'Test'))`,
  );
}

async function expectExecError(sql: string, pattern: RegExp) {
  await expect(db.exec(sql)).rejects.toThrow(pattern);
}

test("Eltern-Anmeldung bleibt eltern, ein späterer Trigger darf nicht auf fachkraft drehen", async () => {
  const parent = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1";
  await signup(parent, "parent");
  expect(await rolesOf(parent)).toEqual(["eltern"]);

  const sitter = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3";
  await signup(sitter, "sitter");
  expect(await rolesOf(sitter)).toEqual(["fachkraft"]);

  const fromAdminMeta = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa4";
  await signup(fromAdminMeta, "admin");
  expect(await rolesOf(fromAdminMeta)).toEqual(["eltern"]);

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
  try {
    await expectExecError(
      `INSERT INTO auth.users (id, raw_user_meta_data) VALUES ('${promoted}', '{"role":"parent"}'::jsonb)`,
      /unzulässige Rolle fachkraft/,
    );
    expect(await rolesOf(promoted)).toEqual([]);
  } finally {
    await db.exec("DROP TRIGGER IF EXISTS zzz_promote_parent ON auth.users");
    await clearJwt();
  }
});

test("Selbst-Admin, Selbst-fachkraft und fremder Nutzer werden abgelehnt", async () => {
  const self = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1";
  const other = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2";
  await signup(self, "parent");
  await signup(other, "parent");

  await setJwt("authenticated", self);
  await expectExecError(
    `INSERT INTO public.user_roles (user_id, role) VALUES ('${self}', 'admin')`,
    /Rollen können nur bei der Registrierung vergeben werden/,
  );
  await expectExecError(
    `INSERT INTO public.user_roles (user_id, role) VALUES ('${self}', 'fachkraft')`,
    /Rollen können nur bei der Registrierung vergeben werden/,
  );
  await expectExecError(
    `INSERT INTO public.user_roles (user_id, role) VALUES ('${other}', 'fachkraft')`,
    /Rollen können nur bei der Registrierung vergeben werden/,
  );
  expect(await rolesOf(self)).toEqual(["eltern"]);
  expect(await rolesOf(other)).toEqual(["eltern"]);
  await clearJwt();
});

test("anon darf weder schreiben noch leeren", async () => {
  const target = "cccccccc-cccc-4ccc-8ccc-ccccccccccc1";
  await signup(target, "parent");
  await setJwt("anon", "");
  await expectExecError(
    `INSERT INTO public.user_roles (user_id, role) VALUES ('${target}', 'admin')`,
    /Rollen können nur bei der Registrierung vergeben werden/,
  );

  await db.exec("SET ROLE anon");
  try {
    await expectExecError(
      `INSERT INTO public.user_roles (user_id, role) VALUES ('${target}', 'fachkraft')`,
      /permission denied/i,
    );
    await expectExecError("TRUNCATE public.user_roles", /permission denied/i);
  } finally {
    await db.exec("RESET ROLE");
    await clearJwt();
  }
  expect(await rolesOf(target)).toEqual(["eltern"]);
});

test("Admin über die App schreibt nicht, der Admin-Pfad schon", async () => {
  const admin = "dddddddd-dddd-4ddd-8ddd-ddddddddddd1";
  const target = "dddddddd-dddd-4ddd-8ddd-ddddddddddd2";
  await signup(admin, "parent");
  await signup(target, "parent");

  await setJwt("service_role", "");
  await db.exec(`INSERT INTO public.user_roles (user_id, role) VALUES ('${admin}', 'admin')`);
  expect(await rolesOf(admin)).toEqual(["admin", "eltern"]);

  await setJwt("authenticated", admin);
  await db.exec(`INSERT INTO public.user_roles (user_id, role) VALUES ('${target}', 'fachkraft')`);
  expect(await rolesOf(target)).toContain("fachkraft");

  await db.exec("SET ROLE authenticated");
  try {
    await expectExecError(
      `INSERT INTO public.user_roles (user_id, role) VALUES ('${target}', 'admin')`,
      /permission denied/i,
    );
    await expectExecError("TRUNCATE public.user_roles", /permission denied/i);
  } finally {
    await db.exec("RESET ROLE");
    await clearJwt();
  }
  expect(await rolesOf(target)).not.toContain("admin");
});

test("zzz_rw nach dem Guard darf die Rolle nicht auf admin drehen", async () => {
  const userId = "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee1";
  await db.exec(`
    CREATE OR REPLACE FUNCTION public.zzz_rw()
    RETURNS trigger LANGUAGE plpgsql AS $fn$
    BEGIN
      NEW.role := 'admin'::public.app_role;
      RETURN NEW;
    END;
    $fn$;
    DROP TRIGGER IF EXISTS zzz_rw ON public.user_roles;
    CREATE TRIGGER zzz_rw
      BEFORE INSERT OR UPDATE ON public.user_roles
      FOR EACH ROW EXECUTE FUNCTION public.zzz_rw();
  `);
  try {
    await clearJwt();
    await expectExecError(
      `INSERT INTO auth.users (id, raw_user_meta_data) VALUES ('${userId}', '{"role":"parent"}'::jsonb)`,
      /unzulässige Rolle admin/,
    );
    expect(await rolesOf(userId)).toEqual([]);
    const admins = await db.query<{ n: number }>(
      "SELECT count(*)::int AS n FROM public.user_roles WHERE role = 'admin' AND user_id = $1",
      [userId],
    );
    expect(admins.rows[0]?.n).toBe(0);
  } finally {
    await db.exec("DROP TRIGGER IF EXISTS zzz_rw ON public.user_roles");
    await clearJwt();
  }
});
