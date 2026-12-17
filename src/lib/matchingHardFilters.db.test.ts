import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";

// Testdaten, keine echten Personen. Eltern-PLZ 40210 (Mittelpunkt
// Düsseldorf). Sitter-PLZ liegen genau nördlich, 1 Grad Breite = 111,195 km
// bei R = 6371 km wie in calculate_distance_km.
const PARENT_LAT = 51.2277;
const PARENT_LON = 6.7735;
const KM_PER_DEG = (6371 * Math.PI) / 180;
const north = (km: number) => (PARENT_LAT + km / KM_PER_DEG).toFixed(6);

const MIGRATION = "supabase/migrations/20261216001000_matching_hard_filters_50km.sql";

type Sitter = {
  key: string;
  plz: string | null;
  km?: number;
  radius: number;
  needs: string[];
};

const SITTERS: Sitter[] = [
  { key: "a30r40", plz: "90001", km: 30, radius: 40, needs: ["autismus_spektrum"] },
  { key: "b60r50", plz: "90002", km: 60, radius: 50, needs: ["autismus_spektrum"] },
  { key: "c30r20", plz: "90003", km: 30, radius: 20, needs: ["autismus_spektrum"] },
  { key: "d10nocomp", plz: "90004", km: 10, radius: 50, needs: ["epilepsie"] },
  { key: "e_noplz", plz: null, radius: 50, needs: ["autismus_spektrum"] },
  { key: "f_nogeo", plz: "99999", radius: 50, needs: ["autismus_spektrum"] },
  { key: "g55r80", plz: "90007", km: 55, radius: 80, needs: ["autismus_spektrum"] },
  { key: "h8both", plz: "90008", km: 8.4, radius: 10, needs: ["autismus_spektrum", "unterstuetzte_kommunikation"] },
];

const uuid = (i: number) => `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`;

describe("get_matching_sitters hard filters (#75)", () => {
  let db: PGlite;

  const ids = new Map<string, string>();

  async function search(needs: string[], plz = "40210") {
    const res = await db.query<{ sitter_profile_id: string; distance_km: string; matched_needs: string[] }>(
      `SELECT sitter_profile_id, distance_km, matched_needs
       FROM public.get_matching_sitters($1, $2::text[])`,
      [plz, needs],
    );
    const byId = new Map([...ids.entries()].map(([k, v]) => [v, k]));
    return res.rows.map((r) => ({ ...r, key: byId.get(r.sitter_profile_id) }));
  }

  beforeAll(async () => {
    const expandSrc = readFileSync(
      resolve("supabase/migrations/20260517084524_b1953ac5-7d31-4091-943e-f4fe2041fea6.sql"),
      "utf8",
    );
    const expStart = expandSrc.indexOf("CREATE OR REPLACE FUNCTION public.expand_sitter_competencies");
    const expEnd = expandSrc.indexOf("$function$;", expandSrc.indexOf("AS $function$", expStart)) + "$function$;".length;

    db = new PGlite();
    await db.exec(`
      CREATE TABLE public.profiles (
        id uuid PRIMARY KEY,
        user_id uuid,
        full_name text,
        avatar_url text,
        city text,
        bio text,
        postal_code text,
        is_blocked boolean NOT NULL DEFAULT false
      );
      CREATE TABLE public.sitter_profiles (
        id uuid PRIMARY KEY,
        profile_id uuid NOT NULL REFERENCES public.profiles(id),
        experience_years integer,
        hourly_rate numeric,
        max_radius_km integer NOT NULL DEFAULT 10,
        is_highlighted boolean,
        highlight_expires_at timestamptz,
        has_pets boolean,
        is_smoker boolean,
        languages text[],
        native_languages text[],
        setting_preference text[]
      );
      CREATE TABLE public.sitter_care_competencies (
        sitter_profile_id uuid NOT NULL,
        care_need_type text NOT NULL
      );
      CREATE TABLE public.plz_geodata (
        plz text PRIMARY KEY,
        lat numeric NOT NULL,
        lon numeric NOT NULL
      );
      CREATE FUNCTION public.sitter_fuehrungszeugnis_current(_id uuid) RETURNS boolean
      LANGUAGE sql STABLE AS $$ SELECT false $$;
      CREATE OR REPLACE FUNCTION public.calculate_distance_km(
        lat1 numeric, lon1 numeric, lat2 numeric, lon2 numeric
      ) RETURNS numeric LANGUAGE sql IMMUTABLE AS $$
        SELECT 6371 * 2 * asin(sqrt(
          power(sin(radians((lat2 - lat1) / 2)), 2) +
          cos(radians(lat1)) * cos(radians(lat2)) *
          power(sin(radians((lon2 - lon1) / 2)), 2)
        ))
      $$;
      INSERT INTO public.plz_geodata (plz, lat, lon) VALUES ('40210', ${PARENT_LAT}, ${PARENT_LON});
    `);
    await db.exec(expandSrc.slice(expStart, expEnd));

    let i = 1;
    for (const s of SITTERS) {
      const profileId = uuid(i);
      const sitterId = uuid(100 + i);
      ids.set(s.key, sitterId);
      if (s.plz && s.km !== undefined) {
        await db.query("INSERT INTO public.plz_geodata (plz, lat, lon) VALUES ($1, $2, $3)", [
          s.plz,
          north(s.km),
          PARENT_LON,
        ]);
      }
      await db.query(
        "INSERT INTO public.profiles (id, full_name, city, postal_code) VALUES ($1, $2, 'Testort', $3)",
        [profileId, `[TEST] ${s.key}`, s.plz],
      );
      await db.query(
        "INSERT INTO public.sitter_profiles (id, profile_id, experience_years, max_radius_km) VALUES ($1, $2, $3, $4)",
        [sitterId, profileId, i, s.radius],
      );
      for (const n of s.needs) {
        await db.query("INSERT INTO public.sitter_care_competencies VALUES ($1, $2)", [sitterId, n]);
      }
      i++;
    }

    const migration = readFileSync(resolve(MIGRATION), "utf8");
    await db.exec(migration);
    // Zweiter Lauf ändert nichts und bricht nicht ab.
    await db.exec(migration);
  });

  it("shows a sitter 30 km away with radius 40", async () => {
    const keys = (await search(["autismus_spektrum"])).map((r) => r.key);
    expect(keys).toContain("a30r40");
  });

  it("never shows a sitter 60 km away, even with radius 50", async () => {
    const keys = (await search(["autismus_spektrum"])).map((r) => r.key);
    expect(keys).not.toContain("b60r50");
    expect((await search([])).map((r) => r.key)).not.toContain("b60r50");
  });

  it("respects the sitter's own smaller radius", async () => {
    const keys = (await search(["autismus_spektrum"])).map((r) => r.key);
    expect(keys).not.toContain("c30r20");
  });

  it("hides a sitter who lacks a need of the child", async () => {
    const keys = (await search(["autismus_spektrum"])).map((r) => r.key);
    expect(keys).not.toContain("d10nocomp");
    const both = (await search(["autismus_spektrum", "unterstuetzte_kommunikation"])).map((r) => r.key);
    expect(both).toEqual(["h8both"]);
  });

  it("ignores the needs filter when the child has no needs", async () => {
    const keys = (await search([])).map((r) => r.key);
    expect(keys).toContain("d10nocomp");
    expect(keys).toContain("a30r40");
  });

  it("uses the competency hierarchy (Autismus-Spektrum covers Asperger)", async () => {
    const keys = (await search(["autismus_asperger"])).map((r) => r.key);
    expect(keys).toContain("a30r40");
  });

  it("hides sitters without PLZ or without geodata", async () => {
    const keys = (await search([])).map((r) => r.key);
    expect(keys).not.toContain("e_noplz");
    expect(keys).not.toContain("f_nogeo");
  });

  it("returns nothing when the parent PLZ has no geodata", async () => {
    expect(await search([], "00000")).toEqual([]);
    expect(await search([], "")).toEqual([]);
  });

  it("returns whole km and the matched needs", async () => {
    const rows = await search(["autismus_spektrum", "unterstuetzte_kommunikation"]);
    expect(Number(rows[0].distance_km)).toBe(8);
    expect(String(rows[0].distance_km)).not.toContain(".");
    expect([...rows[0].matched_needs].sort()).toEqual(["autismus_spektrum", "unterstuetzte_kommunikation"]);
  });

  it("lowered radius 80 to 50, so 55 km is out", async () => {
    const res = await db.query<{ max_radius_km: number }>(
      "SELECT max_radius_km FROM public.sitter_profiles WHERE id = $1",
      [ids.get("g55r80")],
    );
    expect(res.rows[0].max_radius_km).toBe(50);
    expect((await search([])).map((r) => r.key)).not.toContain("g55r80");
  });

  it("rejects max_radius_km = 51 and 0, accepts 50 and 1", async () => {
    const id = ids.get("a30r40");
    await expect(db.query("UPDATE public.sitter_profiles SET max_radius_km = 51 WHERE id = $1", [id])).rejects.toThrow(
      /sitter_profiles_max_radius_km_range/,
    );
    await expect(db.query("UPDATE public.sitter_profiles SET max_radius_km = 0 WHERE id = $1", [id])).rejects.toThrow(
      /sitter_profiles_max_radius_km_range/,
    );
    await db.query("UPDATE public.sitter_profiles SET max_radius_km = 50 WHERE id = $1", [id]);
    await db.query("UPDATE public.sitter_profiles SET max_radius_km = 1 WHERE id = $1", [id]);
    await db.query("UPDATE public.sitter_profiles SET max_radius_km = 40 WHERE id = $1", [id]);
  });

  it("reports every row as a full match with no percent ranking", async () => {
    const res = await db.query<{ radius_ok: boolean; skills_ok: boolean; is_full_match: boolean; match_score: number }>(
      "SELECT radius_ok, skills_ok, is_full_match, match_score FROM public.get_matching_sitters('40210', '{}'::text[])",
    );
    expect(res.rows.length).toBeGreaterThan(0);
    for (const r of res.rows) {
      expect(r).toEqual({ radius_ok: true, skills_ok: true, is_full_match: true, match_score: 100 });
    }
  });

  // Muss der letzte Test bleiben: setzt die Funktion auf 0600 zurück.
  it("rollback restores the old function and drops the check", async () => {
    await db.exec(readFileSync(resolve("supabase/rollbacks/20261216001000_rollback.sql"), "utf8"));
    await db.query("UPDATE public.sitter_profiles SET max_radius_km = 51 WHERE id = $1", [ids.get("a30r40")]);
    expect((await search(["autismus_spektrum"])).map((r) => r.key)).toContain("b60r50");
  });
});
