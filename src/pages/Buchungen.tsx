import { useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import AppShell from "@/components/AppShell";
import MyBookingsList from "@/components/MyBookingsList";
import CompletedBookingsList from "@/components/CompletedBookingsList";
import BookingManager from "@/components/BookingManager";
import { Loader2 } from "lucide-react";

const Buchungen = () => {
  const { user, roles, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const isFachkraft = roles.includes("fachkraft");
  const [sitterProfileId, setSitterProfileId] = useState<string | null>(null);
  const [sitterLoading, setSitterLoading] = useState(false);

  useEffect(() => {
    if (authLoading) return;
    if (!user) navigate("/auth");
  }, [user, authLoading]);

  // Sitter sehen hier ihre eigenen Termine, nicht die Eltern-Liste.
  useEffect(() => {
    if (authLoading || !user || !isFachkraft) return;
    setSitterLoading(true);
    supabase.rpc("get_own_sitter_profile_id", { _user_id: user.id }).then(({ data }) => {
      setSitterProfileId((data as string | null) ?? null);
      setSitterLoading(false);
    });
  }, [authLoading, user, isFachkraft]);

  const backTo = isFachkraft ? "/dashboard" : "/eltern/profil";

  if (authLoading || !user || sitterLoading) {
    return (
      <AppShell bgClassName="bg-[#FBF9F3]" backTo={backTo} title="Buchungen">
        <div className="flex items-center justify-center min-h-[60vh]">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell bgClassName="bg-[#FBF9F3]" backTo={backTo} title="Buchungen">
      <div className="px-4 pt-4 pb-6 max-w-lg mx-auto space-y-6">
        {isFachkraft ? (
          sitterProfileId ? (
            <>
              <BookingManager sitterProfileId={sitterProfileId} />
              <CompletedBookingsList role="sitter" id={sitterProfileId} />
            </>
          ) : (
            <p className="text-sm text-muted-foreground text-center py-8">
              Leg zuerst dein Profil an. Dann siehst du hier deine Termine.
            </p>
          )
        ) : (
          <>
            <MyBookingsList parentId={user.id} />
            <CompletedBookingsList role="parent" id={user.id} />
          </>
        )}
      </div>
    </AppShell>
  );
};

export default Buchungen;
