import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { Loader2 } from "lucide-react";
import SitterDashboardView from "@/components/SitterDashboardView";
import Navbar from "@/components/Navbar";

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
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <Loader2 className="w-10 h-10 animate-spin text-rose-400" />
      </div>
    );
  }

  // Sitter / Fachkraft dashboard
  if (roles.includes("fachkraft")) {
    return <SitterDashboardView fullName={profile?.full_name || ""} />;
  }

  // Eltern / default placeholder
  return (
    <div className="min-h-screen bg-slate-50/30">
      <Navbar />
      <div className="container mx-auto px-4 pt-24 pb-20 max-w-lg text-center">
        <div className="rounded-[2rem] bg-white border border-slate-100 shadow-sm p-12">
          <h1 className="font-heading text-2xl font-extrabold text-slate-800 mb-3">
            Willkommen zurück! 🌈
          </h1>
          <p className="text-slate-500 text-[15px] leading-relaxed">
            Hier entsteht das Dashboard für Familien.
          </p>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
