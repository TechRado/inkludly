import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";

// #122: Bewertungen öffentlich nur ohne parent_id und booking_id.
// Testdaten, keine echten Personen.
const MIGRATION = "supabase/migrations/20261217000700_reviews_oeffentlich_ohne_ids.sql";
const ROLLBACK = "supabase/rollbacks/20261217000700_rollback.sql";

const u = (i: number) => `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`;
const PARENT = u(1);
const OTHER = u(2);
const SITTER_USER = u(3);
const SITTER = u(103);

async function as(db: PGlite, role: "anon" | "authenticated", userId: string | null, sql: string) {
  await db.exec("BEGIN");
  try {
    await db.exec(`
      SELECT set_config('request.jwt.claim.sub', '${userId ?? ""}', true);
      SET LOCAL ROLE ${role};
    `);
    const res = await db.query<Record<string, unknown>>(sql);
    await db.exec("ROLLBACK");
    return res.rows;
  } catch (error) {
    await db.exec("ROLLBACK");
    throw error;
  }
}

describe("reviews öffentlich ohne IDs (#122)", () => {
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
      CREATE OR REPLACE FUNCTION public.is_admin(_user_id uuid) RETURNS boolean
      LANGUAGE sql STABLE AS $$ SELECT false $$;
      CREATE OR REPLACE FUNCTION public.update_updated_at_column() RETURNS trigger
      LANGUAGE plpgsql AS $$ BEGIN NEW.updated_at = now(); RETURN NEW; END $$;
      CREATE TABLE public.sitter_profiles (id uuid PRIMARY KEY, user_id uuid NOT NULL);
      CREATE TABLE public.bookings (id uuid PRIMARY KEY, parent_id uuid NOT NULL, status text);
      INSERT INTO public.sitter_profiles VALUES ('${SITTER}', '${SITTER_USER}');
      INSERT INTO public.bookings VALUES ('${u(501)}', '${PARENT}', 'completed');
      CREATE OR REPLACE FUNCTION public.get_own_sitter_profile_id(_user_id uuid) RETURNS uuid
      LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
        SELECT id FROM public.sitter_profiles WHERE user_id = _user_id
      $$;
    `);
    await db.exec(
      readFileSync(resolve("supabase/migrations/20260404142809_c59c3b1a-16e0-4d95-978e-4420015eb37a.sql"), "utf8"),
    );
    await db.exec(`INSERT INTO public.reviews (booking_id, parent_id, sitter_profile_id, rating, comment)
      VALUES ('${u(501)}', '${PARENT}', '${SITTER}', 5, '[TEST] Sehr gut')`);
  });

  it("vorher: anon sieht parent_id und booking_id", async () => {
    const rows = await as(db, "anon", null, "SELECT parent_id, booking_id FROM public.reviews");
    expect(rows).toEqual([{ parent_id: PARENT, booking_id: u(501) }]);
  });

  describe("nach der Migration", () => {
    beforeAll(async () => {
      const migration = readFileSync(resolve(MIGRATION), "utf8");
      await db.exec(migration);
      // Zweiter Lauf ändert nichts und bricht nicht ab.
      await db.exec(migration);
    });

    it("anon liest die Tabelle nicht mehr", async () => {
      await expect(as(db, "anon", null, "SELECT * FROM public.reviews")).rejects.toThrow(/permission denied/);
    });

    it("anon bekommt über die Funktion nur Bewertung, Text und Datum", async () => {
      const rows = await as(db, "anon", null, `SELECT * FROM public.get_sitter_reviews('${SITTER}')`);
      expect(rows).toHaveLength(1);
      expect(Object.keys(rows[0]).sort()).toEqual(["comment", "created_at", "rating"]);
      expect(rows[0].rating).toBe(5);
    });

    it("Eltern und bewerteter Sitter lesen die Zeile, andere Konten nicht", async () => {
      expect(await as(db, "authenticated", PARENT, "SELECT id FROM public.reviews")).toHaveLength(1);
      expect(await as(db, "authenticated", SITTER_USER, "SELECT id FROM public.reviews")).toHaveLength(1);
      expect(await as(db, "authenticated", OTHER, "SELECT id FROM public.reviews")).toHaveLength(0);
    });

    it("Eltern können ihre Bewertung weiter ändern", async () => {
      await db.exec("BEGIN");
      await db.exec(`SELECT set_config('request.jwt.claim.sub', '${PARENT}', true); SET LOCAL ROLE authenticated;`);
      const upd = await db.query(`UPDATE public.reviews SET rating = 4 WHERE booking_id = '${u(501)}'`);
      await db.exec("ROLLBACK");
      expect(upd.affectedRows).toBe(1);
    });
  });

  it("Rollback stellt den alten Stand her", async () => {
    await db.exec(readFileSync(resolve(ROLLBACK), "utf8"));
    const rows = await as(db, "anon", null, "SELECT parent_id FROM public.reviews");
    expect(rows).toHaveLength(1);
  });
});
