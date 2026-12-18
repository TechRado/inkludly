import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";

// #78: Ranking im Server, nachgewiesene Praxis mit dem Bedarf des Kindes zählt am meisten.
// Testdaten, keine echten Personen. Aufbau wie matchingSpecialSkills.db.test.ts.
const PARENT_LAT = 51.2277;
const PARENT_LON = 6.7735;
const KM_PER_DEG = (6371 * Math.PI) / 180;
const north = (km: number) => (PARENT_LAT + km / KM_PER_DEG).toFixed(6);

const PREVIOUS = "supabase/migrations/20261216001100_matching_special_skills.sql";
const NACHWEISE = "supabase/migrations/20261216001200_nachweis_sightings.sql";
const MIGRATION = "supabase/migrations/20261217001200_ranking_praxis.sql";
const ROLLBACK = "supabase/rollbacks/20261217001200_rollback.sql";

type Praxis = { needs: string[]; jahre: number };
type Sitter = {
  key: string;
  km: number;
  selbstJahre?: number;
  praxis?: Praxis[];
  abschluss?: string;
  ausweis?: boolean;
  fz?: boolean;
  aktiv?: boolean;
};

const SITTERS: Sitter[] = [
  // Beispiel von Alex: I-Helferin mit 7 Jahren Autismus-Praxis vor frisch fertiger Sonderpädagogin.
  { key: "i_helferin", km: 20, praxis: [{ needs: ["autismus_spektrum"], jahre: 7 }], ausweis: true, fz: true },
  { key: "sonderpaedagogin", km: 2, abschluss: "sonderpaedagogik", ausweis: true, fz: true },
  // Selbstangabe 10 Jahre ohne Nachweis gegen 2 eingesehene Jahre mit dem Bedarf.
  { key: "selbst_10", km: 3, selbstJahre: 10 },
  { key: "praxis_2", km: 15, praxis: [{ needs: ["autismus_spektrum"], jahre: 2 }] },
  // Praxis mit anderem Bedarf zählt weniger.
  { key: "andere_praxis", km: 4, praxis: [{ needs: ["epilepsie"], jahre: 3 }] },
  { key: "leer", km: 1 },
  { key: "leer_aktiv", km: 5, aktiv: true },
];

const uuid = (i: number) => `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`;
const monat = (jahreZurueck: number) => {
  const d = new Date();
  return `${d.getUTCFullYear() - jahreZurueck}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-01`;
};

describe("Ranking mit nachgewiesener Praxis (#78)", () => {
  let db: PGlite;
  const ids = new Map<string, string>();
  const keyOf = (id: string) => [...ids.entries()].find(([, v]) => v === id)?.[0];

  async function order(needs: string[]) {
    const res = await db.query<{ sitter_profile_id: string }>(
      "SELECT sitter_profile_id FROM public.get_matching_sitters(_parent_plz => '40210', _care_needs => $1::text[])",
      [needs],
    );
    return res.rows.map((r) => keyOf(r.sitter_profile_id));
  }

  async function points(key: string, needs: string[]) {
    const res = await db.query<{ p: number }>("SELECT public.sitter_ranking_points($1, $2::text[]) AS p", [
      ids.get(key),
      needs,
    ]);
    return res.rows[0].p;
  }

  beforeAll(async () => {
    const expandSrc = readFileSync(
      resolve("supabase/migrations/20260517084524_b1953ac5-7d31-4091-943e-f4fe2041fea6.sql"),
      "utf8",
    );
    const expStart = expandSrc.indexOf("CREATE OR REPLACE FUNCTION public.expand_sitter_competencies");
    const expEnd = expandSrc.indexOf("$function$;", expandSrc.indexOf("AS $function$", expStart)) + "$function$;".length;
    const nachweisSrc = readFileSync(resolve(NACHWEISE), "utf8");
    const viewStart = nachweisSrc.indexOf("DROP VIEW IF EXISTS public.sitter_nachweise_public;");
    const viewEnd = nachweisSrc.indexOf("REVOKE ALL ON TABLE public.sitter_nachweise_public FROM PUBLIC;");

    db = new PGlite();
    await db.exec(`
      CREATE ROLE anon NOINHERIT;
      CREATE ROLE authenticated NOINHERIT;
      CREATE SCHEMA auth;
      CREATE TABLE auth.users (id uuid PRIMARY KEY, last_sign_in_at timestamptz);
      CREATE TYPE public.care_need_type AS ENUM ('autismus_spektrum', 'epilepsie', 'adhs');
      CREATE TABLE public.profiles (
        id uuid PRIMARY KEY, user_id uuid, full_name text, avatar_url text, city text, bio text,
        postal_code text, is_blocked boolean NOT NULL DEFAULT false
      );
      CREATE TABLE public.sitter_profiles (
        id uuid PRIMARY KEY, profile_id uuid NOT NULL REFERENCES public.profiles(id),
        experience_years integer, hourly_rate numeric, max_radius_km integer NOT NULL DEFAULT 10,
        is_highlighted boolean, highlight_expires_at timestamptz, has_pets boolean, is_smoker boolean,
        languages text[], native_languages text[], setting_preference text[]
      );
      CREATE TABLE public.sitter_care_competencies (sitter_profile_id uuid NOT NULL, care_need_type text NOT NULL);
      CREATE TABLE public.sitter_special_skills (
        id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY, sitter_profile_id uuid NOT NULL,
        skill_key text NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE TABLE public.plz_geodata (plz text PRIMARY KEY, lat numeric NOT NULL, lon numeric NOT NULL);
      CREATE TABLE public.fz_current (sitter_profile_id uuid PRIMARY KEY);
      CREATE FUNCTION public.sitter_fuehrungszeugnis_current(_id uuid) RETURNS boolean
      LANGUAGE sql STABLE AS $$ SELECT EXISTS (SELECT 1 FROM public.fz_current WHERE sitter_profile_id = _id) $$;
      CREATE TABLE public.sitter_nachweis_sightings (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(), sitter_profile_id uuid NOT NULL,
        kind text NOT NULL, outcome text NOT NULL, viewed_at date NOT NULL DEFAULT CURRENT_DATE,
        name_matches boolean, care_needs public.care_need_type[], started_on date, ended_on date,
        abschluss text, abschluss_status text
      );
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
    await db.exec(nachweisSrc.slice(viewStart, viewEnd));

    let i = 1;
    for (const s of SITTERS) {
      const profileId = uuid(i);
      const sitterId = uuid(100 + i);
      const userId = uuid(200 + i);
      const plz = String(90000 + i);
      ids.set(s.key, sitterId);
      await db.query("INSERT INTO public.plz_geodata VALUES ($1, $2, $3)", [plz, north(s.km), PARENT_LON]);
      await db.query("INSERT INTO auth.users VALUES ($1, $2)", [
        userId,
        s.aktiv ? new Date().toISOString() : "2026-01-01T00:00:00Z",
      ]);
      await db.query("INSERT INTO public.profiles (id, user_id, full_name, postal_code) VALUES ($1, $2, $3, $4)", [
        profileId,
        userId,
        `[TEST] ${s.key}`,
        plz,
      ]);
      await db.query(
        "INSERT INTO public.sitter_profiles (id, profile_id, experience_years, max_radius_km) VALUES ($1, $2, $3, 50)",
        [sitterId, profileId, s.selbstJahre ?? 0],
      );
      for (const n of ["autismus_spektrum", "epilepsie"]) {
        await db.query("INSERT INTO public.sitter_care_competencies VALUES ($1, $2)", [sitterId, n]);
      }
      for (const p of s.praxis ?? []) {
        await db.query(
          `INSERT INTO public.sitter_nachweis_sightings (sitter_profile_id, kind, outcome, care_needs, started_on)
           VALUES ($1, 'praxis', 'eingesehen', $2::text[]::public.care_need_type[], $3)`,
          [sitterId, p.needs, monat(p.jahre)],
        );
      }
      if (s.abschluss) {
        await db.query(
          `INSERT INTO public.sitter_nachweis_sightings (sitter_profile_id, kind, outcome, abschluss, abschluss_status)
           VALUES ($1, 'ausbildung', 'eingesehen', $2, 'abgeschlossen')`,
          [sitterId, s.abschluss],
        );
      }
      if (s.ausweis) {
        await db.query(
          `INSERT INTO public.sitter_nachweis_sightings (sitter_profile_id, kind, outcome, name_matches)
           VALUES ($1, 'ausweis', 'eingesehen', true)`,
          [sitterId],
        );
      }
      if (s.fz) await db.query("INSERT INTO public.fz_current VALUES ($1)", [sitterId]);
      i++;
    }

    await db.exec(readFileSync(resolve(PREVIOUS), "utf8"));
  });

  it("vorher: Sortierung nach Selbstangabe, Sonderpädagogin vor I-Helferin", async () => {
    const o = await order(["autismus_spektrum"]);
    expect(o[0]).toBe("selbst_10");
    expect(o.indexOf("sonderpaedagogin")).toBeLessThan(o.indexOf("i_helferin"));
  });

  it("Migration läuft zweimal ohne Fehler", async () => {
    await db.exec(readFileSync(resolve(MIGRATION), "utf8"));
    await db.exec(readFileSync(resolve(MIGRATION), "utf8"));
  });

  it("Punkte nach Spec", async () => {
    const autismus = ["autismus_spektrum"];
    // 7 Jahre x 8 = 56, gedeckelt 40, plus Führungszeugnis 20 und Ausweis 10.
    expect(await points("i_helferin", autismus)).toBe(70);
    // Studium 10, Führungszeugnis 20, Ausweis 10.
    expect(await points("sonderpaedagogin", autismus)).toBe(40);
    // Selbstangabe 10 Jahre, gedeckelt auf 5.
    expect(await points("selbst_10", autismus)).toBe(5);
    expect(await points("praxis_2", autismus)).toBe(16);
    // Andere Bedarfe: 3 Jahre x 2.
    expect(await points("andere_praxis", autismus)).toBe(6);
    // Gleiche Praxis zählt voll, wenn das Kind diesen Bedarf hat.
    expect(await points("andere_praxis", ["epilepsie"])).toBe(24);
    expect(await points("leer", autismus)).toBe(0);
    expect(await points("leer_aktiv", autismus)).toBe(5);
  });

  it("I-Helferin steht vor der Sonderpädagogin, 2 eingesehene Jahre vor 10 selbst angegebenen", async () => {
    const o = await order(["autismus_spektrum"]);
    expect(o).toEqual([
      "i_helferin",
      "sonderpaedagogin",
      "praxis_2",
      "andere_praxis",
      "selbst_10",
      "leer_aktiv",
      "leer",
    ]);
  });

  it("Gleichstand: kürzere Entfernung zuerst", async () => {
    // selbst_10 (3 km) und leer_aktiv (5 km) haben beide 5 Punkte.
    const o = await order(["autismus_spektrum"]);
    expect(o.indexOf("selbst_10")).toBeLessThan(o.indexOf("leer_aktiv"));
  });

  it("Punkte sind für Eltern nicht direkt abrufbar", async () => {
    await db.exec("BEGIN");
    try {
      await db.exec("SET LOCAL ROLE authenticated");
      await expect(
        db.query("SELECT public.sitter_ranking_points($1, '{}'::text[])", [ids.get("leer")]),
      ).rejects.toThrow(/permission denied/);
    } finally {
      await db.exec("ROLLBACK");
    }
  });

  it("Rollback stellt die alte Sortierung her", async () => {
    await db.exec(readFileSync(resolve(ROLLBACK), "utf8"));
    const o = await order(["autismus_spektrum"]);
    expect(o[0]).toBe("selbst_10");
  });
});
