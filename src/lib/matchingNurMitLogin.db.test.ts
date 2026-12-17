import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";

// #97: get_matching_sitters nur mit Login. Die Funktion stammt unverändert aus
// 20261216001100. plpgsql prüft Tabellen erst beim Aufruf, deshalb reicht hier
// die Funktion selbst. Geprüft werden nur die Rechte.
const FUNCTION_SOURCE = "supabase/migrations/20261216001100_matching_special_skills.sql";
const MIGRATION = "supabase/migrations/20261217000100_matching_nur_mit_login.sql";
const ROLLBACK = "supabase/rollbacks/20261217000100_rollback.sql";
const SIG = "public.get_matching_sitters(text, text[], text, text[], boolean, boolean, text[])";

async function canExecute(db: PGlite, role: string) {
  const res = await db.query<{ ok: boolean }>("SELECT has_function_privilege($1, $2, 'EXECUTE') AS ok", [role, SIG]);
  return res.rows[0].ok;
}

describe("get_matching_sitters nur mit Login (#97)", () => {
  let db: PGlite;

  beforeAll(async () => {
    const src = readFileSync(resolve(FUNCTION_SOURCE), "utf8");
    const start = src.indexOf("CREATE OR REPLACE FUNCTION public.get_matching_sitters");
    const end = src.indexOf("$function$;", src.indexOf("AS $function$", start)) + "$function$;".length;

    db = new PGlite();
    await db.exec(`
      CREATE ROLE anon NOINHERIT;
      CREATE ROLE authenticated NOINHERIT;
      CREATE ROLE service_role NOINHERIT;
    `);
    await db.exec(src.slice(start, end));
  });

  it("ist vor der Migration für anon aufrufbar (Standardrecht PUBLIC)", async () => {
    expect(await canExecute(db, "anon")).toBe(true);
  });

  it("sperrt anon und lässt authenticated und service_role zu", async () => {
    const migration = readFileSync(resolve(MIGRATION), "utf8");
    await db.exec(migration);
    // Zweiter Lauf ändert nichts und bricht nicht ab.
    await db.exec(migration);

    expect(await canExecute(db, "anon")).toBe(false);
    expect(await canExecute(db, "authenticated")).toBe(true);
    expect(await canExecute(db, "service_role")).toBe(true);
  });

  it("anon bekommt beim Aufruf einen Rechtefehler", async () => {
    await db.exec("SET ROLE anon");
    try {
      await expect(db.query("SELECT * FROM public.get_matching_sitters('40210')")).rejects.toThrow(
        /permission denied/,
      );
    } finally {
      await db.exec("RESET ROLE");
    }
  });

  it("Rollback stellt das alte Recht für anon wieder her", async () => {
    await db.exec(readFileSync(resolve(ROLLBACK), "utf8"));
    expect(await canExecute(db, "anon")).toBe(true);
    expect(await canExecute(db, "authenticated")).toBe(true);
  });
});
