import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";

// #119: eine Rolle pro Konto (Entscheidung Alex 17.12.2026).
// Testdaten, keine echten Personen.
const MIGRATION = "supabase/migrations/20261217000500_rollen_in_rls.sql";
const ROLLBACK = "supabase/rollbacks/20261217000500_rollback.sql";

const u = (i: number) => `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`;
const ELTERN = u(1);
const FACHKRAFT = u(2);
const OHNE_ROLLE = u(3);
const SITTER_PROFILE = u(302);

async function as(db: PGlite, userId: string, sql: string) {
  await db.exec("BEGIN");
  try {
    await db.exec(`
      SELECT set_config('request.jwt.claim.sub', '${userId}', true);
      SET LOCAL ROLE authenticated;
    `);
    const result = await db.query(sql);
    await db.exec("ROLLBACK");
    return result;
  } catch (error) {
    await db.exec("ROLLBACK");
    throw error;
  }
}

const profileOf = (user: string) => `(SELECT id FROM public.profiles WHERE user_id = '${user}')`;
const newSitterProfile = (user: string) =>
  `INSERT INTO public.sitter_profiles (id, profile_id) VALUES (gen_random_uuid(), ${profileOf(user)})`;
const newChild = (user: string) => `INSERT INTO public.children (parent_id) VALUES ('${user}')`;
const newBooking = (user: string) =>
  `INSERT INTO public.bookings (parent_id, sitter_profile_id) VALUES ('${user}', '${SITTER_PROFILE}')`;

describe("Rollen eltern und fachkraft in RLS (#119)", () => {
  let db: PGlite;

  beforeAll(async () => {
    const base = readFileSync(
      resolve("supabase/migrations/20260403161252_c5a7d6b5-fe12-480a-a121-36a991d8e643.sql"),
      "utf8",
    );
    const start = base.indexOf("CREATE OR REPLACE FUNCTION public.has_role");
    const end = base.indexOf("$$;", start) + 3;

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
      CREATE TYPE public.app_role AS ENUM ('eltern', 'fachkraft', 'admin');
      CREATE TABLE public.user_roles (user_id uuid NOT NULL, role public.app_role NOT NULL);
    `);
    await db.exec(base.slice(start, end));
    await db.exec(`
      CREATE TABLE public.profiles (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL);
      ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
      CREATE POLICY "own" ON public.profiles FOR SELECT USING (user_id = auth.uid());
      CREATE TABLE public.sitter_profiles (id uuid PRIMARY KEY, profile_id uuid NOT NULL REFERENCES public.profiles(id));
      ALTER TABLE public.sitter_profiles ENABLE ROW LEVEL SECURITY;
      CREATE POLICY "Sitters can insert own profile" ON public.sitter_profiles FOR INSERT
        WITH CHECK (profile_id IN (SELECT id FROM public.profiles WHERE user_id = auth.uid()));
      CREATE TABLE public.children (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), parent_id uuid NOT NULL);
      ALTER TABLE public.children ENABLE ROW LEVEL SECURITY;
      CREATE POLICY "Parents can insert children" ON public.children FOR INSERT WITH CHECK (auth.uid() = parent_id);
      CREATE TABLE public.bookings (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), parent_id uuid NOT NULL, sitter_profile_id uuid NOT NULL);
      ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;
      CREATE POLICY "Parents can create bookings" ON public.bookings FOR INSERT WITH CHECK (auth.uid() = parent_id);

      INSERT INTO public.profiles (user_id) VALUES ('${ELTERN}'), ('${FACHKRAFT}'), ('${OHNE_ROLLE}');
      INSERT INTO public.user_roles VALUES ('${ELTERN}', 'eltern'), ('${FACHKRAFT}', 'fachkraft');
    `);
  });

  it("vorher: Eltern-Konto legt ein Sitterprofil an, Fachkraft-Konto ein Kind", async () => {
    await expect(as(db, ELTERN, newSitterProfile(ELTERN))).resolves.toBeDefined();
    await expect(as(db, FACHKRAFT, newChild(FACHKRAFT))).resolves.toBeDefined();
  });

  describe("nach der Migration", () => {
    beforeAll(async () => {
      const migration = readFileSync(resolve(MIGRATION), "utf8");
      await db.exec(migration);
      // Zweiter Lauf ändert nichts und bricht nicht ab.
      await db.exec(migration);
    });

    it("Fachkraft legt Sitterprofil an, Eltern und Konten ohne Rolle nicht", async () => {
      await expect(as(db, FACHKRAFT, newSitterProfile(FACHKRAFT))).resolves.toBeDefined();
      await expect(as(db, ELTERN, newSitterProfile(ELTERN))).rejects.toThrow(/row-level security/);
      await expect(as(db, OHNE_ROLLE, newSitterProfile(OHNE_ROLLE))).rejects.toThrow(/row-level security/);
    });

    it("Eltern legen Kinder an, Fachkraft nicht", async () => {
      await expect(as(db, ELTERN, newChild(ELTERN))).resolves.toBeDefined();
      await expect(as(db, FACHKRAFT, newChild(FACHKRAFT))).rejects.toThrow(/row-level security/);
      await expect(as(db, OHNE_ROLLE, newChild(OHNE_ROLLE))).rejects.toThrow(/row-level security/);
    });

    it("Eltern buchen, Fachkraft nicht", async () => {
      await expect(as(db, ELTERN, newBooking(ELTERN))).resolves.toBeDefined();
      await expect(as(db, FACHKRAFT, newBooking(FACHKRAFT))).rejects.toThrow(/row-level security/);
    });

    it("Eltern legen kein Kind für andere an", async () => {
      await expect(as(db, ELTERN, newChild(FACHKRAFT))).rejects.toThrow(/row-level security/);
    });
  });

  it("Rollback stellt die alten Policies her", async () => {
    await db.exec(readFileSync(resolve(ROLLBACK), "utf8"));
    await expect(as(db, FACHKRAFT, newChild(FACHKRAFT))).resolves.toBeDefined();
  });
});
