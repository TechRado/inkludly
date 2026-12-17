import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";

const state = {
  profile: { postal_code: "40210", city: "Düsseldorf" } as { postal_code: string | null; city: string },
  geo: { data: { plz: "40210" } as unknown, error: null as unknown },
  rpc: { data: [] as unknown[], error: null as unknown },
};

const rpc = vi.fn(() => Promise.resolve(state.rpc));
const geoEq = vi.fn(() => ({ maybeSingle: () => Promise.resolve(state.geo) }));

vi.mock("@/hooks/useAuth", () => {
  const user = { id: "u1" };
  return { useAuth: () => ({ user, profile: state.profile }) };
});
vi.mock("@/lib/encryption", () => ({ decryptField: (v: string) => Promise.resolve(v) }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    rpc: (...args: unknown[]) => rpc(...(args as [])),
    from: (table: string) => ({
      select: () => {
        if (table === "children") {
          return {
            eq: () =>
              Promise.resolve({
                data: [{ id: "c1", first_name: "Mia", parent_id: "u1", diagnoses: [] }],
                error: null,
              }),
          };
        }
        if (table === "child_care_needs") {
          return Promise.resolve({ data: [{ child_id: "c1", care_need_type: "autismus_spektrum" }], error: null });
        }
        if (table === "plz_geodata") return { eq: geoEq };
        return { in: () => Promise.resolve({ data: [] }) };
      },
    }),
  },
}));

import { useChildMatching } from "./useChildMatching";

describe("useChildMatching searchStatus", () => {
  beforeEach(() => {
    state.profile = { postal_code: "40210", city: "Düsseldorf" };
    state.geo = { data: { plz: "40210" }, error: null };
    state.rpc = { data: [], error: null };
    rpc.mockClear();
    geoEq.mockClear();
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(console, "debug").mockImplementation(() => {});
  });

  it("is ok with an empty result when the postal code has geodata", async () => {
    const { result } = renderHook(() => useChildMatching());
    await waitFor(() => expect(rpc).toHaveBeenCalled());
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.searchStatus).toBe("ok");
  });

  it("is missing_plz without a postal code and skips the search", async () => {
    state.profile = { postal_code: null, city: "" };
    const { result } = renderHook(() => useChildMatching());
    await waitFor(() => expect(result.current.searchStatus).toBe("missing_plz"));
    expect(result.current.loading).toBe(false);
    expect(rpc).not.toHaveBeenCalled();
  });

  it("is missing_plz when the postal code has no geodata", async () => {
    state.geo = { data: null, error: null };
    const { result } = renderHook(() => useChildMatching());
    await waitFor(() => expect(result.current.searchStatus).toBe("missing_plz"));
    expect(rpc).not.toHaveBeenCalled();
  });

  it("is error on an RPC error and retries the search", async () => {
    state.rpc = { data: null as unknown as unknown[], error: { code: "500" } };
    const { result } = renderHook(() => useChildMatching());
    await waitFor(() => expect(result.current.searchStatus).toBe("error"));
    expect(result.current.matchedSitters).toEqual([]);

    state.rpc = { data: [], error: null };
    const calls = rpc.mock.calls.length;
    act(() => result.current.retrySearch());
    await waitFor(() => expect(rpc.mock.calls.length).toBeGreaterThan(calls));
    await waitFor(() => expect(result.current.searchStatus).toBe("ok"));
  });

  it("logs only the error code, never the parameters", async () => {
    state.rpc = { data: null as unknown as unknown[], error: { code: "500" } };
    renderHook(() => useChildMatching());
    await waitFor(() => expect(console.error).toHaveBeenCalledWith("Matching RPC error:", "500"));
    const logged = JSON.stringify((console.error as unknown as { mock: { calls: unknown[] } }).mock.calls);
    expect(logged).not.toContain("autismus_spektrum");
  });
});
