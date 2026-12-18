import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";

// #118: Private Profiltabellen nur für das eigene Profil. Testdaten, keine echten Personen.
const ORIGINAL = "supabase/migrations/20260513151427_a0a6ceaf-f06d-46d8-b22a-e363db11f418.sql";
const MIGRATION = "supabase/migrations/20261217000900_private_profile_nur_eigene.sql";
const ROLLBACK = "supabase/rollbacks/20261217000900_rollback.sql";

const ME = "00000000-0000-4000-8000-000000000001";
const VICTIM = "00000000-0000-4000-8000-000000000002";
const MY_PROFILE = "00000000-0000-4000-8000-000000000101";
const VICTIM_PROFILE = "00000000-0000-4000-8000-000000000102";
const MY_SITTER = "00000000-0000-4000-8000-000000000201";
const VICTIM_SITTER = "00000000-0000-4000-8000-000000000202";

async function as(db: PGlite, userId: string, sql: string) {
  await db.exec("BEGIN");
  try {
    await db.exec(`
      SELECT set_config('request.jwt.claim.sub', '${userId}', true);
      SET LOCAL ROLE authenticated;
    `);
    return await db.query<Record<string, unknown>>(sql);
  } finally {
    await db.exec("ROLLBACK");
  }
}

const insProfile = (profileId: string) =>
  `INSERT INTO public.profiles_private (profile_id, user_id, street) VALUES ('${profileId}', '${ME}', 'Teststr.')`;
const insSitter = (sitterId: string) =>
  `INSERT INTO public.sitter_profiles_private (sitter_profile_id, user_id, tax_id) VALUES ('${sitterId}', '${ME}', 'X')`;

describe("private Profiltabellen nur eigenes Profil (#118)", () => {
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
      LANGUAGE sql STABLE SET search_path = public AS $$ SELECT false $$;
      CREATE OR REPLACE FUNCTION public.update_updated_at_column() RETURNS trigger
      LANGUAGE plpgsql SET search_path = public AS $$ BEGIN NEW.updated_at = now(); RETURN NEW; END $$;
      CREATE TABLE public.profiles (
        id uuid PRIMARY KEY, user_id uuid NOT NULL, full_name text,
        iban text, signature_data text, rv_number text, insurance_number text, street text,
        house_number text, preferred_insurance_key text, child_name_for_billing text,
        care_start_date date, pension_application_generated_at timestamptz
      );
      CREATE TABLE public.sitter_profiles (id uuid PRIMARY KEY, profile_id uuid NOT NULL, tax_id text, address text);
      INSERT INTO public.profiles (id, user_id) VALUES ('${MY_PROFILE}', '${ME}'), ('${VICTIM_PROFILE}', '${VICTIM}');
      INSERT INTO public.sitter_profiles (id, profile_id) VALUES ('${MY_SITTER}', '${MY_PROFILE}'), ('${VICTIM_SITTER}', '${VICTIM_PROFILE}');
    `);
    await db.exec(readFileSync(resolve(ORIGINAL), "utf8"));
    // Wie live: profiles nur spaltenweise lesbar, RLS wie in 20260513150255.
    await db.exec(`
      DELETE FROM public.profiles_private;
      DELETE FROM public.sitter_profiles_private;
      ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
      CREATE POLICY "Owner can view own profile" ON public.profiles FOR SELECT TO authenticated
        USING (auth.uid() = user_id);
      CREATE POLICY "Authenticated users can view sitter profiles" ON public.profiles FOR SELECT TO authenticated
        USING (EXISTS (SELECT 1 FROM public.sitter_profiles sp WHERE sp.profile_id = profiles.id));
      REVOKE SELECT ON public.profiles FROM anon, authenticated;
      GRANT SELECT (id, user_id, full_name) ON public.profiles TO authenticated;
      INSERT INTO public.profiles_private (profile_id, user_id) VALUES ('${VICTIM_PROFILE}', '${VICTIM}');
    `);
  });

  it("vorher: fremde profile_id und sitter_profile_id lassen sich belegen", async () => {
    await expect(as(db, ME, insProfile(MY_PROFILE.replace("101", "999")))).resolves.toBeDefined();
    await expect(as(db, ME, insSitter(VICTIM_SITTER))).resolves.toBeDefined();
  });

  it("Migration läuft zweimal ohne Fehler", async () => {
    await db.exec(readFileSync(resolve(MIGRATION), "utf8"));
    await db.exec(readFileSync(resolve(MIGRATION), "utf8"));
  });

  it("nachher: eigenes Profil geht, fremdes oder erfundenes nicht", async () => {
    await expect(as(db, ME, insProfile(MY_PROFILE))).resolves.toBeDefined();
    await expect(as(db, ME, insProfile(VICTIM_PROFILE.replace("102", "998")))).rejects.toThrow(/row-level security/);
    await expect(as(db, ME, insSitter(MY_SITTER))).resolves.toBeDefined();
    await expect(as(db, ME, insSitter(VICTIM_SITTER))).rejects.toThrow(/row-level security/);
  });

  it("nachher: Upsert wie in der App funktioniert, Umhängen auf fremdes Profil nicht", async () => {
    await db.exec(`INSERT INTO public.profiles_private (profile_id, user_id) VALUES ('${MY_PROFILE}', '${ME}')`);
    const upsert = `INSERT INTO public.profiles_private (user_id, profile_id, street)
      VALUES ('${ME}', '${MY_PROFILE}', 'Neu') ON CONFLICT (user_id) DO UPDATE SET street = EXCLUDED.street`;
    await expect(as(db, ME, upsert)).resolves.toBeDefined();
    const move = `UPDATE public.profiles_private SET profile_id = '${MY_PROFILE.replace("101", "997")}' WHERE user_id = '${ME}'`;
    await expect(as(db, ME, move)).rejects.toThrow(/row-level security/);
    await db.exec(`DELETE FROM public.profiles_private WHERE user_id = '${ME}'`);
  });

  it("Rollback stellt den alten Stand her", async () => {
    await db.exec(readFileSync(resolve(ROLLBACK), "utf8"));
    await expect(as(db, ME, insSitter(VICTIM_SITTER))).resolves.toBeDefined();
  });
});
