import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";

// Meldefunktion (F6). Testdaten, keine echten Personen.
const MIGRATION = "supabase/migrations/20261218000400_meldungen.sql";
const ROLLBACK = "supabase/rollbacks/20261218000400_rollback.sql";

const ELTERN = "00000000-0000-4000-8000-000000000001";
const SITTER = "00000000-0000-4000-8000-000000000002";
const FREMD = "00000000-0000-4000-8000-000000000003";
const ADMIN = "00000000-0000-4000-8000-000000000009";
const GESPRAECH = "00000000-0000-4000-8000-000000000101";

async function as(db: PGlite, userId: string | null, sql: string, role = "authenticated") {
  await db.exec("BEGIN");
  try {
    await db.exec(`
      SELECT set_config('request.jwt.claim.sub', '${userId ?? ""}', true);
      SET LOCAL ROLE ${role};
    `);
    const result = await db.query<Record<string, unknown>>(sql);
    await db.exec("COMMIT");
    return result;
  } catch (error) {
    await db.exec("ROLLBACK");
    throw error;
  }
}

const melden = (reported: string, context = "profil", reason = "verhalten", conv: string | null = null) =>
  `SELECT public.melden('${reported}', '${context}', '${reason}', '[TEST] Text', ${conv ? `'${conv}'` : "NULL"}) AS id`;

describe("Meldefunktion", () => {
  let db: PGlite;

  beforeAll(async () => {
    db = new PGlite();
    await db.exec(`
      CREATE ROLE anon NOINHERIT;
      CREATE ROLE authenticated NOINHERIT;
      CREATE ROLE service_role NOINHERIT;
      CREATE SCHEMA IF NOT EXISTS auth;
      GRANT USAGE ON SCHEMA auth TO anon, authenticated;
      GRANT USAGE ON SCHEMA public TO anon, authenticated;
      CREATE TABLE auth.users (id uuid PRIMARY KEY);
      CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid
      LANGUAGE sql STABLE AS $$
        SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
      $$;
      CREATE OR REPLACE FUNCTION public.is_admin(_user_id uuid) RETURNS boolean
      LANGUAGE sql STABLE AS $$ SELECT _user_id = '${ADMIN}'::uuid $$;
      GRANT EXECUTE ON FUNCTION public.is_admin(uuid) TO authenticated;
      CREATE TABLE public.conversations (
        id uuid PRIMARY KEY, parent_id uuid NOT NULL, sitter_user_id uuid NOT NULL
      );
      INSERT INTO auth.users VALUES ('${ELTERN}'), ('${SITTER}'), ('${FREMD}'), ('${ADMIN}');
      INSERT INTO public.conversations VALUES ('${GESPRAECH}', '${ELTERN}', '${SITTER}');
    `);
    const sql = readFileSync(resolve(MIGRATION), "utf8");
    await db.exec(sql);
    await db.exec(sql);
  });

  it("Eltern melden ein Sitter-Profil und sehen ihre Meldung", async () => {
    const res = await as(db, ELTERN, melden(SITTER));
    expect(res.rows[0].id).toBeTruthy();
    const eigene = await as(db, ELTERN, "SELECT reason, status, details FROM public.reports");
    expect(eigene.rows).toEqual([{ reason: "verhalten", status: "offen", details: "[TEST] Text" }]);
  });

  it("andere Nutzer und die gemeldete Person sehen die Meldung nicht", async () => {
    expect((await as(db, SITTER, "SELECT id FROM public.reports")).rows).toHaveLength(0);
    expect((await as(db, FREMD, "SELECT id FROM public.reports")).rows).toHaveLength(0);
  });

  it("Admin sieht alle Meldungen und vermerkt sie als erledigt", async () => {
    const alle = await as(db, ADMIN, "SELECT id FROM public.reports");
    expect(alle.rows).toHaveLength(1);
    await as(db, ADMIN, `SELECT public.meldung_erledigen('${alle.rows[0].id}')`);
    const nachher = await as(db, ELTERN, "SELECT status FROM public.reports");
    expect(nachher.rows[0].status).toBe("erledigt");
  });

  it("nur Admins erledigen Meldungen", async () => {
    const res = await as(db, ADMIN, "SELECT id FROM public.reports");
    await expect(as(db, ELTERN, `SELECT public.meldung_erledigen('${res.rows[0].id}')`)).rejects.toThrow(
      /Nur für Admins/,
    );
  });

  it("im Chat nur, wenn beide am Gespräch beteiligt sind", async () => {
    const ok = await as(db, SITTER, melden(ELTERN, "chat", "belaestigung", GESPRAECH));
    expect(ok.rows[0].id).toBeTruthy();
    await expect(as(db, FREMD, melden(ELTERN, "chat", "belaestigung", GESPRAECH))).rejects.toThrow(
      /Gespräch nicht gefunden/,
    );
    await expect(as(db, ELTERN, melden(SITTER, "chat", "verhalten", null))).rejects.toThrow(/Gespräch nicht gefunden/);
  });

  it("sich selbst melden, unbekannte Gründe und Schreiben direkt in die Tabelle gehen nicht", async () => {
    await expect(as(db, ELTERN, melden(ELTERN))).rejects.toThrow(/nicht möglich/);
    await expect(as(db, ELTERN, melden(SITTER, "profil", "egal"))).rejects.toThrow(/check constraint/);
    await expect(
      as(db, ELTERN, `INSERT INTO public.reports (reporter_id, reported_user_id, context, reason) VALUES ('${ELTERN}', '${SITTER}', 'profil', 'verhalten')`),
    ).rejects.toThrow(/permission denied/);
    await expect(as(db, ELTERN, "UPDATE public.reports SET status = 'erledigt'")).rejects.toThrow(/permission denied/);
  });

  it("ohne Login kein Melden", async () => {
    await expect(as(db, null, melden(SITTER), "anon")).rejects.toThrow(/permission denied/);
  });

  it("höchstens 10 Meldungen am Tag", async () => {
    for (let i = 0; i < 9; i++) await as(db, FREMD, melden(SITTER));
    await as(db, FREMD, melden(SITTER));
    await expect(as(db, FREMD, melden(SITTER))).rejects.toThrow(/Zu viele Meldungen/);
  });

  it("Rollback entfernt Tabelle und Funktionen", async () => {
    await db.exec(readFileSync(resolve(ROLLBACK), "utf8"));
    const res = await db.query<{ t: string | null }>("SELECT to_regclass('public.reports')::text AS t");
    expect(res.rows[0].t).toBeNull();
  });
});
