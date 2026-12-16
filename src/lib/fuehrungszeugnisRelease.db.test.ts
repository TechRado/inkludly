import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";

const SITTER = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";

describe("effective verification in the database", () => {
  let db: PGlite;

  beforeAll(async () => {
    const migration = readFileSync(
      resolve("supabase/migrations/20261216000600_fuehrungszeugnis_sighting.sql"),
      "utf8",
    );
    const start = migration.indexOf("CREATE OR REPLACE FUNCTION public.sitter_fuehrungszeugnis_current");
    const end = migration.indexOf("CREATE OR REPLACE VIEW public.sitter_verification_effective");
    db = new PGlite();
    await db.exec(`
      CREATE TABLE public.sitter_profiles (
        id uuid PRIMARY KEY,
        is_verified boolean NOT NULL
      );
      CREATE TABLE public.fuehrungszeugnis_sightings (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        sitter_profile_id uuid NOT NULL,
        viewed_at date NOT NULL,
        valid_until date NOT NULL
      );
      INSERT INTO public.sitter_profiles (id, is_verified) VALUES ('${SITTER}', true);
    `);
    await db.exec(migration.slice(start, end));
  });

  it("does not count a stored is_verified when valid_until was yesterday", async () => {
    await db.exec(`
      DELETE FROM public.fuehrungszeugnis_sightings;
      INSERT INTO public.fuehrungszeugnis_sightings (sitter_profile_id, viewed_at, valid_until)
      VALUES ('${SITTER}', CURRENT_DATE - 30, CURRENT_DATE - 1);
    `);
    const row = await db.query<{ is_verified: boolean; ranking_points: number; stored: boolean }>(`
      SELECT
        public.sitter_fuehrungszeugnis_current('${SITTER}'::uuid) AS is_verified,
        public.sitter_verification_ranking_points('${SITTER}'::uuid) AS ranking_points,
        sp.is_verified AS stored
      FROM public.sitter_profiles sp
      WHERE sp.id = '${SITTER}'::uuid
    `);
    expect(row.rows[0].stored).toBe(true);
    expect(row.rows[0].is_verified).toBe(false);
    expect(row.rows[0].ranking_points).toBe(0);
  });

  it("still counts the sitter on the last valid day", async () => {
    await db.exec(`
      UPDATE public.fuehrungszeugnis_sightings
      SET valid_until = CURRENT_DATE
      WHERE sitter_profile_id = '${SITTER}'::uuid;
    `);
    const row = await db.query<{ is_verified: boolean; ranking_points: number }>(`
      SELECT
        public.sitter_fuehrungszeugnis_current('${SITTER}'::uuid) AS is_verified,
        public.sitter_verification_ranking_points('${SITTER}'::uuid) AS ranking_points
    `);
    expect(row.rows[0].is_verified).toBe(true);
    expect(row.rows[0].ranking_points).toBe(50);
  });

  it("makes get_matching_sitters read the date, not the stored column", () => {
    const migration = readFileSync(
      resolve("supabase/migrations/20261216000600_fuehrungszeugnis_sighting.sql"),
      "utf8",
    );
    const fn = migration.slice(migration.indexOf("CREATE OR REPLACE FUNCTION public.get_matching_sitters"));
    expect(fn).toMatch(/sitter_fuehrungszeugnis_current\(sp\.id\)/);
    expect(fn).not.toMatch(/sp\.is_verified/);
    expect(migration).toMatch(/valid_until >= CURRENT_DATE/);
    expect(migration).not.toMatch(/valid_until > now\(\)/);
  });
});
