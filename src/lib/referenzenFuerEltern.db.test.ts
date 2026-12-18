import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";

// Eingesehene Referenzen für Eltern. Testdaten, keine echten Personen.
const MIGRATION = "supabase/migrations/20261218000100_referenzen_fuer_eltern.sql";
const ROLLBACK = "supabase/rollbacks/20261218000100_rollback.sql";

const PARENT = "00000000-0000-4000-8000-000000000001";
const SITTER = "00000000-0000-4000-8000-000000000201";
const OTHER_SITTER = "00000000-0000-4000-8000-000000000202";

async function run(db: PGlite, role: "anon" | "authenticated", userId: string | null, sql: string) {
  await db.exec("BEGIN");
  try {
    await db.exec(`
      SELECT set_config('request.jwt.claim.sub', '${userId ?? ""}', true);
      SET LOCAL ROLE ${role};
    `);
    const result = await db.query<Record<string, unknown>>(sql);
    await db.exec("ROLLBACK");
    return result;
  } catch (error) {
    await db.exec("ROLLBACK");
    throw error;
  }
}

const call = `SELECT bezeichnung, eingesehen_am::date::text AS am FROM public.get_sitter_referenzen('${SITTER}')`;

describe("Referenzen für Eltern", () => {
  let db: PGlite;

  beforeAll(async () => {
    db = new PGlite();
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
      -- Vereinfachte Tabelle mit den Spalten wie live. RLS an, keine Policy für Eltern.
      CREATE TABLE public.sitter_verifications (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        sitter_profile_id uuid NOT NULL,
        full_name text,
        qualification_type text,
        status text NOT NULL DEFAULT 'ai_checked',
        admin_notes text,
        verified_at timestamptz,
        skills_summary text,
        verification_source text NOT NULL DEFAULT 'formal'
      );
      ALTER TABLE public.sitter_verifications ENABLE ROW LEVEL SECURITY;
      GRANT SELECT ON public.sitter_verifications TO anon, authenticated;
      INSERT INTO public.sitter_verifications
        (sitter_profile_id, full_name, qualification_type, status, admin_notes, verified_at, skills_summary, verification_source)
      VALUES
        ('${SITTER}', '[TEST] Referenzgeber', NULL, 'admin_confirmed', '[TEST] interne Notiz', '2026-11-02', 'Autismus, Nachtbetreuung', 'referenz'),
        ('${SITTER}', '[TEST] Zweite', 'Kita', 'admin_confirmed', NULL, '2026-10-01', NULL, 'referenz'),
        ('${SITTER}', '[TEST] Offen', NULL, 'ai_checked', NULL, NULL, 'Epilepsie', 'referenz'),
        ('${SITTER}', '[TEST] Formal', 'Heilerziehungspflege', 'admin_confirmed', NULL, '2026-09-01', NULL, 'formal'),
        ('${OTHER_SITTER}', '[TEST] Andere', NULL, 'admin_confirmed', NULL, '2026-09-01', 'Down-Syndrom', 'referenz');
    `);
  });

  it("vorher: Eltern sehen in der Tabelle keine Referenzen", async () => {
    const res = await run(db, "authenticated", PARENT, "SELECT id FROM public.sitter_verifications");
    expect(res.rows).toHaveLength(0);
  });

  it("nachher: Eltern sehen nur eingesehene Referenzen dieses Sitters, ohne Namen oder Notizen", async () => {
    const migration = readFileSync(resolve(MIGRATION), "utf8");
    await db.exec(migration);
    await db.exec(migration);

    const res = await run(db, "authenticated", PARENT, call);
    expect(res.rows).toEqual([
      { bezeichnung: "Autismus", am: "2026-11-02" },
      { bezeichnung: "Kita", am: "2026-10-01" },
    ]);
    expect(res.fields.map((f) => f.name)).toEqual(["bezeichnung", "am"]);
  });

  it("die Funktion gibt keine weiteren Spalten zurück", async () => {
    const res = await run(db, "authenticated", PARENT, `SELECT * FROM public.get_sitter_referenzen('${SITTER}')`);
    expect(res.fields.map((f) => f.name)).toEqual(["bezeichnung", "eingesehen_am"]);
  });

  it("ohne Login kein Zugriff", async () => {
    await expect(run(db, "anon", null, call)).rejects.toThrow(/permission denied/);
  });

  it("die Tabelle selbst bleibt für Eltern gesperrt", async () => {
    const res = await run(db, "authenticated", PARENT, "SELECT id FROM public.sitter_verifications");
    expect(res.rows).toHaveLength(0);
  });

  it("Rollback entfernt die Funktion", async () => {
    await db.exec(readFileSync(resolve(ROLLBACK), "utf8"));
    await expect(run(db, "authenticated", PARENT, call)).rejects.toThrow(/does not exist/);
  });
});
