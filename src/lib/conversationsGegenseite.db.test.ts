import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";

// #115: Gespräch nur mit passender Gegenseite. Testdaten, keine echten Personen.
const MIGRATION = "supabase/migrations/20261217000300_conversations_gegenseite_pruefen.sql";
const ROLLBACK = "supabase/rollbacks/20261217000300_rollback.sql";

const u = (i: number) => `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`;
const PARENT = u(1);
const OTHER_PARENT = u(2);
const SITTER = u(3);
const SITTER_NO_BOOKING = u(4);
const STRANGER = u(5);

async function as(db: PGlite, userId: string, sql: string) {
  await db.exec("BEGIN");
  try {
    await db.exec(`
      SELECT set_config('request.jwt.claim.sub', '${userId}', true);
      SET LOCAL ROLE authenticated;
    `);
    const result = await db.query(sql);
    await db.exec("ROLLBACK");
    return result;
  } catch (error) {
    await db.exec("ROLLBACK");
    throw error;
  }
}

const create = (parent: string, sitter: string) =>
  `INSERT INTO public.conversations (parent_id, sitter_user_id) VALUES ('${parent}', '${sitter}')`;

describe("conversations: Gegenseite prüfen (#115)", () => {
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
      CREATE TABLE public.profiles (id uuid PRIMARY KEY, user_id uuid NOT NULL);
      CREATE TABLE public.sitter_profiles (id uuid PRIMARY KEY, profile_id uuid NOT NULL REFERENCES public.profiles(id));
      CREATE TABLE public.bookings (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), parent_id uuid NOT NULL, sitter_profile_id uuid NOT NULL);
      -- Andere Tabellen sind für Clients per RLS gesperrt. Die Prüffunktion
      -- muss trotzdem lesen können (SECURITY DEFINER).
      ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
      ALTER TABLE public.sitter_profiles ENABLE ROW LEVEL SECURITY;
      ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;

      INSERT INTO public.profiles VALUES
        ('${u(101)}', '${PARENT}'), ('${u(102)}', '${OTHER_PARENT}'),
        ('${u(103)}', '${SITTER}'), ('${u(104)}', '${SITTER_NO_BOOKING}'), ('${u(105)}', '${STRANGER}');
      INSERT INTO public.sitter_profiles VALUES ('${u(203)}', '${u(103)}'), ('${u(204)}', '${u(104)}');
      INSERT INTO public.bookings (parent_id, sitter_profile_id) VALUES ('${PARENT}', '${u(203)}');
    `);
    // Tabelle und Policies wie in 20260404070512.
    await db.exec(`
      CREATE TABLE public.conversations (
        id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
        parent_id uuid NOT NULL,
        sitter_user_id uuid NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        UNIQUE (parent_id, sitter_user_id)
      );
      ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;
      GRANT SELECT, INSERT ON public.conversations TO authenticated;
      CREATE POLICY "Users can view own conversations" ON public.conversations FOR SELECT
        USING (auth.uid() = parent_id OR auth.uid() = sitter_user_id);
      CREATE POLICY "Users can create conversations" ON public.conversations FOR INSERT
        WITH CHECK (auth.uid() = parent_id OR auth.uid() = sitter_user_id);
    `);
  });

  it("vorher: Fremde legen Gespräche mit beliebigen Konten an", async () => {
    await expect(as(db, STRANGER, create(STRANGER, OTHER_PARENT))).resolves.toBeDefined();
  });

  describe("nach der Migration", () => {
    beforeAll(async () => {
      const migration = readFileSync(resolve(MIGRATION), "utf8");
      await db.exec(migration);
      // Zweiter Lauf ändert nichts und bricht nicht ab.
      await db.exec(migration);
    });

    it("Eltern schreiben einen Sitter an", async () => {
      await expect(as(db, PARENT, create(PARENT, SITTER))).resolves.toBeDefined();
      await expect(as(db, OTHER_PARENT, create(OTHER_PARENT, SITTER_NO_BOOKING))).resolves.toBeDefined();
    });

    it("Sitter schreibt Eltern mit Buchung an", async () => {
      await expect(as(db, SITTER, create(PARENT, SITTER))).resolves.toBeDefined();
    });

    it("Sitter ohne Buchung bei diesen Eltern: abgelehnt", async () => {
      await expect(as(db, SITTER, create(OTHER_PARENT, SITTER))).rejects.toThrow(/row-level security/);
      await expect(as(db, SITTER_NO_BOOKING, create(PARENT, SITTER_NO_BOOKING))).rejects.toThrow(
        /row-level security/,
      );
    });

    it("Gegenseite ohne Sitterprofil: abgelehnt", async () => {
      await expect(as(db, STRANGER, create(STRANGER, OTHER_PARENT))).rejects.toThrow(/row-level security/);
      await expect(as(db, PARENT, create(PARENT, STRANGER))).rejects.toThrow(/row-level security/);
    });

    it("Gespräch mit sich selbst: abgelehnt", async () => {
      await expect(as(db, SITTER, create(SITTER, SITTER))).rejects.toThrow(/row-level security/);
    });

    it("Gespräch für zwei andere Konten: abgelehnt", async () => {
      await expect(as(db, STRANGER, create(PARENT, SITTER))).rejects.toThrow(/row-level security/);
    });

    it("anon darf die Prüffunktion nicht aufrufen", async () => {
      const res = await db.query<{ ok: boolean }>(
        "SELECT has_function_privilege('anon', 'public.can_create_conversation(uuid, uuid)', 'EXECUTE') AS ok",
      );
      expect(res.rows[0].ok).toBe(false);
    });
  });

  it("Rollback stellt die alte Policy her", async () => {
    await db.exec(readFileSync(resolve(ROLLBACK), "utf8"));
    await expect(as(db, STRANGER, create(STRANGER, OTHER_PARENT))).resolves.toBeDefined();
  });
});
