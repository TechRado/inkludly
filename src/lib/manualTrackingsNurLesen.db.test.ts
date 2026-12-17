import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";

// #114: manual_trackings nur noch lesen. Testdaten, keine echten Personen.
const ORIGINAL = "supabase/migrations/20260415082344_ba9f6d16-dde2-4e31-8577-ecbd15a3ed24.sql";
const MIGRATION = "supabase/migrations/20261217000200_manual_trackings_nur_lesen.sql";
const ROLLBACK = "supabase/rollbacks/20261217000200_rollback.sql";

const PARENT = "00000000-0000-4000-8000-000000000001";
const OTHER_PARENT = "00000000-0000-4000-8000-000000000002";
const SITTER_USER = "00000000-0000-4000-8000-000000000003";
const SITTER = "00000000-0000-4000-8000-000000000103";
const TRACKING = "00000000-0000-4000-8000-000000000201";

async function as(db: PGlite, userId: string, sql: string) {
  await db.exec("BEGIN");
  try {
    await db.exec(`
      SELECT set_config('request.jwt.claim.sub', '${userId}', true);
      SET LOCAL ROLE authenticated;
    `);
    const result = await db.query<Record<string, unknown>>(sql);
    await db.exec("COMMIT");
    return result;
  } catch (error) {
    await db.exec("ROLLBACK");
    throw error;
  }
}

const insertAsSitter = `INSERT INTO public.manual_trackings
  (parent_id, sitter_profile_id, date, start_time, end_time, created_by)
  VALUES ('${OTHER_PARENT}', '${SITTER}', '2026-12-01', '10:00', '12:00', '${SITTER_USER}')`;
const insertAsParent = `INSERT INTO public.manual_trackings
  (parent_id, sitter_profile_id, date, start_time, end_time, created_by)
  VALUES ('${PARENT}', '${SITTER}', '2026-12-01', '10:00', '12:00', '${PARENT}')`;
const confirmAsParent = `UPDATE public.manual_trackings
  SET sitter_confirmed_at = now(), status = 'confirmed' WHERE id = '${TRACKING}'`;
const confirmAsSitter = `UPDATE public.manual_trackings
  SET parent_confirmed_at = now() WHERE id = '${TRACKING}'`;

describe("manual_trackings nur lesen (#114)", () => {
  let db: PGlite;

  beforeAll(async () => {
    db = new PGlite();
    await db.exec(`
      CREATE ROLE anon NOINHERIT;
      CREATE ROLE authenticated NOINHERIT;
      CREATE SCHEMA IF NOT EXISTS auth;
      GRANT USAGE ON SCHEMA auth TO anon, authenticated;
      GRANT USAGE ON SCHEMA public TO anon, authenticated;
      ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated;
      CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid
      LANGUAGE sql STABLE AS $$
        SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
      $$;
      CREATE TABLE public.sitter_profiles (id uuid PRIMARY KEY, user_id uuid NOT NULL);
      INSERT INTO public.sitter_profiles VALUES ('${SITTER}', '${SITTER_USER}');
      CREATE OR REPLACE FUNCTION public.get_own_sitter_profile_id(_user_id uuid) RETURNS uuid
      LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
        SELECT id FROM public.sitter_profiles WHERE user_id = _user_id
      $$;
    `);
    await db.exec(readFileSync(resolve(ORIGINAL), "utf8"));
    await db.exec(`INSERT INTO public.manual_trackings
      (id, parent_id, sitter_profile_id, date, start_time, end_time, created_by)
      VALUES ('${TRACKING}', '${PARENT}', '${SITTER}', '2026-12-01', '10:00', '12:00', '${SITTER_USER}')`);
  });

  it("vorher: Sitter legt Eintrag bei fremden Eltern an, Eltern bestätigen für den Sitter", async () => {
    await db.exec("BEGIN");
    try {
      await db.exec(`SELECT set_config('request.jwt.claim.sub', '${SITTER_USER}', true); SET LOCAL ROLE authenticated;`);
      await db.exec(insertAsSitter);
    } finally {
      await db.exec("ROLLBACK");
    }
    await db.exec("BEGIN");
    try {
      await db.exec(`SELECT set_config('request.jwt.claim.sub', '${PARENT}', true); SET LOCAL ROLE authenticated;`);
      const res = await db.query(confirmAsParent);
      expect(res.affectedRows).toBe(1);
    } finally {
      await db.exec("ROLLBACK");
    }
  });

  it("nachher: kein Insert und kein Update mehr, Lesen bleibt", async () => {
    const migration = readFileSync(resolve(MIGRATION), "utf8");
    await db.exec(migration);
    // Zweiter Lauf ändert nichts und bricht nicht ab.
    await db.exec(migration);

    await expect(as(db, SITTER_USER, insertAsSitter)).rejects.toThrow(/permission denied/);
    await expect(as(db, PARENT, insertAsParent)).rejects.toThrow(/permission denied/);
    await expect(as(db, PARENT, confirmAsParent)).rejects.toThrow(/permission denied/);
    await expect(as(db, SITTER_USER, confirmAsSitter)).rejects.toThrow(/permission denied/);

    const parentRows = await as(db, PARENT, "SELECT id, sitter_confirmed_at FROM public.manual_trackings");
    expect(parentRows.rows).toEqual([{ id: TRACKING, sitter_confirmed_at: null }]);
    const sitterRows = await as(db, SITTER_USER, "SELECT id FROM public.manual_trackings");
    expect(sitterRows.rows).toHaveLength(1);
    const otherRows = await as(db, OTHER_PARENT, "SELECT id FROM public.manual_trackings");
    expect(otherRows.rows).toHaveLength(0);
  });

  it("Rollback stellt den alten Stand her", async () => {
    await db.exec(readFileSync(resolve(ROLLBACK), "utf8"));
    const res = await as(db, PARENT, confirmAsParent);
    expect(res.affectedRows).toBe(1);
  });
});
