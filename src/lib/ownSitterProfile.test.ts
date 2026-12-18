import { describe, expect, it, vi } from "vitest";
import { loadOrCreateOwnSitterProfile } from "./ownSitterProfile";

type Result = { data: unknown; error: { code?: string } | null };

function fakeClient(loads: Result[], insert: Result) {
  const inserted: unknown[] = [];
  const client = {
    from: vi.fn(() => ({
      select: () => ({ eq: () => ({ maybeSingle: async () => loads.shift() ?? { data: null, error: null } }) }),
      insert: (row: unknown) => {
        inserted.push(row);
        return { select: () => ({ single: async () => insert }) };
      },
    })),
  };
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return { client: client as any, inserted };
}

const PROFILE = "00000000-0000-4000-8000-000000000101";

describe("loadOrCreateOwnSitterProfile (#131)", () => {
  it("gibt ein vorhandenes Sitterprofil zurück und legt nichts an", async () => {
    const { client, inserted } = fakeClient([{ data: { id: "sp1" }, error: null }], { data: null, error: null });
    await expect(loadOrCreateOwnSitterProfile(client, PROFILE, true)).resolves.toEqual({ id: "sp1" });
    expect(inserted).toEqual([]);
  });

  it("legt für Fachkräfte ohne Profil eine leere Zeile mit eigener profile_id an", async () => {
    const { client, inserted } = fakeClient([{ data: null, error: null }], { data: { id: "neu" }, error: null });
    await expect(loadOrCreateOwnSitterProfile(client, PROFILE, true)).resolves.toEqual({ id: "neu" });
    expect(inserted).toEqual([{ profile_id: PROFILE }]);
  });

  it("legt für Eltern-Konten nichts an", async () => {
    const { client, inserted } = fakeClient([{ data: null, error: null }], { data: null, error: null });
    await expect(loadOrCreateOwnSitterProfile(client, PROFILE, false)).resolves.toBeNull();
    expect(inserted).toEqual([]);
  });

  it("lädt neu, wenn ein zweiter Tab schneller war", async () => {
    const { client } = fakeClient(
      [
        { data: null, error: null },
        { data: { id: "anderer-tab" }, error: null },
      ],
      { data: null, error: { code: "23505" } },
    );
    await expect(loadOrCreateOwnSitterProfile(client, PROFILE, true)).resolves.toEqual({ id: "anderer-tab" });
  });

  it("gibt andere Fehler weiter", async () => {
    const { client } = fakeClient([{ data: null, error: null }], { data: null, error: { code: "42501" } });
    await expect(loadOrCreateOwnSitterProfile(client, PROFILE, true)).rejects.toEqual({ code: "42501" });
  });
});
