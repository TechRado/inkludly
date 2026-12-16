import { useNavigate, Link } from "react-router-dom";
import { useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import AppShell from "@/components/AppShell";
import MyBookingsList from "@/components/MyBookingsList";
import CompletedBookingsList from "@/components/CompletedBookingsList";
import { Loader2 } from "lucide-react";

const Buchungen = () => {
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (authLoading) return;
    if (!user) navigate("/auth");
  }, [user, authLoading]);

  if (authLoading || !user) {
    return (
      <AppShell bgClassName="bg-[#FBF9F3]" backTo="/eltern/profil" title="Buchungen">
        <div className="flex items-center justify-center min-h-[60vh]">
          <h1 className="sr-only">Buchungen</h1>
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell bgClassName="bg-[#FBF9F3]" backTo="/eltern/profil" title="Buchungen">
      <div className="px-4 pt-4 pb-6 max-w-lg mx-auto space-y-6">
        <h1 className="font-display text-h2 text-foreground">Buchungen</h1>
        <MyBookingsList parentId={user.id} />
        <CompletedBookingsList role="parent" id={user.id} />
      </div>
    </AppShell>
  );
};

export default Buchungen;
