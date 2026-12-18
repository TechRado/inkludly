import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";

// #81: Kennenlernen vor dem ersten Einsatz, Pflicht und unbezahlt. Testdaten, keine echten Personen.
const PREVIOUS = "supabase/migrations/20261217000500_rollen_in_rls.sql";
const MIGRATION = "supabase/migrations/20261217001300_kennenlernen_pflicht.sql";
const ROLLBACK = "supabase/rollbacks/20261217001300_rollback.sql";

const u = (i: number) => `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`;
const ELTERN = u(1);
const SITTER_USER = u(2);
const FREMD_ELTERN = u(3);
const FREMD_SITTER_USER = u(4);
const SITTER = u(302);
const FREMD_SITTER = u(304);

async function as(db: PGlite, userId: string | null, sql: string, params: unknown[] = []) {
  await db.exec("BEGIN");
  try {
    await db.exec(`
      SELECT set_config('request.jwt.claim.sub', '${userId ?? ""}', true);
      SET LOCAL ROLE ${userId ? "authenticated" : "anon"};
    `);
    const result = await db.query<Record<string, unknown>>(sql, params);
    await db.exec("COMMIT");
    return result;
  } catch (error) {
    await db.exec("ROLLBACK");
    throw error;
  }
}

const morgen = () => new Date(Date.now() + 24 * 3600 * 1000).toISOString();
const uebermorgen = () => new Date(Date.now() + 48 * 3600 * 1000).toISOString();
const buchen = (parent: string, sitter: string) =>
  `INSERT INTO public.bookings (parent_id, sitter_profile_id) VALUES ('${parent}', '${sitter}')`;

describe("Kennenlernen vor dem ersten Einsatz (#81)", () => {
  let db: PGlite;
  let id: string;

  // Zeit vergeht: Termin in die Vergangenheit legen (nur im Test, als Besitzer).
  const terminVorbei = (kid: string) =>
    db.exec(`UPDATE public.kennenlernen SET termin = now() - interval '1 hour' WHERE id = '${kid}'`);

  beforeAll(async () => {
    const base = readFileSync(
      resolve("supabase/migrations/20260403161252_c5a7d6b5-fe12-480a-a121-36a991d8e643.sql"),
      "utf8",
    );
    const start = base.indexOf("CREATE OR REPLACE FUNCTION public.has_role");
    const end = base.indexOf("$$;", start) + 3;

    db = new PGlite();
    await db.exec(`
      CREATE ROLE anon NOINHERIT;
      CREATE ROLE authenticated NOINHERIT;
      CREATE ROLE service_role NOINHERIT;
      CREATE SCHEMA IF NOT EXISTS auth;
      CREATE TABLE auth.users (id uuid PRIMARY KEY);
      GRANT USAGE ON SCHEMA auth TO anon, authenticated;
      GRANT USAGE ON SCHEMA public TO anon, authenticated;
      ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated;
      CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid
      LANGUAGE sql STABLE AS $$
        SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
      $$;
      CREATE TYPE public.app_role AS ENUM ('eltern', 'fachkraft', 'admin');
      CREATE TABLE public.user_roles (user_id uuid NOT NULL, role public.app_role NOT NULL);
    `);
    await db.exec(base.slice(start, end));
    await db.exec(`
      CREATE TABLE public.profiles (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL, full_name text);
      CREATE TABLE public.sitter_profiles (id uuid PRIMARY KEY, profile_id uuid NOT NULL REFERENCES public.profiles(id));
      CREATE TABLE public.children (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), parent_id uuid NOT NULL);
      ALTER TABLE public.children ENABLE ROW LEVEL SECURITY;
      CREATE TABLE public.bookings (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), parent_id uuid NOT NULL, sitter_profile_id uuid NOT NULL);
      ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;
      CREATE POLICY "Parents can create bookings" ON public.bookings FOR INSERT WITH CHECK (auth.uid() = parent_id);
      INSERT INTO auth.users VALUES ('${ELTERN}'), ('${SITTER_USER}'), ('${FREMD_ELTERN}'), ('${FREMD_SITTER_USER}');
      INSERT INTO public.user_roles VALUES
        ('${ELTERN}', 'eltern'), ('${FREMD_ELTERN}', 'eltern'),
        ('${SITTER_USER}', 'fachkraft'), ('${FREMD_SITTER_USER}', 'fachkraft');
      INSERT INTO public.profiles (id, user_id, full_name) VALUES
        ('${u(101)}', '${ELTERN}', 'Familie Test'),
        ('${u(102)}', '${SITTER_USER}', 'Mia Beispiel'), ('${u(104)}', '${FREMD_SITTER_USER}', 'Ole Beispiel');
      INSERT INTO public.sitter_profiles VALUES ('${SITTER}', '${u(102)}'), ('${FREMD_SITTER}', '${u(104)}');
    `);
    await db.exec(readFileSync(resolve(PREVIOUS), "utf8"));
  });

  it("vorher: Familie bucht ohne Kennenlernen", async () => {
    await expect(as(db, ELTERN, buchen(ELTERN, SITTER))).resolves.toBeDefined();
    await db.exec("DELETE FROM public.bookings");
  });

  it("Migration läuft zweimal ohne Fehler", async () => {
    await db.exec(readFileSync(resolve(MIGRATION), "utf8"));
    await db.exec(readFileSync(resolve(MIGRATION), "utf8"));
  });

  it("ohne Kennenlernen kein Einsatz, auch nicht direkt über die API", async () => {
    await expect(as(db, ELTERN, buchen(ELTERN, SITTER))).rejects.toThrow(/row-level security/);
  });

  it("Tabelle ist für App-Rollen nicht direkt lesbar oder schreibbar", async () => {
    await expect(as(db, ELTERN, "SELECT * FROM public.kennenlernen")).rejects.toThrow(/permission denied/);
    await expect(
      as(
        db,
        ELTERN,
        `INSERT INTO public.kennenlernen (parent_id, sitter_profile_id, termin, vorgeschlagen_von, status, eltern_passt, sitter_passt)
         VALUES ('${ELTERN}', '${SITTER}', now(), 'eltern', 'vereinbart', true, true)`,
      ),
    ).rejects.toThrow(/permission denied/);
  });

  it("nur Eltern fragen an, Termin muss in der Zukunft liegen", async () => {
    await expect(
      as(db, SITTER_USER, "SELECT public.kennenlernen_anfragen($1, $2)", [SITTER, morgen()]),
    ).rejects.toThrow(/Not authorized/);
    await expect(
      as(db, ELTERN, "SELECT public.kennenlernen_anfragen($1, now() - interval '1 day')", [SITTER]),
    ).rejects.toThrow(/future/);
    const res = await as(db, ELTERN, "SELECT public.kennenlernen_anfragen($1, $2) AS id", [SITTER, morgen()]);
    id = res.rows[0].id as string;
    await expect(
      as(db, ELTERN, "SELECT public.kennenlernen_anfragen($1, $2)", [SITTER, morgen()]),
    ).rejects.toThrow(/already exists/);
  });

  it("Sitter schlägt anderen Termin vor, Familie nimmt an. Fremde dürfen nichts.", async () => {
    await expect(as(db, ELTERN, "SELECT public.kennenlernen_antworten($1, 'annehmen')", [id])).rejects.toThrow(
      /Not possible/,
    );
    await expect(
      as(db, FREMD_SITTER_USER, "SELECT public.kennenlernen_antworten($1, 'annehmen')", [id]),
    ).rejects.toThrow(/Not authorized/);
    await as(db, SITTER_USER, "SELECT public.kennenlernen_antworten($1, 'anderer_termin', $2)", [id, uebermorgen()]);
    await expect(
      as(db, SITTER_USER, "SELECT public.kennenlernen_antworten($1, 'annehmen')", [id]),
    ).rejects.toThrow(/Not possible/);
    await as(db, ELTERN, "SELECT public.kennenlernen_antworten($1, 'annehmen')", [id]);
    const rows = await as(
      db,
      ELTERN,
      "SELECT status, ergebnis, meine_seite, gegenueber_name FROM public.meine_kennenlernen()",
    );
    expect(rows.rows).toEqual([
      { status: "vereinbart", ergebnis: "offen", meine_seite: "eltern", gegenueber_name: "Mia Beispiel" },
    ]);
    const sitter = await as(db, SITTER_USER, "SELECT gegenueber_name FROM public.meine_kennenlernen()");
    expect(sitter.rows).toEqual([{ gegenueber_name: "Familie Test" }]);
  });

  it("Ja oder Nein erst nach dem Termin, jede Seite einmal", async () => {
    await expect(as(db, ELTERN, "SELECT public.kennenlernen_passt($1, true)", [id])).rejects.toThrow(/Not possible/);
    await terminVorbei(id);
    await as(db, ELTERN, "SELECT public.kennenlernen_passt($1, true)", [id]);
    await expect(as(db, ELTERN, "SELECT public.kennenlernen_passt($1, false)", [id])).rejects.toThrow(
      /Already answered/,
    );
    // Ein Ja reicht nicht.
    await expect(as(db, ELTERN, buchen(ELTERN, SITTER))).rejects.toThrow(/row-level security/);
    // Sitter sieht das Ja der Familie nicht, nur "offen".
    const sicht = await as(db, SITTER_USER, "SELECT meine_antwort, ergebnis FROM public.meine_kennenlernen()");
    expect(sicht.rows).toEqual([{ meine_antwort: null, ergebnis: "offen" }]);
  });

  it("nach zwei Ja wird die Buchung frei, nur für dieses Paar", async () => {
    await as(db, SITTER_USER, "SELECT public.kennenlernen_passt($1, true)", [id]);
    await expect(as(db, ELTERN, buchen(ELTERN, SITTER))).resolves.toBeDefined();
    await expect(as(db, ELTERN, buchen(ELTERN, FREMD_SITTER))).rejects.toThrow(/row-level security/);
    await expect(as(db, FREMD_ELTERN, buchen(FREMD_ELTERN, SITTER))).rejects.toThrow(/row-level security/);
    const rows = await as(db, ELTERN, "SELECT ergebnis FROM public.meine_kennenlernen()");
    expect(rows.rows).toEqual([{ ergebnis: "passt" }]);
  });

  it("nach einem Nein bleibt die Buchung zu, beide sehen neutral passt_nicht, kein neues Kennenlernen", async () => {
    const res = await as(db, FREMD_ELTERN, "SELECT public.kennenlernen_anfragen($1, $2) AS id", [SITTER, morgen()]);
    const k2 = res.rows[0].id as string;
    await as(db, SITTER_USER, "SELECT public.kennenlernen_antworten($1, 'annehmen')", [k2]);
    await terminVorbei(k2);
    await as(db, SITTER_USER, "SELECT public.kennenlernen_passt($1, false)", [k2]);
    await as(db, FREMD_ELTERN, "SELECT public.kennenlernen_passt($1, true)", [k2]);
    await expect(as(db, FREMD_ELTERN, buchen(FREMD_ELTERN, SITTER))).rejects.toThrow(/row-level security/);
    const eltern = await as(db, FREMD_ELTERN, "SELECT ergebnis, meine_antwort FROM public.meine_kennenlernen()");
    expect(eltern.rows).toEqual([{ ergebnis: "passt_nicht", meine_antwort: true }]);
    await expect(
      as(db, FREMD_ELTERN, "SELECT public.kennenlernen_anfragen($1, $2)", [SITTER, morgen()]),
    ).rejects.toThrow(/already exists/);
  });

  it("nach einer Absage vor dem Termin darf die Familie neu anfragen", async () => {
    const res = await as(db, ELTERN, "SELECT public.kennenlernen_anfragen($1, $2) AS id", [FREMD_SITTER, morgen()]);
    const k3 = res.rows[0].id as string;
    await as(db, FREMD_SITTER_USER, "SELECT public.kennenlernen_antworten($1, 'absagen')", [k3]);
    const neu = await as(db, ELTERN, "SELECT public.kennenlernen_anfragen($1, $2) AS id", [FREMD_SITTER, uebermorgen()]);
    expect(neu.rows[0].id).toBe(k3);
  });

  it("anon kommt an nichts heran, Fremde sehen keine fremden Kennenlernen", async () => {
    await expect(as(db, null, "SELECT * FROM public.meine_kennenlernen()")).rejects.toThrow(/permission denied/);
    await expect(
      as(db, null, "SELECT public.kennenlernen_anfragen($1, $2)", [SITTER, morgen()]),
    ).rejects.toThrow(/permission denied/);
    const fremd = await as(db, FREMD_SITTER_USER, "SELECT sitter_profile_id FROM public.meine_kennenlernen()");
    expect(fremd.rows.every((r) => r.sitter_profile_id === FREMD_SITTER)).toBe(true);
    const frage = await as(db, FREMD_SITTER_USER, "SELECT public.kennenlernen_frei($1, $2) AS frei", [ELTERN, SITTER]);
    expect(frage.rows[0].frei).toBe(false);
  });

  it("Rollback stellt den alten Stand her", async () => {
    await db.exec(readFileSync(resolve(ROLLBACK), "utf8"));
    await expect(as(db, FREMD_ELTERN, buchen(FREMD_ELTERN, FREMD_SITTER))).resolves.toBeDefined();
  });
});
