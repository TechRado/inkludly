import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";

// Testdaten, keine echten Personen.
const NUR_FZ = "20000000-0000-4000-8000-000000000001";
const ALLE_DREI = "20000000-0000-4000-8000-000000000002";
const FZ_ABGELAUFEN = "20000000-0000-4000-8000-000000000003";
const NAME_FALSCH = "20000000-0000-4000-8000-000000000004";
const PRAXIS_NICHT_AUSREICHEND = "20000000-0000-4000-8000-000000000005";
const GESPERRT = "20000000-0000-4000-8000-000000000006";
const OHNE = "20000000-0000-4000-8000-000000000007";
const SITTERS = [NUR_FZ, ALLE_DREI, FZ_ABGELAUFEN, NAME_FALSCH, PRAXIS_NICHT_AUSREICHEND, GESPERRT, OHNE];

const PARENT_USER = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";

const BASE = "supabase/migrations/20261216001200_nachweis_sightings.sql";
const MIGRATION = "supabase/migrations/20261216001400_nachweis_haken.sql";
const ROLLBACK = "supabase/rollbacks/20261216001400_rollback.sql";

const n = (i: number) => `30000000-0000-4000-8000-${String(i).padStart(12, "0")}`;

async function setup(): Promise<PGlite> {
  const db = new PGlite();
  const profiles = SITTERS.map(
    (id, i) => `('${n(100 + i)}', gen_random_uuid(), ${id === GESPERRT ? "true" : "false"})`,
  ).join(",");
  const sitters = SITTERS.map((id, i) => `('${id}', '${n(100 + i)}')`).join(",");
  await db.exec(`
    CREATE ROLE anon NOINHERIT;
    CREATE ROLE authenticated NOINHERIT;
    CREATE SCHEMA IF NOT EXISTS auth;
    GRANT USAGE ON SCHEMA auth TO anon, authenticated;
    GRANT USAGE ON SCHEMA public TO anon, authenticated;
    CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid
    LANGUAGE sql STABLE AS $$
      SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
    $$;
    CREATE OR REPLACE FUNCTION public.is_admin(_user_id uuid) RETURNS boolean
    LANGUAGE sql STABLE AS $$ SELECT false $$;
    CREATE OR REPLACE FUNCTION public.is_db_migration_actor() RETURNS boolean
    LANGUAGE sql STABLE AS $$ SELECT auth.uid() IS NULL AND current_user <> 'authenticated' AND current_user <> 'anon' $$;
    CREATE TYPE public.care_need_type AS ENUM ('autismus_spektrum', 'epilepsie');
    CREATE TABLE public.profiles (id uuid PRIMARY KEY, user_id uuid, is_blocked boolean NOT NULL DEFAULT false);
    CREATE TABLE public.sitter_profiles (id uuid PRIMARY KEY, profile_id uuid NOT NULL REFERENCES public.profiles(id));
    CREATE OR REPLACE FUNCTION public.get_own_sitter_profile_id(_user_id uuid) RETURNS uuid
    LANGUAGE sql STABLE AS $$ SELECT NULL::uuid $$;
    CREATE TABLE public.sitter_documents (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      sitter_profile_id uuid NOT NULL REFERENCES public.sitter_profiles(id) ON DELETE CASCADE,
      file_path text NOT NULL,
      document_type text NOT NULL DEFAULT 'qualification',
      education_label text,
      created_at timestamptz NOT NULL DEFAULT now(),
      copy_purged_at timestamptz
    );
    CREATE TABLE public.audit_logs (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id uuid NOT NULL, action text NOT NULL, target_type text NOT NULL,
      target_id uuid, metadata jsonb NOT NULL DEFAULT '{}'::jsonb
    );
    -- wie 20261216000600
    CREATE TABLE public.fuehrungszeugnis_sightings (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      sitter_profile_id uuid NOT NULL REFERENCES public.sitter_profiles(id) ON DELETE CASCADE,
      document_id uuid,
      viewed_at date NOT NULL,
      valid_until date NOT NULL
    );
    ALTER TABLE public.fuehrungszeugnis_sightings ENABLE ROW LEVEL SECURITY;
    REVOKE ALL ON TABLE public.fuehrungszeugnis_sightings FROM PUBLIC, anon, authenticated;
    INSERT INTO public.profiles (id, user_id, is_blocked) VALUES ${profiles};
    INSERT INTO public.sitter_profiles (id, profile_id) VALUES ${sitters};
  `);
  await db.exec(readFileSync(resolve(BASE), "utf8"));

  let doc = 0;
  const seen = async (sitter: string, kind: "ausweis" | "praxis", opts: { nameMatches?: boolean; outcome?: string; viewed?: string } = {}) => {
    doc += 1;
    const id = n(doc);
    const type = kind === "ausweis" ? "ausweis" : "praxisnachweis";
    await db.exec(`INSERT INTO public.sitter_documents (id, sitter_profile_id, file_path, document_type) VALUES ('${id}', '${sitter}', 'x/${doc}.pdf', '${type}')`);
    const outcome = opts.outcome ?? "eingesehen";
    const reason = outcome === "eingesehen" ? "NULL" : "'unleserlich'";
    const viewed = opts.viewed ?? "2026-12-10";
    if (kind === "ausweis") {
      await db.exec(`INSERT INTO public.sitter_nachweis_sightings (sitter_profile_id, document_id, kind, outcome, reason, viewed_at, name_matches)
        VALUES ('${sitter}', '${id}', 'ausweis', '${outcome}', ${reason}, '${viewed}', ${opts.nameMatches ?? true})`);
    } else if (outcome === "eingesehen") {
      await db.exec(`INSERT INTO public.sitter_nachweis_sightings (sitter_profile_id, document_id, kind, outcome, viewed_at, taetigkeit, care_needs, started_on, nachweis_art)
        VALUES ('${sitter}', '${id}', 'praxis', 'eingesehen', '${viewed}', 'schulbegleitung', ARRAY['autismus_spektrum']::public.care_need_type[], '2020-01-01', 'arbeitszeugnis')`);
    } else {
      await db.exec(`INSERT INTO public.sitter_nachweis_sightings (sitter_profile_id, document_id, kind, outcome, reason, viewed_at)
        VALUES ('${sitter}', '${id}', 'praxis', 'nicht_ausreichend', 'unleserlich', '${viewed}')`);
    }
  };
  const fz = (sitter: string, validUntil = "2099-01-01", viewed = "2026-12-01") =>
    db.exec(`INSERT INTO public.fuehrungszeugnis_sightings (sitter_profile_id, viewed_at, valid_until) VALUES ('${sitter}', '${viewed}', '${validUntil}')`);

  await fz(NUR_FZ);

  await fz(ALLE_DREI);
  await seen(ALLE_DREI, "ausweis", { viewed: "2026-12-05" });
  await seen(ALLE_DREI, "praxis", { viewed: "2026-12-03" });
  await seen(ALLE_DREI, "praxis", { viewed: "2026-12-08" });

  await fz(FZ_ABGELAUFEN, "2026-01-01", "2025-12-01");
  await seen(FZ_ABGELAUFEN, "ausweis");
  await seen(FZ_ABGELAUFEN, "praxis");

  await fz(NAME_FALSCH);
  await seen(NAME_FALSCH, "ausweis", { nameMatches: false });
  await seen(NAME_FALSCH, "praxis");

  await fz(PRAXIS_NICHT_AUSREICHEND);
  await seen(PRAXIS_NICHT_AUSREICHEND, "ausweis");
  await seen(PRAXIS_NICHT_AUSREICHEND, "praxis", { outcome: "nicht_ausreichend" });

  await fz(GESPERRT);
  await seen(GESPERRT, "ausweis");
  await seen(GESPERRT, "praxis");

  await db.exec(readFileSync(resolve(MIGRATION), "utf8"));
  return db;
}

async function as(db: PGlite, role: "authenticated" | "anon", userId: string | null, sql: string) {
  await db.exec("BEGIN");
  try {
    await db.exec(`
      SELECT set_config('request.jwt.claim.sub', '${userId ?? ""}', true);
      SET LOCAL ROLE ${role};
    `);
    const result = await db.query<Record<string, unknown>>(sql);
    await db.exec("COMMIT");
    return result.rows;
  } catch (error) {
    await db.exec("ROLLBACK");
    throw error;
  }
}

const call = (ids: string[]) =>
  `SELECT * FROM public.sitter_nachweis_haken(ARRAY[${ids.map((i) => `'${i}'`).join(",")}]::uuid[]) ORDER BY sitter_profile_id`;

const day = (v: unknown) => (v instanceof Date ? v.toISOString().slice(0, 10) : v);

describe("sitter_nachweis_haken (#79)", () => {
  let db: PGlite;
  let rows: Record<string, Record<string, unknown>>;

  beforeAll(async () => {
    db = await setup();
    const result = await as(db, "anon", null, call(SITTERS));
    rows = Object.fromEntries(result.map((r) => [r.sitter_profile_id as string, r]));
  }, 30_000);

  it("anon bekommt nur ja/nein und drei Daten", async () => {
    const result = await as(db, "anon", null, call([ALLE_DREI]));
    expect(Object.keys(result[0]).sort()).toEqual(
      ["ausweis_viewed_at", "fuehrungszeugnis_viewed_at", "haken", "praxis_viewed_at", "sitter_profile_id"],
    );
  });

  it("nur Führungszeugnis: kein Haken, aber das Datum", () => {
    expect(rows[NUR_FZ].haken).toBe(false);
    expect(day(rows[NUR_FZ].fuehrungszeugnis_viewed_at)).toBe("2026-12-01");
    expect(rows[NUR_FZ].ausweis_viewed_at).toBeNull();
    expect(rows[NUR_FZ].praxis_viewed_at).toBeNull();
  });

  it("alle drei eingesehen: Haken, letzter Praxisnachweis zählt", () => {
    expect(rows[ALLE_DREI].haken).toBe(true);
    expect(day(rows[ALLE_DREI].ausweis_viewed_at)).toBe("2026-12-05");
    expect(day(rows[ALLE_DREI].praxis_viewed_at)).toBe("2026-12-08");
  });

  it("kein Haken bei abgelaufenem Führungszeugnis, falschem Namen oder Praxis 'nicht ausreichend'", () => {
    expect(rows[FZ_ABGELAUFEN].haken).toBe(false);
    expect(rows[FZ_ABGELAUFEN].fuehrungszeugnis_viewed_at).toBeNull();
    expect(rows[NAME_FALSCH].haken).toBe(false);
    expect(rows[NAME_FALSCH].ausweis_viewed_at).toBeNull();
    expect(rows[PRAXIS_NICHT_AUSREICHEND].haken).toBe(false);
    expect(rows[PRAXIS_NICHT_AUSREICHEND].praxis_viewed_at).toBeNull();
  });

  it("gesperrte Profile tauchen nicht auf", () => {
    expect(rows[GESPERRT]).toBeUndefined();
  });

  it("Sitter ohne Vermerk: kein Haken, keine Daten", () => {
    expect(rows[OHNE]).toMatchObject({
      haken: false,
      ausweis_viewed_at: null,
      fuehrungszeugnis_viewed_at: null,
      praxis_viewed_at: null,
    });
  });

  it("eingeloggte Eltern bekommen dasselbe", async () => {
    const result = await as(db, "authenticated", PARENT_USER, call([ALLE_DREI, NUR_FZ]));
    expect(result.map((r) => r.haken).sort()).toEqual([false, true]);
  });

  it("anon liest weiter weder Tabelle noch View", async () => {
    await expect(as(db, "anon", null, "SELECT * FROM public.sitter_nachweise_public")).rejects.toThrow();
    await expect(as(db, "anon", null, "SELECT * FROM public.sitter_nachweis_sightings")).rejects.toThrow();
  });

  it("lehnt mehr als 200 IDs ab", async () => {
    await expect(
      as(db, "anon", null, "SELECT * FROM public.sitter_nachweis_haken(array_fill(gen_random_uuid(), ARRAY[201]))"),
    ).rejects.toThrow(/200/);
  });

  it("läuft ein zweites Mal ohne Fehler, Rollback entfernt nur die Funktion", async () => {
    await db.exec(readFileSync(resolve(MIGRATION), "utf8"));
    await db.exec(readFileSync(resolve(ROLLBACK), "utf8"));
    const fn = await db.query("SELECT to_regprocedure('public.sitter_nachweis_haken(uuid[])') AS f");
    expect(fn.rows[0]).toEqual({ f: null });
    const count = await db.query<{ c: number }>("SELECT count(*)::int AS c FROM public.sitter_nachweis_sightings");
    expect(count.rows[0].c).toBeGreaterThan(0);
  });
});

describe("Migration 20261216001400", () => {
  const sql = readFileSync(resolve(MIGRATION), "utf8");
  it("ändert keine Tabelle und keine View und gibt keine Ranking-Punkte", () => {
    const code = sql.replace(/--.*$/gm, "");
    expect(code).not.toMatch(/\b(ALTER|DROP|CREATE)\s+(TABLE|VIEW)\b/i);
    expect(code).not.toMatch(/ranking/i);
    expect(code).not.toMatch(/care_needs|taetigkeit|abschluss|reason/);
  });
});
