import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";

const OWNER = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";
const PROFILE_A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const PROFILE_B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const SITTER_A = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const SITTER_B = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";

const bootstrap = `
CREATE SCHEMA IF NOT EXISTS auth;
CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid
LANGUAGE sql STABLE AS $$
  SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;
CREATE OR REPLACE FUNCTION auth.role() RETURNS text
LANGUAGE sql STABLE AS $$
  SELECT coalesce(nullif(current_setting('request.jwt.claim.role', true), ''), '')
$$;

CREATE OR REPLACE FUNCTION public.is_admin(_user_id uuid) RETURNS boolean
LANGUAGE sql STABLE SET search_path = pg_catalog, public AS $$ SELECT false $$;

CREATE OR REPLACE FUNCTION public.is_trusted_db_actor() RETURNS boolean
LANGUAGE sql STABLE SET search_path = pg_catalog, public AS $$
  SELECT coalesce(current_setting('request.jwt.claim.role', true), '') = 'service_role'
$$;

CREATE OR REPLACE FUNCTION public.is_db_migration_actor() RETURNS boolean
LANGUAGE sql STABLE SET search_path = pg_catalog, public AS $$
  SELECT coalesce(current_setting('request.jwt.claim.role', true), '') = ''
     AND session_user IN ('postgres', 'supabase_admin', 'supabase_auth_admin')
$$;

DO $$ BEGIN
  CREATE TYPE public.care_need_type AS ENUM ('epilepsie', 'diabetes_typ1');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.document_status AS ENUM ('pending', 'validated', 'rejected', 'ai_checked');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE public.profiles (
  id uuid PRIMARY KEY,
  user_id uuid NOT NULL UNIQUE
);
CREATE TABLE public.sitter_profiles (
  id uuid PRIMARY KEY,
  profile_id uuid NOT NULL REFERENCES public.profiles(id)
);
CREATE TABLE public.sitter_care_competencies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sitter_profile_id uuid NOT NULL REFERENCES public.sitter_profiles(id),
  care_need_type public.care_need_type NOT NULL,
  is_ai_verified boolean NOT NULL DEFAULT false,
  UNIQUE (sitter_profile_id, care_need_type)
);
CREATE TABLE public.sitter_documents (
  id uuid PRIMARY KEY,
  sitter_profile_id uuid NOT NULL REFERENCES public.sitter_profiles(id),
  validation_status public.document_status NOT NULL
);
CREATE TABLE public.ai_skill_suggestions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sitter_profile_id uuid NOT NULL REFERENCES public.sitter_profiles(id),
  care_need_type public.care_need_type NOT NULL,
  source_document_id uuid,
  accepted boolean NOT NULL DEFAULT false
);

ALTER TABLE public.ai_skill_suggestions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sitter_care_competencies ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can insert suggestions"
  ON public.ai_skill_suggestions FOR INSERT WITH CHECK (true);
CREATE POLICY "Sitters can update own suggestions"
  ON public.ai_skill_suggestions FOR UPDATE USING (true);
CREATE POLICY "suggestions select"
  ON public.ai_skill_suggestions FOR SELECT USING (true);
CREATE POLICY "comp all"
  ON public.sitter_care_competencies FOR ALL USING (true) WITH CHECK (true);
`;

describe("accept_ai_skill_suggestion", () => {
  let db: PGlite;
  let foreignSuggestion = "";

  beforeAll(async () => {
    db = new PGlite();
    await db.exec("CREATE ROLE authenticated NOINHERIT;");
    await db.exec(bootstrap);
    await db.exec(readFileSync(
      resolve("supabase/migrations/20261216000500_accept_ai_skill_suggestion.sql"),
      "utf8",
    ));
    await db.exec(`
      GRANT USAGE ON SCHEMA public TO authenticated;
      GRANT SELECT, INSERT ON public.ai_skill_suggestions TO authenticated;
      GRANT SELECT, INSERT, UPDATE ON public.sitter_care_competencies TO authenticated;
      GRANT USAGE ON TYPE public.care_need_type TO authenticated;

      CREATE TRIGGER trg_protect_sitter_competency_ai_flag
        BEFORE INSERT OR UPDATE ON public.sitter_care_competencies
        FOR EACH ROW EXECUTE FUNCTION public.protect_sitter_competency_ai_flag();
      CREATE TRIGGER trg_block_function_competency_verification
        BEFORE INSERT OR UPDATE ON public.sitter_care_competencies
        FOR EACH ROW EXECUTE FUNCTION public.block_function_competency_verification();

      INSERT INTO public.profiles (id, user_id) VALUES
        ('${PROFILE_A}', '${OWNER}'),
        ('${PROFILE_B}', '${OTHER}');
      INSERT INTO public.sitter_profiles (id, profile_id) VALUES
        ('${SITTER_A}', '${PROFILE_A}'),
        ('${SITTER_B}', '${PROFILE_B}');
      INSERT INTO public.ai_skill_suggestions (sitter_profile_id, care_need_type)
      VALUES ('${SITTER_B}', 'epilepsie');
    `);
    const rows = await db.query<{ id: string }>(
      "SELECT id FROM public.ai_skill_suggestions WHERE sitter_profile_id = $1",
      [SITTER_B],
    );
    foreignSuggestion = rows.rows[0].id;
  });

  async function asSitter(userId: string, sql: string) {
    await db.exec("BEGIN");
    try {
      await db.exec(`
        SELECT set_config('request.jwt.claim.role', 'authenticated', true);
        SELECT set_config('request.jwt.claim.sub', '${userId}', true);
        SET LOCAL ROLE authenticated;
        ${sql}
      `);
      await db.exec("COMMIT");
    } catch (error) {
      await db.exec("ROLLBACK");
      throw error;
    }
  }

  it("does not let a sitter insert a suggestion", async () => {
    await expect(asSitter(OWNER, `
      INSERT INTO public.ai_skill_suggestions (sitter_profile_id, care_need_type)
      VALUES ('${SITTER_A}', 'epilepsie');
    `)).rejects.toThrow();
  });

  it("does not let a sitter accept someone else's suggestion", async () => {
    await expect(asSitter(OWNER, `
      SELECT public.accept_ai_skill_suggestion('${foreignSuggestion}'::uuid);
    `)).rejects.toThrow();

    const row = await db.query<{ accepted: boolean }>(
      "SELECT accepted FROM public.ai_skill_suggestions WHERE id = $1",
      [foreignSuggestion],
    );
    expect(row.rows[0].accepted).toBe(false);
  });

  it("does not let a sitter set is_ai_verified directly, even with the session flag", async () => {
    await asSitter(OWNER, `
      SELECT set_config('inkludly.accept_ai_skill', '1', true);
      INSERT INTO public.sitter_care_competencies (sitter_profile_id, care_need_type, is_ai_verified)
      VALUES ('${SITTER_A}', 'epilepsie', true);
    `);
    const row = await db.query<{ is_ai_verified: boolean }>(
      "SELECT is_ai_verified FROM public.sitter_care_competencies WHERE sitter_profile_id = $1",
      [SITTER_A],
    );
    expect(row.rows[0].is_ai_verified).toBe(false);

    await asSitter(OWNER, `
      SELECT set_config('inkludly.accept_ai_skill', '1', true);
      UPDATE public.sitter_care_competencies
      SET is_ai_verified = true
      WHERE sitter_profile_id = '${SITTER_A}';
    `);
    const updated = await db.query<{ is_ai_verified: boolean }>(
      "SELECT is_ai_verified FROM public.sitter_care_competencies WHERE sitter_profile_id = $1",
      [SITTER_A],
    );
    expect(updated.rows[0].is_ai_verified).toBe(false);
  });

  it("does not let a sitter rewrite care_need_type and then accept that skill", async () => {
    await db.exec(`
      INSERT INTO public.sitter_documents (id, sitter_profile_id, validation_status)
      VALUES ('11111111-aaaa-4aaa-8aaa-111111111111', '${SITTER_A}', 'ai_checked');
      INSERT INTO public.ai_skill_suggestions (id, sitter_profile_id, care_need_type, source_document_id)
      VALUES (
        'ffffffff-ffff-4fff-8fff-ffffffffffff',
        '${SITTER_A}',
        'epilepsie',
        '11111111-aaaa-4aaa-8aaa-111111111111'
      );
    `);

    await expect(asSitter(OWNER, `
      UPDATE public.ai_skill_suggestions
      SET care_need_type = 'diabetes_typ1', accepted = false
      WHERE id = 'ffffffff-ffff-4fff-8fff-ffffffffffff';
    `)).rejects.toThrow();

    const unchanged = await db.query<{ care_need_type: string }>(
      "SELECT care_need_type::text FROM public.ai_skill_suggestions WHERE id = 'ffffffff-ffff-4fff-8fff-ffffffffffff'",
    );
    expect(unchanged.rows[0].care_need_type).toBe("epilepsie");

    await asSitter(OWNER, `
      SELECT public.accept_ai_skill_suggestion('ffffffff-ffff-4fff-8fff-ffffffffffff'::uuid);
    `);
    const skills = await db.query<{ care_need_type: string; is_ai_verified: boolean }>(
      "SELECT care_need_type::text, is_ai_verified FROM public.sitter_care_competencies WHERE sitter_profile_id = $1",
      [SITTER_A],
    );
    expect(skills.rows.map((row) => row.care_need_type)).not.toContain("diabetes_typ1");
    expect(skills.rows.find((row) => row.care_need_type === "epilepsie")?.is_ai_verified).toBe(true);
  });

  it("rejects an open suggestion without a server-checked own document", async () => {
    await db.exec(`
      INSERT INTO public.ai_skill_suggestions (id, sitter_profile_id, care_need_type, source_document_id)
      VALUES ('12121212-1212-4121-8121-121212121212', '${SITTER_A}', 'diabetes_typ1', NULL);
      INSERT INTO public.sitter_documents (id, sitter_profile_id, validation_status) VALUES
        ('22222222-bbbb-4bbb-8bbb-222222222222', '${SITTER_A}', 'pending'),
        ('33333333-cccc-4ccc-8ccc-333333333333', '${SITTER_B}', 'validated');
      INSERT INTO public.ai_skill_suggestions (id, sitter_profile_id, care_need_type, source_document_id) VALUES
        ('34343434-3434-4343-8343-343434343434', '${SITTER_A}', 'diabetes_typ1', '22222222-bbbb-4bbb-8bbb-222222222222'),
        ('56565656-5656-4565-8565-565656565656', '${SITTER_A}', 'diabetes_typ1', '33333333-cccc-4ccc-8ccc-333333333333');
    `);

    await expect(asSitter(OWNER, `
      SELECT public.accept_ai_skill_suggestion('12121212-1212-4121-8121-121212121212'::uuid);
    `)).rejects.toThrow();
    await expect(asSitter(OWNER, `
      SELECT public.accept_ai_skill_suggestion('34343434-3434-4343-8343-343434343434'::uuid);
    `)).rejects.toThrow();
    await expect(asSitter(OWNER, `
      SELECT public.accept_ai_skill_suggestion('56565656-5656-4565-8565-565656565656'::uuid);
    `)).rejects.toThrow();
  });

  it("drops open suggestions that have no document", async () => {
    await db.exec(`
      INSERT INTO public.ai_skill_suggestions (id, sitter_profile_id, care_need_type, source_document_id, accepted)
      VALUES ('abababab-abab-4aba-8aba-abababababab', '${SITTER_B}', 'epilepsie', NULL, false);
      DELETE FROM public.ai_skill_suggestions
      WHERE id = 'abababab-abab-4aba-8aba-abababababab'
        AND accepted = false
        AND source_document_id IS NULL;
    `);
    const left = await db.query<{ id: string }>(
      "SELECT id FROM public.ai_skill_suggestions WHERE id = 'abababab-abab-4aba-8aba-abababababab'",
    );
    expect(left.rows).toHaveLength(0);
    const migration = readFileSync(
      resolve("supabase/migrations/20261216000500_accept_ai_skill_suggestion.sql"),
      "utf8",
    );
    expect(migration).toMatch(/DELETE FROM public\.ai_skill_suggestions[\s\S]*source_document_id IS NULL/);
  });

  it("accepts the sitter's own open suggestion and stores is_ai_verified", async () => {
    await db.exec(`
      INSERT INTO public.sitter_documents (id, sitter_profile_id, validation_status)
      VALUES ('44444444-dddd-4ddd-8ddd-444444444444', '${SITTER_A}', 'validated');
      INSERT INTO public.ai_skill_suggestions (id, sitter_profile_id, care_need_type, source_document_id)
      VALUES (
        'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',
        '${SITTER_A}',
        'epilepsie',
        '44444444-dddd-4ddd-8ddd-444444444444'
      );
    `);
    await asSitter(OWNER, `
      SELECT public.accept_ai_skill_suggestion('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee'::uuid);
    `);
    const suggestion = await db.query<{ accepted: boolean }>(
      "SELECT accepted FROM public.ai_skill_suggestions WHERE id = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee'",
    );
    const competency = await db.query<{ is_ai_verified: boolean }>(
      "SELECT is_ai_verified FROM public.sitter_care_competencies WHERE sitter_profile_id = $1",
      [SITTER_A],
    );
    expect(suggestion.rows[0].accepted).toBe(true);
    expect(competency.rows[0].is_ai_verified).toBe(true);
  });
});
