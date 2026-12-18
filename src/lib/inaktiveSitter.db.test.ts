import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";

// Inaktive Sitter-Profile aus der Suche ausblenden (Entscheidung Alex 18.12.2026).
// Testdaten, keine echten Personen. Aufbau wie rankingPraxis.db.test.ts.
const PARENT_LAT = 51.2277;
const PARENT_LON = 6.7735;
const KM_PER_DEG = (6371 * Math.PI) / 180;
const north = (km: number) => (PARENT_LAT + km / KM_PER_DEG).toFixed(6);

const PREVIOUS = "supabase/migrations/20261216001100_matching_special_skills.sql";
const NACHWEISE = "supabase/migrations/20261216001200_nachweis_sightings.sql";
const RANKING = "supabase/migrations/20261217001200_ranking_praxis.sql";
const MIGRATION = "supabase/migrations/20261218000300_inaktive_sitter_ausblenden.sql";
const ROLLBACK = "supabase/rollbacks/20261218000300_rollback.sql";

const tageZurueck = (tage: number) => new Date(Date.now() - tage * 86_400_000).toISOString();

type Sitter = { key: string; km: number; login: number | null; buchungen?: { status: string; tage: number }[] };
const SITTERS: Sitter[] = [
  { key: "login_59", km: 1, login: 59 },
  { key: "login_61", km: 2, login: 61 },
  { key: "buchung_10", km: 3, login: 100, buchungen: [{ status: "completed", tage: 10 }] },
  // Eine offene Anfrage ist keine Tätigkeit, nur eine abgeschlossene Buchung.
  {
    key: "buchung_70",
    km: 4,
    login: 100,
    buchungen: [
      { status: "completed", tage: 70 },
      { status: "pending", tage: 1 },
    ],
  },
  { key: "nie", km: 5, login: null },
];

const uuid = (i: number) => `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`;

describe("Inaktive Sitter ausblenden (60 Tage)", () => {
  let db: PGlite;
  const ids = new Map<string, string>();
  const keyOf = (id: string) => [...ids.entries()].find(([, v]) => v === id)?.[0];

  async function treffer() {
    const res = await db.query<{ sitter_profile_id: string }>(
      "SELECT sitter_profile_id FROM public.get_matching_sitters(_parent_plz => '40210', _care_needs => '{autismus_spektrum}'::text[])",
    );
    return res.rows.map((r) => keyOf(r.sitter_profile_id)).sort();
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
      CREATE TABLE public.bookings (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(), sitter_profile_id uuid NOT NULL,
        status text NOT NULL, updated_at timestamptz NOT NULL DEFAULT now()
      );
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
      await db.query("INSERT INTO auth.users VALUES ($1, $2)", [userId, s.login === null ? null : tageZurueck(s.login)]);
      await db.query("INSERT INTO public.profiles (id, user_id, full_name, postal_code) VALUES ($1, $2, $3, $4)", [
        profileId,
        userId,
        `[TEST] ${s.key}`,
        plz,
      ]);
      await db.query(
        "INSERT INTO public.sitter_profiles (id, profile_id, experience_years, max_radius_km) VALUES ($1, $2, 0, 50)",
        [sitterId, profileId],
      );
      await db.query("INSERT INTO public.sitter_care_competencies VALUES ($1, 'autismus_spektrum')", [sitterId]);
      for (const b of s.buchungen ?? []) {
        await db.query("INSERT INTO public.bookings (sitter_profile_id, status, updated_at) VALUES ($1, $2, $3)", [
          sitterId,
          b.status,
          tageZurueck(b.tage),
        ]);
      }
      i++;
    }
    await db.exec(readFileSync(resolve(PREVIOUS), "utf8"));
    await db.exec(readFileSync(resolve(RANKING), "utf8"));
  }, 30_000);

  it("vorher: alle Sitter stehen in der Suche", async () => {
    expect(await treffer()).toEqual(["buchung_10", "buchung_70", "login_59", "login_61", "nie"]);
  });

  it("Migration läuft zweimal ohne Fehler", async () => {
    await db.exec(readFileSync(resolve(MIGRATION), "utf8"));
    await db.exec(readFileSync(resolve(MIGRATION), "utf8"));
  });

  it("nachher: 59 Tage sichtbar, 61 Tage ausgeblendet, abgeschlossene Buchung zählt, offene nicht", async () => {
    expect(await treffer()).toEqual(["buchung_10", "login_59"]);
  });

  it("nichts wird gelöscht", async () => {
    const res = await db.query<{ n: number }>("SELECT count(*)::int AS n FROM public.sitter_profiles");
    expect(res.rows[0].n).toBe(SITTERS.length);
  });

  it("ein Login macht das Profil sofort wieder sichtbar", async () => {
    await db.query("UPDATE auth.users SET last_sign_in_at = now() WHERE id = $1", [uuid(202)]);
    expect(await treffer()).toContain("login_61");
  });

  it("Eltern können die Hilfsfunktionen nicht direkt aufrufen", async () => {
    await db.exec("BEGIN");
    try {
      await db.exec("SET LOCAL ROLE authenticated");
      await expect(db.query("SELECT public.sitter_letzte_taetigkeit($1)", [ids.get("nie")])).rejects.toThrow(
        /permission denied/,
      );
    } finally {
      await db.exec("ROLLBACK");
    }
  });

  it("Rollback zeigt wieder alle", async () => {
    await db.exec(readFileSync(resolve(ROLLBACK), "utf8"));
    expect(await treffer()).toEqual(["buchung_10", "buchung_70", "login_59", "login_61", "nie"]);
  });
});
