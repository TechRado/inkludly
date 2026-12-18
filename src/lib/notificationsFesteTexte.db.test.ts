import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";

// #116: Benachrichtigungen an andere nur mit festen Texten. Testdaten, keine echten Personen.
const MIGRATION = "supabase/migrations/20261217001000_notifications_feste_texte.sql";
const ROLLBACK = "supabase/rollbacks/20261217001000_rollback.sql";

const PARENT = "00000000-0000-4000-8000-000000000001";
const SITTER_USER = "00000000-0000-4000-8000-000000000002";
const STRANGER = "00000000-0000-4000-8000-000000000003";
const SITTER_PROFILE = "00000000-0000-4000-8000-000000000102";
const SITTER = "00000000-0000-4000-8000-000000000202";
const BOOKING = "00000000-0000-4000-8000-000000000301";
const PENDING = "00000000-0000-4000-8000-000000000302";

async function as(db: PGlite, userId: string | null, sql: string, keep = false) {
  await db.exec("BEGIN");
  try {
    await db.exec(`
      SELECT set_config('request.jwt.claim.sub', '${userId ?? ""}', true);
      SET LOCAL ROLE ${userId ? "authenticated" : "anon"};
    `);
    const result = await db.query<Record<string, unknown>>(sql);
    await db.exec(keep ? "COMMIT" : "ROLLBACK");
    return result;
  } catch (error) {
    await db.exec("ROLLBACK");
    throw error;
  }
}

const phishing = `INSERT INTO public.notifications (user_id, title, body, link)
  VALUES ('${PARENT}', 'Konto gesperrt', 'Bitte hier anmelden', 'https://example.org/login')`;

describe("notifications nur feste Texte (#116)", () => {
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
      ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated;
      CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid
      LANGUAGE sql STABLE AS $$
        SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
      $$;
      CREATE TYPE public.booking_status AS ENUM ('pending', 'confirmed', 'rejected');
      CREATE TABLE public.profiles (id uuid PRIMARY KEY, user_id uuid NOT NULL);
      CREATE TABLE public.sitter_profiles (id uuid PRIMARY KEY, profile_id uuid NOT NULL);
      CREATE TABLE public.conversations (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), parent_id uuid, sitter_user_id uuid);
      CREATE TABLE public.bookings (
        id uuid PRIMARY KEY, parent_id uuid NOT NULL, sitter_profile_id uuid NOT NULL,
        day_of_week integer NOT NULL, start_time time NOT NULL, end_time time NOT NULL,
        status public.booking_status NOT NULL DEFAULT 'pending', response_note text DEFAULT ''
      );
      CREATE TABLE public.notifications (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL, title text NOT NULL,
        body text NOT NULL, link text, read_at timestamptz, created_at timestamptz NOT NULL DEFAULT now()
      );
      ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
      CREATE POLICY "Users can read own notifications" ON public.notifications FOR SELECT TO authenticated
        USING (user_id = auth.uid());
      INSERT INTO public.profiles VALUES ('${SITTER_PROFILE}', '${SITTER_USER}');
      INSERT INTO public.sitter_profiles VALUES ('${SITTER}', '${SITTER_PROFILE}');
      INSERT INTO public.conversations (parent_id, sitter_user_id) VALUES ('${PARENT}', '${SITTER_USER}');
      INSERT INTO public.bookings VALUES
        ('${BOOKING}', '${PARENT}', '${SITTER}', 0, '10:00', '12:00', 'confirmed', 'Bis Montag'),
        ('${PENDING}', '${PARENT}', '${SITTER}', 2, '09:00', '10:00', 'pending', '');
    `);
    // Alter Stand aus 20260513150255 (can_notify_user, Partner-Policy), ohne die übrigen Teile der Datei.
    const old = readFileSync(
      resolve("supabase/migrations/20260513150255_2590a2dc-03a3-4f3c-9879-b8248008e200.sql"),
      "utf8",
    );
    const start = old.indexOf("CREATE OR REPLACE FUNCTION public.can_notify_user");
    const end = old.indexOf("DROP POLICY IF EXISTS \"Avatar images are publicly accessible\"");
    await db.exec(old.slice(start, end));
  });

  it("vorher: Gesprächspartner schickt freien Text mit externem Link", async () => {
    await expect(as(db, SITTER_USER, phishing)).resolves.toBeDefined();
  });

  it("Migration läuft zweimal ohne Fehler", async () => {
    await db.exec(readFileSync(resolve(MIGRATION), "utf8"));
    await db.exec(readFileSync(resolve(MIGRATION), "utf8"));
  });

  it("nachher: kein direkter Insert für andere, eigener nur mit internem Link", async () => {
    await expect(as(db, SITTER_USER, phishing)).rejects.toThrow(/row-level security/);
    const own = (link: string) => `INSERT INTO public.notifications (user_id, title, body, link)
      VALUES ('${SITTER_USER}', 'Einsatz-Erinnerung', 'Text', '${link}')`;
    await expect(as(db, SITTER_USER, own(`/dashboard#booking-${BOOKING}`))).resolves.toBeDefined();
    await expect(as(db, SITTER_USER, own("https://example.org"))).rejects.toThrow(/row-level security/);
    await expect(as(db, SITTER_USER, own("//example.org"))).rejects.toThrow(/row-level security/);
  });

  it("nachher: Sitter der Buchung schickt festen Text, nur einmal", async () => {
    await as(db, SITTER_USER, `SELECT public.notify_booking_response('${BOOKING}')`, true);
    await as(db, SITTER_USER, `SELECT public.notify_booking_response('${BOOKING}')`, true);
    const rows = await db.query<{ title: string; body: string; link: string }>(
      `SELECT title, body, link FROM public.notifications WHERE user_id = '${PARENT}'`,
    );
    expect(rows.rows).toEqual([
      {
        title: "Buchungsanfrage angenommen",
        body: "Eure Anfrage für Mo, 10:00–12:00 Uhr wurde angenommen. Die Nachricht dazu steht bei euren Buchungen.",
        link: "/buchungen",
      },
    ]);
    expect(rows.rows[0].body).not.toContain("Bis Montag");
  });

  it("nachher: Fremde, Eltern, anon und offene Anfragen werden abgewiesen", async () => {
    const call = (id: string) => `SELECT public.notify_booking_response('${id}')`;
    await expect(as(db, STRANGER, call(BOOKING))).rejects.toThrow(/Not authorized/);
    await expect(as(db, PARENT, call(BOOKING))).rejects.toThrow(/Not authorized/);
    await expect(as(db, null, call(BOOKING))).rejects.toThrow(/permission denied/);
    await expect(as(db, SITTER_USER, call(PENDING))).rejects.toThrow(/not answered/);
  });

  it("Rollback stellt den alten Stand her", async () => {
    await db.exec(readFileSync(resolve(ROLLBACK), "utf8"));
    await expect(as(db, SITTER_USER, phishing)).resolves.toBeDefined();
  });
});
