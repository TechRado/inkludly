import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";
import { ABSCHLUSS_KEYS, NACHWEIS_ART_OPTIONS, TAETIGKEIT_OPTIONS } from "./nachweisSighting";

// Testdaten, keine echten Personen.
const ADMIN = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const SITTER_USER = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const OTHER_SITTER_USER = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const PARENT_USER = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";

const SITTER_PROFILE = "10000000-0000-4000-8000-000000000001";
const OTHER_PROFILE = "10000000-0000-4000-8000-000000000002";
const PARENT_PROFILE = "10000000-0000-4000-8000-000000000003";
const SITTER = "20000000-0000-4000-8000-000000000001";
const OTHER = "20000000-0000-4000-8000-000000000002";

const DOC_AUSWEIS = "30000000-0000-4000-8000-000000000001";
const DOC_PRAXIS = "30000000-0000-4000-8000-000000000002";
const DOC_AUSBILDUNG = "30000000-0000-4000-8000-000000000003";
const DOC_PRAXIS_2 = "30000000-0000-4000-8000-000000000004";
const DOC_ERSTE_HILFE = "30000000-0000-4000-8000-000000000005";
const DOC_PURGED = "30000000-0000-4000-8000-000000000006";
const DOC_OTHER = "30000000-0000-4000-8000-000000000007";
const DOC_UNSIGHTED = "30000000-0000-4000-8000-000000000008";
const DOC_PRAXIS_3 = "30000000-0000-4000-8000-000000000009";

const MIGRATION = "supabase/migrations/20261216001200_nachweis_sightings.sql";
const ROLLBACK = "supabase/rollbacks/20261216001200_rollback.sql";

async function setup(): Promise<PGlite> {
  const db = new PGlite();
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
    LANGUAGE sql STABLE AS $$ SELECT _user_id = '${ADMIN}'::uuid $$;
    CREATE OR REPLACE FUNCTION public.is_db_migration_actor() RETURNS boolean
    LANGUAGE sql STABLE AS $$ SELECT auth.uid() IS NULL AND current_user <> 'authenticated' AND current_user <> 'anon' $$;
    CREATE TYPE public.care_need_type AS ENUM ('autismus_spektrum', 'epilepsie', 'unterstuetzte_kommunikation');
    CREATE TABLE public.profiles (
      id uuid PRIMARY KEY,
      user_id uuid,
      is_blocked boolean NOT NULL DEFAULT false
    );
    CREATE TABLE public.sitter_profiles (
      id uuid PRIMARY KEY,
      profile_id uuid NOT NULL REFERENCES public.profiles(id)
    );
    CREATE OR REPLACE FUNCTION public.get_own_sitter_profile_id(_user_id uuid) RETURNS uuid
    LANGUAGE sql STABLE SECURITY DEFINER AS $$
      SELECT sp.id FROM public.sitter_profiles sp
      JOIN public.profiles p ON p.id = sp.profile_id
      WHERE p.user_id = _user_id LIMIT 1
    $$;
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
      user_id uuid NOT NULL,
      action text NOT NULL,
      target_type text NOT NULL,
      target_id uuid,
      metadata jsonb NOT NULL DEFAULT '{}'::jsonb
    );
    INSERT INTO public.profiles (id, user_id) VALUES
      ('${SITTER_PROFILE}', '${SITTER_USER}'),
      ('${OTHER_PROFILE}', '${OTHER_SITTER_USER}'),
      ('${PARENT_PROFILE}', '${PARENT_USER}');
    INSERT INTO public.sitter_profiles (id, profile_id) VALUES
      ('${SITTER}', '${SITTER_PROFILE}'),
      ('${OTHER}', '${OTHER_PROFILE}');
    INSERT INTO public.sitter_documents (id, sitter_profile_id, file_path, document_type, education_label, copy_purged_at) VALUES
      ('${DOC_AUSWEIS}', '${SITTER}', '${SITTER_USER}/ausweis.pdf', 'ausweis', 'Ausweis', NULL),
      ('${DOC_PRAXIS}', '${SITTER}', '${SITTER_USER}/zeugnis.pdf', 'praxisnachweis', 'Praxisnachweis', NULL),
      ('${DOC_AUSBILDUNG}', '${SITTER}', '${SITTER_USER}/hep.pdf', 'qualification', 'Heilerziehungspfleger/in', NULL),
      ('${DOC_PRAXIS_2}', '${SITTER}', '${SITTER_USER}/alt.pdf', 'arbeitszeugnis', 'Arbeitszeugnis / Referenz', NULL),
      ('${DOC_ERSTE_HILFE}', '${SITTER}', '${SITTER_USER}/eh.pdf', 'erste_hilfe_kind', 'Erste Hilfe am Kind', NULL),
      ('${DOC_PURGED}', '${SITTER}', '${SITTER_USER}/weg.pdf', 'ausweis', 'Ausweis', now()),
      ('${DOC_OTHER}', '${OTHER}', '${OTHER_SITTER_USER}/ausweis.pdf', 'ausweis', 'Ausweis', NULL),
      ('${DOC_UNSIGHTED}', '${SITTER}', '${SITTER_USER}/offen.pdf', 'praxisnachweis', 'Praxisnachweis', NULL),
      ('${DOC_PRAXIS_3}', '${SITTER}', '${SITTER_USER}/neben.pdf', 'praxisnachweis', 'Praxisnachweis', NULL);
  `);
  await db.exec(readFileSync(resolve(MIGRATION), "utf8"));
  // Wie Supabase: RLS gilt auch für den Tabelleneigentümer nicht, aber für
  // authenticated/anon. Wir testen nur diese Rollen.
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

const insert = (cols: Record<string, string>) => {
  const keys = Object.keys(cols);
  return `INSERT INTO public.sitter_nachweis_sightings (${keys.join(", ")})
          VALUES (${keys.map((k) => cols[k]).join(", ")}) RETURNING id, recorded_by`;
};

const ausweisSeen = (doc = DOC_AUSWEIS, sitter = SITTER, nameMatches = "true") =>
  insert({
    sitter_profile_id: `'${sitter}'`,
    document_id: `'${doc}'`,
    kind: "'ausweis'",
    outcome: "'eingesehen'",
    name_matches: nameMatches,
    recorded_by: `'${ADMIN}'`,
  });

const praxisSeen = (extra: Record<string, string> = {}) =>
  insert({
    sitter_profile_id: `'${SITTER}'`,
    document_id: `'${DOC_PRAXIS}'`,
    kind: "'praxis'",
    outcome: "'eingesehen'",
    taetigkeit: "'integrationshilfe'",
    care_needs: "'{autismus_spektrum}'::public.care_need_type[]",
    started_on: "date_trunc('month', CURRENT_DATE - INTERVAL '7 years')::date",
    nachweis_art: "'arbeitszeugnis'",
    recorded_by: `'${ADMIN}'`,
    ...extra,
  });

describe("sitter_nachweis_sightings (#77)", () => {
  let db: PGlite;

  beforeAll(async () => {
    db = await setup();
  });

  it("admin sets an Ausweis Vermerk; recorded_by comes from the JWT and goes to audit_logs", async () => {
    const rows = await as(db, "authenticated", ADMIN, ausweisSeen());
    expect(rows[0].recorded_by).toBe(ADMIN);
    const audit = await db.query<{ metadata: Record<string, unknown> }>(
      `SELECT metadata FROM public.audit_logs WHERE target_id = '${DOC_AUSWEIS}'`,
    );
    expect(audit.rows[0].metadata).toMatchObject({ sighting: true, kind: "ausweis", outcome: "eingesehen" });
    expect(audit.rows[0].metadata).not.toHaveProperty("name_matches");
  });

  it("admin sets a Praxis and an Ausbildung Vermerk, also for the old arbeitszeugnis type", async () => {
    await as(db, "authenticated", ADMIN, praxisSeen());
    await as(db, "authenticated", ADMIN, praxisSeen({
      document_id: `'${DOC_PRAXIS_2}'`,
      taetigkeit: "'schulbegleitung'",
      care_needs: "'{epilepsie,unterstuetzte_kommunikation}'::public.care_need_type[]",
      started_on: "date_trunc('month', CURRENT_DATE - INTERVAL '3 years')::date",
      ended_on: "date_trunc('month', CURRENT_DATE - INTERVAL '1 year')::date",
      nachweis_art: "'traegerbescheinigung'",
    }));
    // Zweite Stelle mit Autismus, die sich mit der ersten überschneidet.
    await as(db, "authenticated", ADMIN, praxisSeen({
      document_id: `'${DOC_PRAXIS_3}'`,
      taetigkeit: "'fed'",
      started_on: "date_trunc('month', CURRENT_DATE - INTERVAL '2 years')::date",
      ended_on: "date_trunc('month', CURRENT_DATE - INTERVAL '1 year')::date",
    }));
    await as(db, "authenticated", ADMIN, insert({
      sitter_profile_id: `'${SITTER}'`,
      document_id: `'${DOC_AUSBILDUNG}'`,
      kind: "'ausbildung'",
      outcome: "'eingesehen'",
      abschluss: "'heilerziehungspflege'",
      abschluss_status: "'abgeschlossen'",
      recorded_by: `'${ADMIN}'`,
    }));
    const n = await db.query<{ n: number }>("SELECT count(*)::int AS n FROM public.sitter_nachweis_sightings");
    expect(n.rows[0].n).toBe(5);
  });

  it("a sitter, a parent and anon cannot write a Vermerk", async () => {
    await expect(as(db, "authenticated", SITTER_USER, ausweisSeen())).rejects.toThrow();
    await expect(as(db, "authenticated", PARENT_USER, ausweisSeen())).rejects.toThrow();
    await expect(as(db, "anon", null, ausweisSeen())).rejects.toThrow();
  });

  it("nobody can change or delete a Vermerk through the API roles", async () => {
    await expect(as(db, "authenticated", ADMIN,
      "UPDATE public.sitter_nachweis_sightings SET outcome = 'nicht_ausreichend'")).rejects.toThrow();
    await expect(as(db, "authenticated", ADMIN,
      "DELETE FROM public.sitter_nachweis_sightings")).rejects.toThrow();
  });

  it("rejects a document of another sitter, the wrong kind, a non-Nachweis and a purged file", async () => {
    await expect(as(db, "authenticated", ADMIN, ausweisSeen(DOC_OTHER, SITTER))).rejects.toThrow(/gehoert nicht/);
    await expect(as(db, "authenticated", ADMIN, praxisSeen({ document_id: `'${DOC_AUSWEIS}'` })))
      .rejects.toThrow(/passt nicht/);
    await expect(as(db, "authenticated", ADMIN, ausweisSeen(DOC_ERSTE_HILFE))).rejects.toThrow(/passt nicht/);
    await expect(as(db, "authenticated", ADMIN, ausweisSeen(DOC_PURGED))).rejects.toThrow(/schon geloescht/);
  });

  it("enforces the fields per kind and the reason for 'nicht ausreichend'", async () => {
    // Ausweis: keine Praxisfelder, name_matches nötig.
    await expect(as(db, "authenticated", ADMIN, ausweisSeen(DOC_AUSWEIS, SITTER, "NULL"))).rejects.toThrow();
    // Praxis ohne Bedarf
    await expect(as(db, "authenticated", ADMIN, praxisSeen({ care_needs: "'{}'::public.care_need_type[]" })))
      .rejects.toThrow();
    // Praxis mit Beginn mitten im Monat
    await expect(as(db, "authenticated", ADMIN, praxisSeen({ started_on: "'2020-03-15'" }))).rejects.toThrow();
    // Ende vor Beginn
    await expect(as(db, "authenticated", ADMIN, praxisSeen({
      started_on: "'2020-03-01'",
      ended_on: "'2019-03-01'",
    }))).rejects.toThrow();
    // Unbekannte Tätigkeit
    await expect(as(db, "authenticated", ADMIN, praxisSeen({ taetigkeit: "'irgendwas'" }))).rejects.toThrow();
    // Nicht ausreichend ohne Grund
    await expect(as(db, "authenticated", ADMIN, insert({
      sitter_profile_id: `'${SITTER}'`,
      document_id: `'${DOC_UNSIGHTED}'`,
      kind: "'praxis'",
      outcome: "'nicht_ausreichend'",
      recorded_by: `'${ADMIN}'`,
    }))).rejects.toThrow();
    // Mit Grund geht es.
    await as(db, "authenticated", ADMIN, insert({
      sitter_profile_id: `'${SITTER}'`,
      document_id: `'${DOC_UNSIGHTED}'`,
      kind: "'praxis'",
      outcome: "'nicht_ausreichend'",
      reason: "'Zeitraum nicht erkennbar'",
      recorded_by: `'${ADMIN}'`,
    }));
  });

  it("the sitter reads only own Vermerke, including the reason", async () => {
    const own = await as(db, "authenticated", SITTER_USER,
      "SELECT sitter_profile_id, outcome, reason FROM public.sitter_nachweis_sightings");
    expect(own.length).toBe(6);
    expect(own.every((r) => r.sitter_profile_id === SITTER)).toBe(true);
    expect(own.some((r) => r.reason === "Zeitraum nicht erkennbar")).toBe(true);
    const other = await as(db, "authenticated", OTHER_SITTER_USER,
      "SELECT id FROM public.sitter_nachweis_sightings");
    expect(other.length).toBe(0);
  });

  it("parents read only the coarse summary: need, whole years, eingesehen am", async () => {
    const parentRows = await as(db, "authenticated", PARENT_USER,
      "SELECT id FROM public.sitter_nachweis_sightings");
    expect(parentRows.length).toBe(0);

    const summary = await as(db, "authenticated", PARENT_USER,
      "SELECT * FROM public.sitter_nachweise_public ORDER BY kind, care_need");
    // "nicht ausreichend" fehlt; Praxis eine Zeile pro Bedarf.
    expect(summary.map((r) => [r.kind, r.care_need, r.praxis_jahre])).toEqual([
      ["ausbildung", null, null],
      ["ausweis", null, null],
      ["praxis", "autismus_spektrum", 7],
      ["praxis", "epilepsie", 2],
      ["praxis", "unterstuetzte_kommunikation", 2],
    ]);
    expect(summary.every((r) => r.viewed_at !== null)).toBe(true);
    const columns = Object.keys(summary[0]).sort();
    expect(columns).toEqual([
      "abschluss", "abschluss_status", "care_need", "kind", "praxis_jahre",
      "sitter_profile_id", "viewed_at",
    ]);
    for (const forbidden of [
      "id", "document_id", "recorded_by", "reason", "name_matches", "nachweis_art", "outcome",
      "taetigkeit", "started_on", "ended_on", "care_needs",
    ]) {
      await expect(as(db, "authenticated", PARENT_USER,
        `SELECT ${forbidden} FROM public.sitter_nachweise_public`)).rejects.toThrow();
    }
  });

  it("anon reads neither the table nor the summary", async () => {
    await expect(as(db, "anon", null, "SELECT id FROM public.sitter_nachweis_sightings")).rejects.toThrow();
    await expect(as(db, "anon", null, "SELECT kind FROM public.sitter_nachweise_public")).rejects.toThrow();
  });

  it("stores the retention cutover once; API roles cannot read or change it", async () => {
    const first = await db.query<{ started_at: string; n: number }>(
      "SELECT min(started_at)::text AS started_at, count(*)::int AS n FROM public.nachweis_retention_cutover",
    );
    expect(first.rows[0].n).toBe(1);
    await db.exec("UPDATE public.nachweis_retention_cutover SET started_at = now() - interval '5 days'");
    await db.exec(readFileSync(resolve(MIGRATION), "utf8"));
    const again = await db.query<{ old: boolean; n: number }>(
      "SELECT bool_and(started_at < now() - interval '4 days') AS old, count(*)::int AS n FROM public.nachweis_retention_cutover",
    );
    // Zweiter Lauf setzt den Stichtag nicht neu.
    expect(again.rows[0]).toEqual({ old: true, n: 1 });
    for (const role of ["authenticated", "anon"] as const) {
      await expect(as(db, role, role === "anon" ? null : ADMIN,
        "SELECT started_at FROM public.nachweis_retention_cutover")).rejects.toThrow();
      await expect(as(db, role, role === "anon" ? null : ADMIN,
        "UPDATE public.nachweis_retention_cutover SET started_at = now() - interval '1 year'")).rejects.toThrow();
    }
  });

  it("parents cannot read the files' document rows of a sitter", async () => {
    // sitter_documents hat im echten Schema RLS ohne Eltern-Policy; die View
    // gibt keine document_id heraus. Hier nur: die View verrät keinen Pfad.
    const rows = await as(db, "authenticated", PARENT_USER, "SELECT * FROM public.sitter_nachweise_public");
    expect(JSON.stringify(rows)).not.toMatch(/\.pdf/);
  });

  it("hides an Ausweis whose name does not match and blocked profiles", async () => {
    await as(db, "authenticated", ADMIN, ausweisSeen(DOC_OTHER, OTHER, "false"));
    let rows = await as(db, "authenticated", PARENT_USER,
      `SELECT kind FROM public.sitter_nachweise_public WHERE sitter_profile_id = '${OTHER}'`);
    expect(rows.length).toBe(0);
    await db.exec(`UPDATE public.profiles SET is_blocked = true WHERE id = '${SITTER_PROFILE}'`);
    rows = await as(db, "authenticated", PARENT_USER,
      `SELECT kind FROM public.sitter_nachweise_public WHERE sitter_profile_id = '${SITTER}'`);
    expect(rows.length).toBe(0);
    await db.exec(`UPDATE public.profiles SET is_blocked = false WHERE id = '${SITTER_PROFILE}'`);
  });

  it("keeps the document row once a Vermerk exists", async () => {
    await db.exec(`
      GRANT SELECT, DELETE ON public.sitter_documents TO authenticated;
    `);
    await expect(as(db, "authenticated", SITTER_USER,
      `DELETE FROM public.sitter_documents WHERE id = '${DOC_PRAXIS}'`)).rejects.toThrow(/Sichtvermerk/);
    // Ohne Vermerk darf der Sitter löschen.
    await as(db, "authenticated", SITTER_USER,
      `DELETE FROM public.sitter_documents WHERE id = '${DOC_ERSTE_HILFE}'`);
  });

  it("runs a second time without error and the rollback keeps the rows", async () => {
    await db.exec(readFileSync(resolve(MIGRATION), "utf8"));
    const before = await db.query<{ n: number }>("SELECT count(*)::int AS n FROM public.sitter_nachweis_sightings");
    await db.exec(readFileSync(resolve(ROLLBACK), "utf8"));
    const view = await db.query<{ v: string | null; c: string | null }>(
      "SELECT to_regclass('public.sitter_nachweise_public')::text AS v, to_regclass('public.nachweis_retention_cutover')::text AS c",
    );
    expect(view.rows[0]).toEqual({ v: null, c: null });
    const backup = await db.query<{ n: number }>(
      "SELECT count(*)::int AS n FROM public.sitter_nachweis_sightings_backup_20261216001200",
    );
    expect(backup.rows[0].n).toBe(before.rows[0].n);
    // Nach dem Rollback darf das Dokument wieder gelöscht werden.
    await db.exec(`DELETE FROM public.sitter_documents WHERE id = '${DOC_PRAXIS}'`);
  });
});

describe("Listen in Migration und Code sind gleich", () => {
  const sql = readFileSync(resolve(MIGRATION), "utf8");
  const listOf = (constraint: string) => {
    const start = sql.indexOf(`CONSTRAINT ${constraint}`);
    const block = sql.slice(start, sql.indexOf(")),", start));
    return [...block.matchAll(/'([a-z_]+)'/g)].map((m) => m[1]).sort();
  };

  it("Tätigkeit", () => {
    expect(listOf("sitter_nachweis_sightings_taetigkeit")).toEqual(TAETIGKEIT_OPTIONS.map((o) => o.key).sort());
  });
  it("Art des Nachweises", () => {
    expect(listOf("sitter_nachweis_sightings_nachweis_art")).toEqual(NACHWEIS_ART_OPTIONS.map((o) => o.key).sort());
  });
  it("Abschluss = QUALIFICATION_OPTIONS", () => {
    expect(listOf("sitter_nachweis_sightings_abschluss")).toEqual([...ABSCHLUSS_KEYS].sort());
  });
  it("löscht keine Dateien in SQL", () => {
    expect(sql).not.toMatch(/DELETE FROM storage\.objects/i);
  });
});
