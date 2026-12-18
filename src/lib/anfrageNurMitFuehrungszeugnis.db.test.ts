import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";

// Buchungsanfrage nur an Sitter mit eingesehenem Führungszeugnis (F3).
// Testdaten, keine echten Personen.
const ELTERN = "11111111-1111-4111-8111-111111111111";
const MIT_FZ = "22222222-0000-4000-8000-000000000001";
const OHNE_FZ = "22222222-0000-4000-8000-000000000002";
const ABGELAUFEN = "22222222-0000-4000-8000-000000000003";

const read = (p: string) => readFileSync(resolve(p), "utf8");
function slice(sql: string, from: string, to: string) {
  const start = sql.indexOf(from);
  const end = sql.indexOf(to, start);
  if (start < 0 || end < 0) throw new Error(`Abschnitt nicht gefunden: ${from}`);
  return sql.slice(start, end);
}
const m0200 = read("supabase/migrations/20261216000200_verify_certificate_no_auto_verify.sql");
const m0600 = read("supabase/migrations/20261216000600_fuehrungszeugnis_sighting.sql");
const MIGRATION = read("supabase/migrations/20261218000600_anfrage_nur_mit_fuehrungszeugnis.sql");
const ROLLBACK = read("supabase/rollbacks/20261218000600_rollback.sql");

async function alsRolle(db: PGlite, role: "authenticated" | "service_role", sql: string) {
  await db.exec("BEGIN");
  try {
    await db.exec(`
      SELECT set_config('request.jwt.claim.role', '${role}', true);
      SELECT set_config('request.jwt.claim.sub', '${role === "authenticated" ? ELTERN : ""}', true);
    `);
    await db.exec(sql);
    await db.exec("ROLLBACK");
  } catch (error) {
    await db.exec("ROLLBACK");
    throw error;
  }
}

const anfrage = (sitter: string) =>
  `INSERT INTO public.bookings (parent_id, sitter_profile_id) VALUES ('${ELTERN}', '${sitter}')`;

describe("Anfrage nur mit eingesehenem Führungszeugnis", () => {
  let db: PGlite;

  beforeAll(async () => {
    db = new PGlite();
    await db.exec(`
      CREATE SCHEMA IF NOT EXISTS auth;
      CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid
      LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
      CREATE OR REPLACE FUNCTION auth.role() RETURNS text
      LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('request.jwt.claim.role', true), '') $$;
      CREATE TABLE public.fuehrungszeugnis_sightings (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(), sitter_profile_id uuid NOT NULL,
        viewed_at date NOT NULL, valid_until date NOT NULL
      );
      CREATE TABLE public.bookings (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(), parent_id uuid NOT NULL, sitter_profile_id uuid NOT NULL
      );
      INSERT INTO public.fuehrungszeugnis_sightings (sitter_profile_id, viewed_at, valid_until) VALUES
        ('${MIT_FZ}', CURRENT_DATE - 10, CURRENT_DATE + 300),
        ('${ABGELAUFEN}', CURRENT_DATE - 900, CURRENT_DATE - 1);
    `);
    await db.exec(slice(m0200, "CREATE OR REPLACE FUNCTION public.is_db_migration_actor", "CREATE OR REPLACE FUNCTION public.block_function_profile_verification"));
    await db.exec(slice(m0600, "CREATE OR REPLACE FUNCTION public.sitter_fuehrungszeugnis_current", "CREATE OR REPLACE FUNCTION public.sitter_verification_ranking_points"));
  });

  it("vorher: Anfrage an Sitter ohne Führungszeugnis geht durch (Befund)", async () => {
    await expect(alsRolle(db, "authenticated", anfrage(OHNE_FZ))).resolves.toBeUndefined();
  });

  it("Migration läuft zweimal ohne Fehler", async () => {
    await db.exec(MIGRATION);
    await db.exec(MIGRATION);
  });

  it("nachher: mit gültigem Vermerk geht die Anfrage", async () => {
    await expect(alsRolle(db, "authenticated", anfrage(MIT_FZ))).resolves.toBeUndefined();
  });

  it("ohne Vermerk oder mit abgelaufenem Vermerk nicht, mit verständlicher Meldung", async () => {
    await expect(alsRolle(db, "authenticated", anfrage(OHNE_FZ))).rejects.toThrow(/Führungszeugnis eingesehen/);
    await expect(alsRolle(db, "authenticated", anfrage(ABGELAUFEN))).rejects.toThrow(/Führungszeugnis eingesehen/);
  });

  it("service_role und Migrationen sind ausgenommen", async () => {
    await expect(alsRolle(db, "service_role", anfrage(OHNE_FZ))).resolves.toBeUndefined();
    await db.exec(anfrage(OHNE_FZ));
  });

  it("Rollback entfernt die Regel", async () => {
    await db.exec(ROLLBACK);
    await expect(alsRolle(db, "authenticated", anfrage(OHNE_FZ))).resolves.toBeUndefined();
  });
});
