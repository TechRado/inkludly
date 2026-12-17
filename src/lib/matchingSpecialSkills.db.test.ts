import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";

// #76: Fähigkeiten des Kindes gegen "kann ich" / "mache ich nicht" der Sitter.
// Testdaten, keine echten Personen. Aufbau wie matchingHardFilters.db.test.ts.
const PARENT_LAT = 51.2277;
const PARENT_LON = 6.7735;
const KM_PER_DEG = (6371 * Math.PI) / 180;
const north = (km: number) => (PARENT_LAT + km / KM_PER_DEG).toFixed(6);

const PREVIOUS = "supabase/migrations/20261216001000_matching_hard_filters_50km.sql";
const MIGRATION = "supabase/migrations/20261216001100_matching_special_skills.sql";
const ROLLBACK = "supabase/rollbacks/20261216001100_rollback.sql";

const UK = "unterstuetzte_kommunikation_uk";
const LT = "lagerung_transfer";

type Sitter = {
  key: string;
  km: number;
  needs: string[];
  skills: Record<string, boolean>;
  // Zeilen vor der Migration, ohne can_do.
  legacySkills?: string[];
};

const SITTERS: Sitter[] = [
  { key: "uk_kann", km: 5, needs: ["autismus_spektrum"], skills: { [UK]: true } },
  { key: "uk_nicht", km: 6, needs: ["autismus_spektrum"], skills: { [UK]: false } },
  { key: "ohne_angabe", km: 7, needs: ["autismus_spektrum"], skills: {} },
  { key: "lt_nicht", km: 8, needs: ["autismus_spektrum"], skills: { [UK]: true, [LT]: false } },
  { key: "beides", km: 9, needs: ["autismus_spektrum"], skills: { [UK]: true, [LT]: true } },
  { key: "uk_weit", km: 60, needs: ["autismus_spektrum"], skills: { [UK]: true } },
  { key: "uk_ohne_bedarf", km: 4, needs: ["epilepsie"], skills: { [UK]: true } },
  { key: "uk_alt", km: 3, needs: ["autismus_spektrum"], skills: {}, legacySkills: [UK] },
];

const uuid = (i: number) => `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`;

describe("get_matching_sitters special skills (#76)", () => {
  let db: PGlite;
  const ids = new Map<string, string>();

  const keysOf = (rows: { sitter_profile_id: string }[]) => {
    const byId = new Map([...ids.entries()].map(([k, v]) => [v, k]));
    return rows.map((r) => byId.get(r.sitter_profile_id)).sort();
  };

  async function search(needs: string[], skills: string[]) {
    const res = await db.query<{ sitter_profile_id: string }>(
      `SELECT sitter_profile_id
       FROM public.get_matching_sitters(_parent_plz => $1, _care_needs => $2::text[], _required_skills => $3::text[])`,
      ["40210", needs, skills],
    );
    return keysOf(res.rows);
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
      -- Wie 20260413123041, ohne RLS.
      CREATE TABLE public.sitter_special_skills (
        id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
        sitter_profile_id uuid NOT NULL REFERENCES public.sitter_profiles(id) ON DELETE CASCADE,
        skill_key text NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now(),
        UNIQUE (sitter_profile_id, skill_key)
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
      const plz = String(90000 + i);
      ids.set(s.key, sitterId);
      await db.query("INSERT INTO public.plz_geodata (plz, lat, lon) VALUES ($1, $2, $3)", [plz, north(s.km), PARENT_LON]);
      await db.query(
        "INSERT INTO public.profiles (id, full_name, city, postal_code) VALUES ($1, $2, 'Testort', $3)",
        [profileId, `[TEST] ${s.key}`, plz],
      );
      await db.query(
        "INSERT INTO public.sitter_profiles (id, profile_id, experience_years, max_radius_km) VALUES ($1, $2, $3, 50)",
        [sitterId, profileId, i],
      );
      for (const n of s.needs) {
        await db.query("INSERT INTO public.sitter_care_competencies VALUES ($1, $2)", [sitterId, n]);
      }
      for (const k of s.legacySkills ?? []) {
        await db.query("INSERT INTO public.sitter_special_skills (sitter_profile_id, skill_key) VALUES ($1, $2)", [
          sitterId,
          k,
        ]);
      }
      i++;
    }

    await db.exec(readFileSync(resolve(PREVIOUS), "utf8"));
    const migration = readFileSync(resolve(MIGRATION), "utf8");
    await db.exec(migration);
    // Zweiter Lauf ändert nichts und bricht nicht ab.
    await db.exec(migration);

    for (const s of SITTERS) {
      for (const [k, canDo] of Object.entries(s.skills)) {
        await db.query(
          "INSERT INTO public.sitter_special_skills (sitter_profile_id, skill_key, can_do) VALUES ($1, $2, $3)",
          [ids.get(s.key), k, canDo],
        );
      }
    }
  });

  it("child with Unterstützte Kommunikation finds only sitters who can do it", async () => {
    expect(await search(["autismus_spektrum"], [UK])).toEqual(["beides", "lt_nicht", "uk_alt", "uk_kann"]);
  });

  it("hides a sitter with 'mache ich nicht: Lagerung und Transfer' for a child who needs it", async () => {
    const keys = await search(["autismus_spektrum"], [LT]);
    expect(keys).not.toContain("lt_nicht");
    expect(keys).toEqual(["beides"]);
  });

  it("needs every skill of the child", async () => {
    expect(await search(["autismus_spektrum"], [UK, LT])).toEqual(["beides"]);
  });

  it("ignores the skills filter when the child needs no skills", async () => {
    const keys = await search(["autismus_spektrum"], []);
    expect(keys).toContain("uk_nicht");
    expect(keys).toContain("ohne_angabe");
    expect(keys).toContain("lt_nicht");
  });

  it("keeps the filters from 20261216001000 (needs, 50 km)", async () => {
    const keys = await search(["autismus_spektrum"], [UK]);
    expect(keys).not.toContain("uk_weit");
    expect(keys).not.toContain("uk_ohne_bedarf");
    expect(await search([], [UK])).toContain("uk_ohne_bedarf");
  });

  it("treats rows from before the migration as 'kann ich'", async () => {
    const res = await db.query<{ can_do: boolean }>(
      "SELECT can_do FROM public.sitter_special_skills WHERE sitter_profile_id = $1",
      [ids.get("uk_alt")],
    );
    expect(res.rows).toEqual([{ can_do: true }]);
  });

  it("matches nobody for an unknown skill", async () => {
    expect(await search([], ["gibt_es_nicht"])).toEqual([]);
  });

  it("ignores blanks and duplicates in the skills list", async () => {
    expect(await search(["autismus_spektrum"], [UK, ` ${UK} `, "", UK])).toEqual(await search(["autismus_spektrum"], [UK]));
  });

  it("still answers the old call with six parameters", async () => {
    const res = await db.query<{ sitter_profile_id: string }>(
      `SELECT sitter_profile_id
       FROM public.get_matching_sitters('40210', $1::text[], '', '{}'::text[], false, false)`,
      [["autismus_spektrum"]],
    );
    expect(keysOf(res.rows)).toContain("uk_nicht");
  });

  it("leaves exactly one get_matching_sitters", async () => {
    const res = await db.query<{ n: number }>(
      "SELECT count(*)::int AS n FROM pg_proc WHERE proname = 'get_matching_sitters'",
    );
    expect(res.rows[0].n).toBe(1);
  });

  it("orders like before: experience first", async () => {
    const res = await db.query<{ sitter_profile_id: string }>(
      `SELECT sitter_profile_id
       FROM public.get_matching_sitters(_parent_plz => '40210', _required_skills => $1::text[])`,
      [[UK]],
    );
    const byId = new Map([...ids.entries()].map(([k, v]) => [v, k]));
    expect(res.rows.map((r) => byId.get(r.sitter_profile_id))).toEqual([
      "uk_alt",
      "uk_ohne_bedarf",
      "beides",
      "lt_nicht",
      "uk_kann",
    ]);
  });

  // Muss der letzte Test bleiben: setzt die Funktion auf 001000 zurück.
  it("rollback restores 20261216001000 and keeps can_do", async () => {
    await db.exec(readFileSync(resolve(ROLLBACK), "utf8"));
    const procs = await db.query<{ n: number; args: string }>(
      "SELECT count(*)::int AS n, max(pg_get_function_identity_arguments(oid)) AS args FROM pg_proc WHERE proname = 'get_matching_sitters'",
    );
    expect(procs.rows[0].n).toBe(1);
    expect(procs.rows[0].args).not.toContain("_required_skills");
    const res = await db.query<{ sitter_profile_id: string }>(
      "SELECT sitter_profile_id FROM public.get_matching_sitters('40210', $1::text[])",
      [["autismus_spektrum"]],
    );
    expect(keysOf(res.rows)).toContain("uk_nicht");
    const col = await db.query("SELECT can_do FROM public.sitter_special_skills LIMIT 1");
    expect(col.rows.length).toBe(1);
  });
});
