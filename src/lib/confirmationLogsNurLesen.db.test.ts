import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";

// #117: confirmation_logs nur noch lesen. Testdaten, keine echten Personen.
const TABLE = "supabase/migrations/20260418075026_4d78f205-1359-4a79-af65-025b5954de3b.sql";
const PDF_PATH = "supabase/migrations/20260418154152_adb06592-a911-48b1-8ad7-3507d0d9e602.sql";
const MIGRATION = "supabase/migrations/20261217000400_confirmation_logs_nur_lesen.sql";
const ROLLBACK = "supabase/rollbacks/20261217000400_rollback.sql";

const USER = "00000000-0000-4000-8000-000000000001";
const OTHER = "00000000-0000-4000-8000-000000000002";
const LOG = "00000000-0000-4000-8000-000000000101";

async function as(db: PGlite, userId: string, sql: string) {
  await db.exec("BEGIN");
  try {
    await db.exec(`
      SELECT set_config('request.jwt.claim.sub', '${userId}', true);
      SET LOCAL ROLE authenticated;
    `);
    const result = await db.query<Record<string, unknown>>(sql);
    await db.exec("ROLLBACK");
    return result;
  } catch (error) {
    await db.exec("ROLLBACK");
    throw error;
  }
}

const fakeName = `UPDATE public.confirmation_logs SET full_name = 'Gefälscht', confirmed_at = '2020-01-01' WHERE id = '${LOG}'`;
const insert = `INSERT INTO public.confirmation_logs (user_id, full_name, document_type) VALUES ('${USER}', '[TEST]', 'x')`;

describe("confirmation_logs nur lesen (#117)", () => {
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
      CREATE OR REPLACE FUNCTION public.is_admin(_user_id uuid) RETURNS boolean
      LANGUAGE sql STABLE AS $$ SELECT false $$;
    `);
    await db.exec(readFileSync(resolve(TABLE), "utf8"));
    // Nur der Tabellenteil, der Storage-Teil braucht Supabase-Schemas.
    const pdf = readFileSync(resolve(PDF_PATH), "utf8");
    await db.exec(pdf.slice(0, pdf.indexOf("-- Storage policy")));
    await db.exec(
      `INSERT INTO public.confirmation_logs (id, user_id, full_name, document_type) VALUES ('${LOG}', '${USER}', '[TEST] Name', 'antrag')`,
    );
  });

  it("vorher: eigenes Protokoll lässt sich fälschen", async () => {
    const res = await as(db, USER, fakeName);
    expect(res.affectedRows).toBe(1);
  });

  it("nachher: kein Insert, kein Update, Lesen bleibt", async () => {
    const migration = readFileSync(resolve(MIGRATION), "utf8");
    await db.exec(migration);
    // Zweiter Lauf ändert nichts und bricht nicht ab.
    await db.exec(migration);

    await expect(as(db, USER, fakeName)).rejects.toThrow(/permission denied/);
    await expect(
      as(db, USER, `UPDATE public.confirmation_logs SET pdf_file_path = 'x' WHERE id = '${LOG}'`),
    ).rejects.toThrow(/permission denied/);
    await expect(as(db, USER, insert)).rejects.toThrow(/permission denied/);

    const own = await as(db, USER, "SELECT full_name FROM public.confirmation_logs");
    expect(own.rows).toEqual([{ full_name: "[TEST] Name" }]);
    const other = await as(db, OTHER, "SELECT id FROM public.confirmation_logs");
    expect(other.rows).toHaveLength(0);
  });

  it("Rollback stellt den alten Stand her", async () => {
    await db.exec(readFileSync(resolve(ROLLBACK), "utf8"));
    const res = await as(db, USER, fakeName);
    expect(res.affectedRows).toBe(1);
  });
});
