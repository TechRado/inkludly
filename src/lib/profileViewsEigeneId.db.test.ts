import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";

// #120: Profil-Aufrufe nur mit eigener ID, Sitter sehen nur Zählwerte. Testdaten, keine echten Personen.
const ORIGINAL = "supabase/migrations/20260429162313_7cb12ee5-8a6d-443d-8da0-d65a8ff52a20.sql";
const INVOKER = "supabase/migrations/20260513150607_c193b89d-5a70-4a17-b005-8d4cbcdacf2e.sql";
const MIGRATION = "supabase/migrations/20261217000800_profile_views_eigene_id.sql";
const ROLLBACK = "supabase/rollbacks/20261217000800_rollback.sql";

const PARENT = "00000000-0000-4000-8000-000000000001";
const OTHER = "00000000-0000-4000-8000-000000000002";
const SITTER_USER = "00000000-0000-4000-8000-000000000003";
const ADMIN = "00000000-0000-4000-8000-000000000004";
const SITTER = "00000000-0000-4000-8000-000000000103";

async function run(db: PGlite, userId: string | null, sql: string) {
  await db.exec("BEGIN");
  try {
    await db.exec(`
      SELECT set_config('request.jwt.claim.sub', '${userId ?? ""}', true);
      SET LOCAL ROLE ${userId ? "authenticated" : "anon"};
    `);
    return await db.query<Record<string, unknown>>(sql);
  } finally {
    await db.exec("ROLLBACK");
  }
}

const insert = (viewer: string | null) => `INSERT INTO public.sitter_profile_views
  (sitter_profile_id, viewer_user_id, viewer_session_id)
  VALUES ('${SITTER}', ${viewer ? `'${viewer}'` : "NULL"}, ${viewer ? "NULL" : "'sess'"})`;

describe("sitter_profile_views nur eigene ID (#120)", () => {
  let db: PGlite;

  beforeAll(async () => {
    db = new PGlite();
    await db.exec(`
      CREATE ROLE anon NOINHERIT;
      CREATE ROLE authenticated NOINHERIT;
      CREATE ROLE service_role NOINHERIT;
      CREATE SCHEMA IF NOT EXISTS auth;
      GRANT USAGE ON SCHEMA auth TO anon, authenticated;
      GRANT USAGE ON SCHEMA public TO anon, authenticated;
      ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated;
      CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid
      LANGUAGE sql STABLE AS $$
        SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
      $$;
      CREATE TABLE public.profiles (id uuid PRIMARY KEY, user_id uuid NOT NULL);
      CREATE TABLE public.sitter_profiles (id uuid PRIMARY KEY, profile_id uuid NOT NULL);
      INSERT INTO public.profiles VALUES ('${SITTER}', '${SITTER_USER}');
      INSERT INTO public.sitter_profiles VALUES ('${SITTER}', '${SITTER}');
      CREATE OR REPLACE FUNCTION public.is_admin(_user_id uuid) RETURNS boolean
      LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
        SELECT _user_id = '${ADMIN}'::uuid
      $$;
      CREATE OR REPLACE FUNCTION public.get_own_sitter_profile_id(_user_id uuid) RETURNS uuid
      LANGUAGE sql STABLE SET search_path = public AS $$ SELECT NULL::uuid $$;
    `);
    await db.exec(readFileSync(resolve(ORIGINAL), "utf8"));
    await db.exec(readFileSync(resolve(INVOKER), "utf8"));
    await db.exec(`
      REVOKE EXECUTE ON FUNCTION public.get_profile_view_stats(uuid) FROM PUBLIC, anon;
      GRANT EXECUTE ON FUNCTION public.get_profile_view_stats(uuid) TO authenticated;
      INSERT INTO public.sitter_profile_views (sitter_profile_id, viewer_user_id)
      VALUES ('${SITTER}', '${PARENT}'), ('${SITTER}', '${OTHER}');
    `);
  });

  it("vorher: fremde viewer_user_id geht durch, Sitter liest, wer geschaut hat", async () => {
    await expect(run(db, PARENT, insert(OTHER))).resolves.toBeDefined();
    const rows = await run(db, SITTER_USER, "SELECT viewer_user_id FROM public.sitter_profile_views");
    expect(rows.rows.length).toBe(2);
  });

  it("Migration läuft zweimal ohne Fehler", async () => {
    await db.exec(readFileSync(resolve(MIGRATION), "utf8"));
    await db.exec(readFileSync(resolve(MIGRATION), "utf8"));
  });

  it("nachher: nur leere oder eigene viewer_user_id", async () => {
    await expect(run(db, PARENT, insert(PARENT))).resolves.toBeDefined();
    await expect(run(db, null, insert(null))).resolves.toBeDefined();
    await expect(run(db, PARENT, insert(OTHER))).rejects.toThrow(/row-level security/);
    await expect(run(db, null, insert(PARENT))).rejects.toThrow(/row-level security/);
  });

  it("nachher: Sitter sieht keine Rohdaten, aber seine Zählwerte", async () => {
    const rows = await run(db, SITTER_USER, "SELECT viewer_user_id FROM public.sitter_profile_views");
    expect(rows.rows.length).toBe(0);
    const stats = await run(db, SITTER_USER, `SELECT total FROM public.get_profile_view_stats('${SITTER}')`);
    expect(Number(stats.rows[0].total)).toBe(2);
  });

  it("nachher: Fremde bekommen keine Zählwerte, Admin schon", async () => {
    await expect(run(db, PARENT, `SELECT * FROM public.get_profile_view_stats('${SITTER}')`)).rejects.toThrow(
      /Not authorized/,
    );
    await expect(run(db, null, `SELECT * FROM public.get_profile_view_stats('${SITTER}')`)).rejects.toThrow();
    const stats = await run(db, ADMIN, `SELECT total FROM public.get_profile_view_stats('${SITTER}')`);
    expect(Number(stats.rows[0].total)).toBe(2);
    const rows = await run(db, ADMIN, "SELECT viewer_user_id FROM public.sitter_profile_views");
    expect(rows.rows.length).toBe(2);
  });

  it("Rollback stellt den alten Stand her", async () => {
    await db.exec(readFileSync(resolve(ROLLBACK), "utf8"));
    await expect(run(db, PARENT, insert(OTHER))).resolves.toBeDefined();
    const rows = await run(db, SITTER_USER, "SELECT viewer_user_id FROM public.sitter_profile_views");
    expect(rows.rows.length).toBe(2);
  });
});
