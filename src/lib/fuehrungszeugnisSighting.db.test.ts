import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";

const ADMIN = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const SITTER = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const OTHER = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
const DOC = "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee";
const FOREIGN_DOC = "ffffffff-ffff-4fff-8fff-ffffffffffff";

describe("sighting insert rules", () => {
  let db: PGlite;

  beforeAll(async () => {
    const migration = readFileSync(
      resolve("supabase/migrations/20261216000600_fuehrungszeugnis_sighting.sql"),
      "utf8",
    );
    const start = migration.indexOf("CREATE OR REPLACE FUNCTION public.enforce_fuehrungszeugnis_sighting");
    const end = migration.indexOf("CREATE OR REPLACE FUNCTION public.fuehrungszeugnis_unprocessed_retention_days");
    db = new PGlite();
    await db.exec(`
      CREATE SCHEMA IF NOT EXISTS auth;
      CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid
      LANGUAGE sql STABLE AS $$
        SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
      $$;
      CREATE OR REPLACE FUNCTION public.is_admin(_user_id uuid) RETURNS boolean
      LANGUAGE sql STABLE AS $$
        SELECT _user_id = '${ADMIN}'::uuid
      $$;
      CREATE ROLE authenticated NOINHERIT;
      CREATE TABLE public.audit_logs (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        timestamp timestamptz NOT NULL DEFAULT now(),
        user_id uuid NOT NULL,
        action text NOT NULL,
        target_type text NOT NULL,
        target_id uuid,
        metadata jsonb NOT NULL DEFAULT '{}'::jsonb
      );
      CREATE TABLE public.sitter_documents (
        id uuid PRIMARY KEY,
        sitter_profile_id uuid NOT NULL,
        document_type text,
        education_label text,
        file_path text
      );
      CREATE TABLE public.fuehrungszeugnis_sightings (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        sitter_profile_id uuid NOT NULL,
        document_id uuid,
        viewed_at date NOT NULL,
        valid_until date NOT NULL,
        recorded_by uuid,
        created_at timestamptz NOT NULL DEFAULT now()
      );
      ALTER TABLE public.fuehrungszeugnis_sightings ENABLE ROW LEVEL SECURITY;
      ALTER TABLE public.fuehrungszeugnis_sightings FORCE ROW LEVEL SECURITY;
      GRANT INSERT, SELECT ON public.fuehrungszeugnis_sightings TO authenticated;
      GRANT USAGE ON SCHEMA public TO authenticated;
      INSERT INTO public.sitter_documents (id, sitter_profile_id, document_type, file_path)
      VALUES
        ('${DOC}', '${SITTER}', 'fuehrungszeugnis', '${SITTER}/fz.pdf'),
        ('${FOREIGN_DOC}', '${OTHER}', 'fuehrungszeugnis', '${OTHER}/fz.pdf');
    `);
    await db.exec(migration.slice(start, end));
    await db.exec(`
      DROP POLICY IF EXISTS "Admins can insert fuehrungszeugnis sightings" ON public.fuehrungszeugnis_sightings;
      CREATE POLICY "Admins can insert fuehrungszeugnis sightings"
        ON public.fuehrungszeugnis_sightings
        FOR INSERT TO authenticated
        WITH CHECK (public.is_admin(auth.uid()) AND recorded_by = auth.uid());
    `);
  });

  async function asUser(userId: string, sql: string) {
    await db.exec("BEGIN");
    try {
      await db.exec(`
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

  it("rejects a sitter and any non-admin", async () => {
    await expect(asUser(SITTER, `
      INSERT INTO public.fuehrungszeugnis_sightings (sitter_profile_id, document_id, viewed_at, valid_until)
      VALUES ('${SITTER}', '${DOC}', CURRENT_DATE, CURRENT_DATE);
    `)).rejects.toThrow();
    const count = await db.query<{ n: number }>("SELECT count(*)::int AS n FROM public.fuehrungszeugnis_sightings");
    expect(count.rows[0].n).toBe(0);
  });

  it("rejects a document that belongs to another sitter", async () => {
    await expect(asUser(ADMIN, `
      INSERT INTO public.fuehrungszeugnis_sightings (sitter_profile_id, document_id, viewed_at, valid_until)
      VALUES ('${SITTER}', '${FOREIGN_DOC}', CURRENT_DATE, CURRENT_DATE);
    `)).rejects.toThrow();
  });
});
