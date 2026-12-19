import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it, vi } from "vitest";
import {
  BESTAETIGUNGSWORT,
  KONTO_BUCKETS,
  bestaetigungOk,
  eigenePfade,
  eigenerRelativerPfad,
  istUnterordner,
} from "../../supabase/functions/_shared/kontoLoeschen";
import { exportDateiname, sammleEigeneDaten } from "./datenExport";

const USER = "11111111-1111-4111-8111-111111111111";

describe("Konto löschen, Logik der Edge Function", () => {
  it("Bestätigung nur mit dem Wort LÖSCHEN", () => {
    expect(BESTAETIGUNGSWORT).toBe("LÖSCHEN");
    expect(bestaetigungOk({ bestaetigung: "LÖSCHEN" })).toBe(true);
    expect(bestaetigungOk({ bestaetigung: " löschen " })).toBe(true);
    expect(bestaetigungOk({ bestaetigung: "ja" })).toBe(false);
    expect(bestaetigungOk({})).toBe(false);
    expect(bestaetigungOk(null)).toBe(false);
  });

  it("löscht nur im eigenen Ordner, keine Pfadtricks", () => {
    expect(eigenePfade(USER, ["avatar.webp", "../x", "a/b", ".", ""])).toEqual([`${USER}/avatar.webp`]);
    expect(eigenePfade("kein-uuid", ["a.pdf"])).toEqual([]);
  });

  it("alle Buckets mit Nutzer-Ordnern sind erfasst", () => {
    expect([...KONTO_BUCKETS].sort()).toEqual(["avatars", "billing-pdfs", "sitter-documents"]);
  });

  it("Unterordner und Pfade bleiben im eigenen Ordner", () => {
    expect(istUnterordner({ name: "fz", id: null })).toBe(true);
    expect(istUnterordner({ name: "a.pdf", id: "abc" })).toBe(false);
    expect(eigenerRelativerPfad("", "fz")).toBe("fz");
    expect(eigenerRelativerPfad("fz", "kind.pdf")).toBe("fz/kind.pdf");
    expect(eigenerRelativerPfad("fz", "../x")).toBeNull();
    expect(eigenerRelativerPfad("..", "x")).toBeNull();
  });

  it("Function nimmt den Nutzer aus dem Login, nie aus dem Body, und blockt Admins", () => {
    const src = readFileSync(resolve("supabase/functions/delete-own-account/index.ts"), "utf8");
    expect(src).toMatch(/auth\.getUser\(\)/);
    expect(src).not.toMatch(/body\.userId|body\.user_id/);
    expect(src).toMatch(/rpc\("is_admin"/);
    expect(src.indexOf('rpc("konto_daten_loeschen"')).toBeLessThan(src.indexOf("auth.admin.deleteUser"));
    expect(src).toMatch(/dateienImOrdner/);
    expect(src).toMatch(/audit_logs fehlgeschlagen/);
    // Keine Inhalte in Logs.
    for (const zeile of src.split("\n").filter((z) => z.includes("console."))) {
      expect(zeile).not.toMatch(/email|name|message\b|body/i);
    }
  });
});

describe("Datenexport", () => {
  function fakeClient(tabellen: Record<string, unknown[]>, gesperrt: string[] = []) {
    return {
      from: (tabelle: string) => {
        const q = {
          select: () => q,
          eq: () => q,
          limit: () =>
            Promise.resolve(gesperrt.includes(tabelle) ? { data: null, error: { code: "42501" } } : { data: tabellen[tabelle] ?? [], error: null }),
          maybeSingle: () => Promise.resolve({ data: (tabellen[tabelle] ?? [])[0] ?? null, error: null }),
        };
        return q;
      },
    };
  }

  it("sammelt eigene Daten und merkt sich, was nicht lesbar war", async () => {
    const client = fakeClient(
      { profiles: [{ id: "p1" }], children: [{ id: "k1" }], sitter_profiles: [] },
      ["health_data_consents"],
    );
    const res = await sammleEigeneDaten(client as never, USER);
    expect(res.daten.kinder).toEqual([{ id: "k1" }]);
    expect(res.nicht_lesbar).toEqual(["einwilligungen"]);
    // Ohne Sitter-Profil keine Sitter-Abfragen.
    expect(res.daten.sitter_zeiten).toBeUndefined();
  });

  it("Dateiname mit Datum, ohne Namen", () => {
    expect(exportDateiname(new Date("2026-12-18T10:00:00Z"))).toBe("inkludly-daten-2026-12-18.json");
  });

  it("Export läuft nur im Browser, ohne Edge Function", () => {
    const src = readFileSync(resolve("src/lib/datenExport.ts"), "utf8");
    expect(src).not.toMatch(/functions\.invoke|fetch\(/);
    vi.restoreAllMocks();
  });
});
