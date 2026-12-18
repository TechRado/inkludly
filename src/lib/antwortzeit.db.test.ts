import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";

// Antwortzeit auf dem Sitter-Profil (F4). Testdaten, keine echten Personen.
const MIGRATION = "supabase/migrations/20261218000700_antwortzeit.sql";
const ROLLBACK = "supabase/rollbacks/20261218000700_rollback.sql";

const ELTERN = "11111111-1111-4111-8111-111111111111";
const sitter = (i: number) => ({
  user: `2000000${i}-0000-4000-8000-000000000000`,
  profile: `3000000${i}-0000-4000-8000-000000000000`,
  sp: `4000000${i}-0000-4000-8000-000000000000`,
});
const SCHNELL = sitter(1); // 4 Erstnachrichten: 2 h, 3 h, 5 h, keine Antwort
const SCHWEIGT = sitter(2); // 3 Erstnachrichten, nur eine beantwortet
const WENIG = sitter(3); // 2 Erstnachrichten
const ALLE = [SCHNELL, SCHWEIGT, WENIG];

async function abfrage(db: PGlite, role: "anon" | "authenticated", sp: string) {
  await db.exec("BEGIN");
  try {
    await db.exec(`
      SELECT set_config('request.jwt.claim.sub', '${role === "authenticated" ? ELTERN : ""}', true);
      SET LOCAL ROLE ${role};
    `);
    const res = await db.query<{ erstnachrichten: number; median_stunden: string | null }>(
      `SELECT * FROM public.sitter_antwortzeit('${sp}')`,
    );
    await db.exec("ROLLBACK");
    return res.rows[0];
  } catch (error) {
    await db.exec("ROLLBACK");
    throw error;
  }
}

describe("Antwortzeit (F4)", () => {
  let db: PGlite;
  let n = 0;

  async function gespraech(s: { user: string }, start: string, antwortNachStunden: number | null, sitterZuerst = false) {
    n += 1;
    const conv = `50000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
    await db.exec(`INSERT INTO public.conversations VALUES ('${conv}', '${ELTERN}', '${s.user}')`);
    const erster = sitterZuerst ? s.user : ELTERN;
    await db.exec(
      `INSERT INTO public.messages (conversation_id, sender_id, content, created_at) VALUES ('${conv}', '${erster}', '[TEST]', ${start})`,
    );
    if (antwortNachStunden !== null) {
      const zweiter = sitterZuerst ? ELTERN : s.user;
      await db.exec(
        `INSERT INTO public.messages (conversation_id, sender_id, content, created_at)
         VALUES ('${conv}', '${zweiter}', '[TEST]', ${start} + interval '${antwortNachStunden} hours')`,
      );
    }
  }

  beforeAll(async () => {
    db = new PGlite();
    await db.exec(`
      CREATE ROLE anon NOINHERIT;
      CREATE ROLE authenticated NOINHERIT;
      CREATE SCHEMA IF NOT EXISTS auth;
      GRANT USAGE ON SCHEMA auth, public TO anon, authenticated;
      CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid
      LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
      CREATE TABLE public.profiles (id uuid PRIMARY KEY, user_id uuid NOT NULL);
      CREATE TABLE public.sitter_profiles (id uuid PRIMARY KEY, profile_id uuid NOT NULL);
      CREATE TABLE public.conversations (id uuid PRIMARY KEY, parent_id uuid NOT NULL, sitter_user_id uuid NOT NULL);
      CREATE TABLE public.messages (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(), conversation_id uuid NOT NULL,
        sender_id uuid NOT NULL, content text NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
      );
      ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
      ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;
    `);
    for (const s of ALLE) {
      await db.exec(`
        INSERT INTO public.profiles VALUES ('${s.profile}', '${s.user}');
        INSERT INTO public.sitter_profiles VALUES ('${s.sp}', '${s.profile}');
      `);
    }
    const vor = (tage: number) => `(now() - interval '${tage} days')`;
    await gespraech(SCHNELL, vor(10), 2);
    await gespraech(SCHNELL, vor(20), 3);
    await gespraech(SCHNELL, vor(30), 5);
    await gespraech(SCHNELL, vor(40), null);
    // Zählt nicht: Sitter schrieb zuerst, und ein Gespräch älter als 90 Tage.
    await gespraech(SCHNELL, vor(5), 100, true);
    await gespraech(SCHNELL, vor(120), null);

    await gespraech(SCHWEIGT, vor(10), 1);
    await gespraech(SCHWEIGT, vor(11), null);
    await gespraech(SCHWEIGT, vor(12), null);

    await gespraech(WENIG, vor(10), 1);
    await gespraech(WENIG, vor(11), 1);

    const sql = readFileSync(resolve(MIGRATION), "utf8");
    await db.exec(sql);
    await db.exec(sql);
  });

  it("Median über alle Erstnachrichten, unbeantwortete zählen mit", async () => {
    const r = await abfrage(db, "authenticated", SCHNELL.sp);
    expect(r.erstnachrichten).toBe(4);
    // 2, 3, 5, unendlich: Median 4 Stunden.
    expect(Number(r.median_stunden)).toBe(4);
  });

  it("kein Wert, wenn mehr als die Hälfte unbeantwortet ist", async () => {
    const r = await abfrage(db, "authenticated", SCHWEIGT.sp);
    expect(r.erstnachrichten).toBe(3);
    expect(r.median_stunden).toBeNull();
  });

  it("kein Wert unter 3 Erstnachrichten", async () => {
    const r = await abfrage(db, "authenticated", WENIG.sp);
    expect(r.erstnachrichten).toBe(2);
    expect(r.median_stunden).toBeNull();
  });

  it("Eltern lesen keine Nachrichten fremder Gespräche, nur die Zahl", async () => {
    await db.exec("BEGIN");
    await db.exec(`SELECT set_config('request.jwt.claim.sub', '${ELTERN}', true); SET LOCAL ROLE authenticated;`);
    await expect(db.query("SELECT content FROM public.messages")).rejects.toThrow(/permission denied/);
    await db.exec("ROLLBACK");
  });

  it("ohne Login kein Zugriff", async () => {
    await expect(abfrage(db, "anon", SCHNELL.sp)).rejects.toThrow(/permission denied/);
  });

  it("Rollback entfernt die Funktion", async () => {
    await db.exec(readFileSync(resolve(ROLLBACK), "utf8"));
    await expect(abfrage(db, "authenticated", SCHNELL.sp)).rejects.toThrow(/does not exist/);
  });
});
