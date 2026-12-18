import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";

// #90: TRUNCATE auf den Sichtvermerk-Tabellen entziehen. Testdaten, keine echten Personen.
const MIGRATION = "supabase/migrations/20261217001100_sightings_kein_truncate.sql";
const ROLLBACK = "supabase/rollbacks/20261217001100_rollback.sql";
const TABLES = ["fuehrungszeugnis_sightings", "sitter_nachweis_sightings"];

async function asRole(db: PGlite, role: string, sql: string) {
  await db.exec("BEGIN");
  try {
    await db.exec(`SET LOCAL ROLE ${role};`);
    return await db.query(sql);
  } finally {
    await db.exec("ROLLBACK");
  }
}

describe("Sichtvermerke ohne TRUNCATE (#90)", () => {
  let db: PGlite;

  beforeAll(async () => {
    db = new PGlite();
    // Wie bei Supabase: service_role hat volle Tabellenrechte, anon/authenticated nur das Nötigste.
    await db.exec(`
      CREATE ROLE anon NOINHERIT;
      CREATE ROLE authenticated NOINHERIT;
      CREATE ROLE service_role NOINHERIT;
      GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
      ${TABLES.map(
        (t) => `
        CREATE TABLE public.${t} (id uuid PRIMARY KEY DEFAULT gen_random_uuid());
        GRANT ALL ON TABLE public.${t} TO service_role;
        GRANT SELECT, INSERT ON TABLE public.${t} TO authenticated;
        INSERT INTO public.${t} DEFAULT VALUES;`,
      ).join("\n")}
    `);
  });

  it("vorher: service_role darf TRUNCATE", async () => {
    for (const t of TABLES) {
      await expect(asRole(db, "service_role", `TRUNCATE public.${t}`)).resolves.toBeDefined();
    }
  });

  it("Migration läuft zweimal ohne Fehler", async () => {
    await db.exec(readFileSync(resolve(MIGRATION), "utf8"));
    await db.exec(readFileSync(resolve(MIGRATION), "utf8"));
  });

  it("nachher: TRUNCATE schlägt für service_role, authenticated und anon fehl", async () => {
    for (const t of TABLES) {
      for (const role of ["service_role", "authenticated", "anon"]) {
        await expect(asRole(db, role, `TRUNCATE public.${t}`), `${role} ${t}`).rejects.toThrow(/permission denied/);
      }
    }
  });

  it("nachher: andere Rechte bleiben (service_role liest und löscht einzeln)", async () => {
    for (const t of TABLES) {
      const rows = await asRole(db, "service_role", `SELECT id FROM public.${t}`);
      expect(rows.rows.length).toBe(1);
      await expect(asRole(db, "service_role", `DELETE FROM public.${t} WHERE false`)).resolves.toBeDefined();
      await expect(asRole(db, "authenticated", `SELECT id FROM public.${t}`)).resolves.toBeDefined();
    }
  });

  it("Rollback gibt service_role TRUNCATE zurück, aber nicht authenticated", async () => {
    await db.exec(readFileSync(resolve(ROLLBACK), "utf8"));
    for (const t of TABLES) {
      await expect(asRole(db, "service_role", `TRUNCATE public.${t}`)).resolves.toBeDefined();
      await expect(asRole(db, "authenticated", `TRUNCATE public.${t}`)).rejects.toThrow(/permission denied/);
    }
  });
});
