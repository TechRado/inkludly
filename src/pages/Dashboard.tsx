import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { Loader2 } from "lucide-react";
import SitterDashboardView from "@/components/SitterDashboardView";
import AppShell from "@/components/AppShell";

const Dashboard = () => {
  const { user, profile, roles, loading: authLoading } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      navigate("/auth");
    }
  }, [user, authLoading]);

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="w-10 h-10 animate-spin text-primary" />
      </div>
    );
  }

  if (roles.includes("fachkraft")) {
    return <SitterDashboardView fullName={profile?.full_name || ""} />;
  }

  return (
    <AppShell>
      <div className="px-4 pt-6">
        <div className="rounded-2xl bg-card border border-border p-8 text-center">
          <h1 className="font-heading text-2xl font-extrabold text-foreground mb-3">
            Willkommen zurück! 🌈
          </h1>
          <p className="text-muted-foreground text-sm leading-relaxed">
            Hier entsteht das Dashboard für Familien.
          </p>
        </div>
      </div>
    </AppShell>
  );
};

export default Dashboard;
