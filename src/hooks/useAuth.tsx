import { createContext, useContext, useEffect, useState, ReactNode, useCallback, useRef } from "react";
import { User, Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

type AppRole = Database["public"]["Enums"]["app_role"];

interface AuthContextType {
  user: User | null;
  session: Session | null;
  loading: boolean;
  roles: AppRole[];
  profile: Database["public"]["Tables"]["profiles"]["Row"] | null;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  user: null, session: null, loading: true, roles: [], profile: null, signOut: async () => {},
});

export const useAuth = () => useContext(AuthContext);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [roles, setRoles] = useState<AppRole[]>([]);
  const [profile, setProfile] = useState<Database["public"]["Tables"]["profiles"]["Row"] | null>(null);
  const initialised = useRef(false);

  const fetchUserData = useCallback(async (userId: string) => {
    const [rolesRes, profileRes] = await Promise.all([
      supabase.from("user_roles").select("role").eq("user_id", userId),
      supabase.rpc("get_my_profile"),
    ]);
    const r = rolesRes.data ? rolesRes.data.map((x) => x.role) : [];
    const rows = (profileRes.data ?? []) as Database["public"]["Tables"]["profiles"]["Row"][];
    const p = rows[0] ?? null;
    setRoles(r);
    setProfile(p);
    return { roles: r, profile: p };
  }, []);

  useEffect(() => {
    // 1. Set up listener FIRST (before getSession)
    // Der Callback darf keine weiteren Supabase-Aufrufe abwarten. Supabase ruft ihn
    // auf, während die Auth-Sperre gehalten wird (z. B. bei updateUser). Ein await auf
    // supabase.from/rpc wartet dann auf dieselbe Sperre, bis sie "gestohlen" wird.
    // Deshalb läuft die Arbeit erst nach dem Callback (Supabase-Doku zu onAuthStateChange).
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, newSession) => {
      // Skip if this is the initial event — getSession handles that below
      if (!initialised.current) return;

      setSession(newSession);
      setUser(newSession?.user ?? null);

      setTimeout(async () => {
        if (newSession?.user) {
          // Beta-Code einlösen falls aus Signup hinterlegt
          const pendingCode = localStorage.getItem("pending_beta_code");
          if (pendingCode) {
            try {
              await supabase.rpc("redeem_beta_code", { _code: pendingCode });
            } catch (_) { /* still pending or already redeemed */ }
            localStorage.removeItem("pending_beta_code");
          }
          await fetchUserData(newSession.user.id);
        } else {
          setRoles([]);
          setProfile(null);
        }
        setLoading(false);
      }, 0);
    });

    // 2. Bootstrap: getSession + fetchUserData, THEN set loading=false
    supabase.auth.getSession().then(async ({ data: { session: s } }) => {
      setSession(s);
      setUser(s?.user ?? null);
      if (s?.user) {
        await fetchUserData(s.user.id);
      }
      setLoading(false);
      initialised.current = true;
    });

    return () => subscription.unsubscribe();
  }, [fetchUserData]);

  const signOut = async () => {
    await supabase.auth.signOut();
  };

  return (
    <AuthContext.Provider value={{ user, session, loading, roles, profile, signOut }}>
      {children}
    </AuthContext.Provider>
  );
};
