import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { beforeEach, describe, expect, it } from "vitest";

// #63 (F1, keine Paywall vor dem Kontakt): Chat ist ohne Pionier-, Premium- oder
// Bezahlstatus nutzbar. Laeuft gegen die echten Policies aus der Chat-Migration
// und den Sperr-Trigger aus 0100. Gesperrte Konten bleiben gesperrt.

const PARENT = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const SITTER = "11111111-1111-4111-8111-111111111111";
const BLOCKED = "33333333-3333-4333-8333-333333333333";
const OUTSIDER = "55555555-5555-4555-8555-555555555555";

const MIGRATIONS = "supabase/migrations";
const read = (file: string) => readFileSync(resolve(MIGRATIONS, file), "utf8");

function slice(sql: string, from: string, to: string) {
  const start = sql.indexOf(from);
  const end = sql.indexOf(to, start);
  if (start < 0 || end < 0) throw new Error(`Abschnitt nicht gefunden: ${from}`);
  return sql.slice(start, end);
}

const mChat = read("20260404070512_e67f0a79-3f6e-498d-9423-48f103c856a7.sql");
const m0100 = read("20261216000100_protect_verification_profiles_bookings.sql");

async function setup() {
  const db = new PGlite();
  await db.exec(`
    CREATE ROLE authenticated NOLOGIN;
    CREATE SCHEMA IF NOT EXISTS auth;
    GRANT USAGE ON SCHEMA auth TO authenticated;
    CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid
    LANGUAGE sql STABLE AS $$
      SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
    $$;
    CREATE OR REPLACE FUNCTION auth.role() RETURNS text
    LANGUAGE sql STABLE AS $$
      SELECT nullif(current_setting('request.jwt.claim.role', true), '')
    $$;
    CREATE TYPE public.app_role AS ENUM ('admin', 'eltern', 'fachkraft');
    CREATE OR REPLACE FUNCTION public.is_admin(_user_id uuid) RETURNS boolean
    LANGUAGE sql STABLE AS $$ SELECT false $$;
    CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role) RETURNS boolean
    LANGUAGE sql STABLE AS $$ SELECT false $$;
    -- Spalten wie live: Pionier- und Abrechnungsstatus sind da, duerfen aber nichts sperren.
    CREATE TABLE public.profiles (
      user_id uuid PRIMARY KEY,
      is_blocked boolean NOT NULL DEFAULT false,
      is_pioneer boolean NOT NULL DEFAULT true,
      billing_status text NOT NULL DEFAULT 'pioneer_free'
    );
  `);
  await db.exec(slice(mChat, "-- Conversations table", "-- Enable realtime"));
  await db.exec(slice(m0100, "CREATE OR REPLACE FUNCTION public.is_trusted_db_actor", "-- ---------------------------------------------------------------------------\n-- K1"));
  await db.exec(slice(m0100, "CREATE OR REPLACE FUNCTION public.actor_is_blocked", "-- Nicht per RPC aufrufbar."));
  await db.exec(`
    GRANT USAGE ON SCHEMA public TO authenticated;
    GRANT SELECT, INSERT, UPDATE ON public.conversations, public.messages TO authenticated;
    -- Neuer Sitter ohne Zusatzstatus: kein Pionier, nichts bezahlt.
    INSERT INTO public.profiles (user_id, is_pioneer, billing_status) VALUES
      ('${PARENT}', false, 'none'),
      ('${SITTER}', false, 'none'),
      ('${OUTSIDER}', false, 'none');
    INSERT INTO public.profiles (user_id, is_blocked) VALUES ('${BLOCKED}', true);
  `);
  return db;
}

// Simuliert einen API-Aufruf: Rolle authenticated, RLS greift.
async function as(db: PGlite, sub: string, sql: string) {
  await db.exec("BEGIN");
  try {
    await db.exec(`
      SELECT set_config('request.jwt.claim.role', 'authenticated', true);
      SELECT set_config('request.jwt.claim.sub', '${sub}', true);
      SET LOCAL ROLE authenticated;
      ${sql}
    `);
    await db.exec("COMMIT");
  } catch (error) {
    await db.exec("ROLLBACK");
    throw error;
  }
}

async function countMessages(db: PGlite) {
  const res = await db.query<{ n: number }>("SELECT count(*)::int AS n FROM public.messages");
  return res.rows[0].n;
}

describe("Chat ohne Sperre (#63, F1)", () => {
  let db: PGlite;

  beforeEach(async () => {
    db = await setup();
  }, 30_000);

  it("Familie schreibt einen neuen Sitter ohne Zusatzstatus an", async () => {
    await as(db, PARENT, `
      INSERT INTO public.conversations (parent_id, sitter_user_id) VALUES ('${PARENT}', '${SITTER}');
      INSERT INTO public.messages (conversation_id, sender_id, content)
        SELECT id, '${PARENT}', 'Hallo' FROM public.conversations;
    `);
    expect(await countMessages(db)).toBe(1);
  });

  it("neuer Sitter ohne Zusatzstatus legt ein Gespräch an und schreibt der Familie", async () => {
    await as(db, SITTER, `
      INSERT INTO public.conversations (parent_id, sitter_user_id) VALUES ('${PARENT}', '${SITTER}');
      INSERT INTO public.messages (conversation_id, sender_id, content)
        SELECT id, '${SITTER}', 'Hallo zurück' FROM public.conversations;
    `);
    expect(await countMessages(db)).toBe(1);
  });

  it("beide lesen und beantworten Nachrichten im selben Gespräch", async () => {
    await as(db, PARENT, `
      INSERT INTO public.conversations (parent_id, sitter_user_id) VALUES ('${PARENT}', '${SITTER}');
      INSERT INTO public.messages (conversation_id, sender_id, content)
        SELECT id, '${PARENT}', 'Frage' FROM public.conversations;
    `);
    await as(db, SITTER, `
      INSERT INTO public.messages (conversation_id, sender_id, content)
        SELECT id, '${SITTER}', 'Antwort' FROM public.conversations;
      UPDATE public.messages SET read_at = now() WHERE sender_id = '${PARENT}';
    `);
    await as(db, PARENT, `
      CREATE TEMP TABLE seen ON COMMIT DROP AS SELECT content FROM public.messages;
      DO $$ BEGIN
        IF (SELECT count(*) FROM seen) <> 2 THEN RAISE EXCEPTION 'Familie sieht nicht beide Nachrichten'; END IF;
      END $$;
    `);
    const read = await db.query<{ n: number }>("SELECT count(*)::int AS n FROM public.messages WHERE read_at IS NOT NULL");
    expect(read.rows[0].n).toBe(1);
  });

  it("RLS greift im Test: Fremde schreiben nicht in ein fremdes Gespräch", async () => {
    await as(db, PARENT, `INSERT INTO public.conversations (parent_id, sitter_user_id) VALUES ('${PARENT}', '${SITTER}');`);
    const conv = await db.query<{ id: string }>("SELECT id FROM public.conversations");
    await expect(
      as(db, OUTSIDER, `INSERT INTO public.messages (conversation_id, sender_id, content) VALUES ('${conv.rows[0].id}', '${OUTSIDER}', 'x');`),
    ).rejects.toThrow(/row-level security/);
  });

  it("gesperrte Konten bleiben gesperrt (einzige Sperre)", async () => {
    await expect(
      as(db, BLOCKED, `INSERT INTO public.conversations (parent_id, sitter_user_id) VALUES ('${BLOCKED}', '${SITTER}');`),
    ).rejects.toThrow(/Gesperrte Konten/);
  });

  it("keine Chat-Policy und kein Chat-Trigger fragt Pionier-, Premium- oder Bezahlstatus ab", () => {
    const forbidden = /billing_status|is_pioneer|pioneer_status|premium|subscription|abo_/i;
    const hits: string[] = [];
    for (const file of readdirSync(resolve(MIGRATIONS)).filter((f) => f.endsWith(".sql"))) {
      const sql = read(file);
      const statements = sql.split(/;\s*\n/);
      for (const stmt of statements) {
        const touchesChat = /ON\s+public\.(messages|conversations)\b/i.test(stmt);
        const isGate = /CREATE\s+POLICY|ALTER\s+POLICY|CREATE\s+TRIGGER/i.test(stmt);
        if (touchesChat && isGate && forbidden.test(stmt)) hits.push(file);
      }
    }
    // Die Trigger-Funktion auf messages/conversations pruefen wir ebenfalls.
    const blockFn = slice(m0100, "CREATE OR REPLACE FUNCTION public.actor_is_blocked", "DROP TRIGGER IF EXISTS trg_reject_message_when_blocked");
    expect(forbidden.test(blockFn)).toBe(false);
    expect(hits).toEqual([]);
  });
});
