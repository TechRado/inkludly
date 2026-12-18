import { describe, expect, it, vi } from "vitest";
import { render, waitFor } from "@testing-library/react";

type Listener = (event: string, session: unknown) => unknown;
let listener: Listener | null = null;
const from = vi.fn();
const rpc = vi.fn();

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: {
      onAuthStateChange: (cb: Listener) => {
        listener = cb;
        return { data: { subscription: { unsubscribe: vi.fn() } } };
      },
      getSession: () => Promise.resolve({ data: { session: null } }),
      signOut: vi.fn(),
    },
    from: (...a: unknown[]) => from(...a),
    rpc: (...a: unknown[]) => rpc(...a),
  },
}));

import { AuthProvider } from "./useAuth";

describe("AuthProvider", () => {
  it("ruft im onAuthStateChange-Callback selbst keine Supabase-Abfragen auf", async () => {
    from.mockReturnValue({ select: () => ({ eq: () => Promise.resolve({ data: [] }) }) });
    rpc.mockResolvedValue({ data: [] });
    render(<AuthProvider><div /></AuthProvider>);
    // warten, bis getSession fertig ist und der Listener scharf ist
    await new Promise((r) => setTimeout(r, 0));
    expect(listener).not.toBeNull();

    // Supabase hält während des Callbacks die Auth-Sperre (z. B. bei updateUser).
    const result = listener!("USER_UPDATED", { user: { id: "u-1" } });
    expect(result).toBeUndefined();
    expect(from).not.toHaveBeenCalled();
    expect(rpc).not.toHaveBeenCalled();

    // danach werden Rollen und Profil geladen
    await waitFor(() => expect(from).toHaveBeenCalledWith("user_roles"));
    expect(rpc).toHaveBeenCalledWith("get_my_profile");
  });
});
