import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";

// #121: has_role/is_admin antworten Clients nur zur eigenen ID.
// Testdaten, keine echten Personen.
const MIGRATION = "supabase/migrations/20261217000600_rollen_nur_fuer_sich_selbst.sql";
const ROLLBACK = "supabase/rollbacks/20261217000600_rollback.sql";

const ADMIN = "00000000-0000-4000-8000-000000000001";
const ELTERN = "00000000-0000-4000-8000-000000000002";

async function asJwt(db: PGlite, role: "anon" | "authenticated" | "service_role", userId: string | null, sql: string) {
  await db.exec("BEGIN");
  try {
    await db.exec(`
      SELECT set_config('request.jwt.claim.sub', '${userId ?? ""}', true);
      SELECT set_config('request.jwt.claim.role', '${role}', true);
      SET LOCAL ROLE ${role};
    `);
    const res = await db.query<{ ok: boolean }>(sql);
    await db.exec("ROLLBACK");
    return res.rows[0]?.ok;
  } catch (error) {
    await db.exec("ROLLBACK");
    throw error;
  }
}

const isAdmin = (id: string) => `SELECT public.is_admin('${id}') AS ok`;

describe("has_role/is_admin nur für sich selbst (#121)", () => {
  let db: PGlite;

  beforeAll(async () => {
    const base = readFileSync(
      resolve("supabase/migrations/20260403161252_c5a7d6b5-fe12-480a-a121-36a991d8e643.sql"),
      "utf8",
    );
    const start = base.indexOf("CREATE OR REPLACE FUNCTION public.has_role");
    const end = base.indexOf("$$;", base.indexOf("CREATE OR REPLACE FUNCTION public.is_admin")) + 3;

    db = new PGlite();
    await db.exec(`
      CREATE ROLE anon NOINHERIT;
      CREATE ROLE authenticated NOINHERIT;
      CREATE ROLE service_role NOINHERIT;
      CREATE SCHEMA IF NOT EXISTS auth;
      GRANT USAGE ON SCHEMA auth TO anon, authenticated, service_role;
      GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
      CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid
      LANGUAGE sql STABLE AS $$
        SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
      $$;
      CREATE TYPE public.app_role AS ENUM ('eltern', 'fachkraft', 'admin');
      CREATE TABLE public.user_roles (user_id uuid NOT NULL, role public.app_role NOT NULL);
      INSERT INTO public.user_roles VALUES ('${ADMIN}', 'admin'), ('${ELTERN}', 'eltern');
    `);
    await db.exec(base.slice(start, end));
  });

  it("vorher: anon erfährt, wer admin ist", async () => {
    expect(await asJwt(db, "anon", null, isAdmin(ADMIN))).toBe(true);
  });

  describe("nach der Migration", () => {
    beforeAll(async () => {
      const migration = readFileSync(resolve(MIGRATION), "utf8");
      await db.exec(migration);
      // Zweiter Lauf ändert nichts und bricht nicht ab.
      await db.exec(migration);
    });

    it("anon und fremde Konten bekommen false", async () => {
      expect(await asJwt(db, "anon", null, isAdmin(ADMIN))).toBe(false);
      expect(await asJwt(db, "authenticated", ELTERN, isAdmin(ADMIN))).toBe(false);
      expect(
        await asJwt(db, "authenticated", ELTERN, `SELECT public.has_role('${ADMIN}', 'admin') AS ok`),
      ).toBe(false);
    });

    it("die eigene Rolle funktioniert weiter", async () => {
      expect(await asJwt(db, "authenticated", ADMIN, isAdmin(ADMIN))).toBe(true);
      expect(await asJwt(db, "authenticated", ELTERN, `SELECT public.has_role(auth.uid(), 'eltern') AS ok`)).toBe(true);
      expect(await asJwt(db, "authenticated", ELTERN, isAdmin(ELTERN))).toBe(false);
    });

    it("service_role und Datenbank ohne JWT sehen alle Rollen", async () => {
      expect(await asJwt(db, "service_role", null, isAdmin(ADMIN))).toBe(true);
      const res = await db.query<{ ok: boolean }>(isAdmin(ADMIN));
      expect(res.rows[0].ok).toBe(true);
    });

    it("anon behält EXECUTE, damit Policies mit is_admin(auth.uid()) nicht abbrechen", async () => {
      expect(await asJwt(db, "anon", null, "SELECT public.is_admin(auth.uid()) AS ok")).toBe(false);
    });
  });

  it("Rollback stellt den alten Stand her", async () => {
    await db.exec(readFileSync(resolve(ROLLBACK), "utf8"));
    expect(await asJwt(db, "anon", null, isAdmin(ADMIN))).toBe(true);
  });
});
