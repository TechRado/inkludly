import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import {
  Loader2,
  Heart,
  TrendingUp,
  Settings,
  ChevronRight,
} from "lucide-react";
import SitterDashboardView from "@/components/SitterDashboardView";
import AppShell from "@/components/AppShell";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { motion } from "framer-motion";

const BUDGET_BASE = 1612;
const BUDGET_BOOST = 887;

const Dashboard = () => {
  const { user, profile, roles, loading: authLoading } = useAuth();
  const navigate = useNavigate();

  const [budgetLoading, setBudgetLoading] = useState(true);
  const [allYearTotal, setAllYearTotal] = useState(0);
  const [externalExpenses, setExternalExpenses] = useState(0);
  const [showSettings, setShowSettings] = useState(false);
  const [inputValue, setInputValue] = useState("");

  const currentYear = new Date().getFullYear();
  const boostActive = profile?.budget_boost_active ?? false;
  const budgetMax = BUDGET_BASE + (boostActive ? BUDGET_BOOST : 0);

  useEffect(() => {
    if (authLoading) return;
    if (!user) { navigate("/auth"); return; }
    // Eltern get the unified billing/budget page
    if (roles.includes("eltern")) { navigate("/abrechnung", { replace: true }); return; }
  }, [user, authLoading, roles]);

  useEffect(() => {
    if (authLoading || !user || !profile || !roles.includes("eltern")) return;
    fetchBudgetData();
  }, [authLoading, user, profile, roles]);

  const fetchBudgetData = async () => {
    if (!user) return;
    setBudgetLoading(true);

    const yearStart = `${currentYear}-01-01`;
    const { data: bk } = await supabase
      .from("bookings")
      .select("start_time, end_time, hourly_rate_at_booking, sitter_earnings, created_at, sitter_profiles!bookings_sitter_profile_id_fkey(hourly_rate)")
      .eq("parent_id", user.id)
      .in("status", ["completed", "submitted"])
      .gte("created_at", yearStart);

    if (bk) {
      const total = bk.reduce((sum: number, b: any) => {
        if (b.sitter_earnings != null) return sum + b.sitter_earnings;
        const [sh, sm] = b.start_time.split(":").map(Number);
        const [eh, em] = b.end_time.split(":").map(Number);
        const hours = Math.max(0, (eh * 60 + em - (sh * 60 + sm)) / 60);
        const rate = b.hourly_rate_at_booking ?? b.sitter_profiles?.hourly_rate ?? 0;
        return sum + hours * rate;
      }, 0);
      setAllYearTotal(total);
    }

    if (profile?.external_spent != null) {
      const val = Number(profile.external_spent);
      setExternalExpenses(val);
      setInputValue(val > 0 ? String(val) : "");
    }

    setBudgetLoading(false);
  };

  const saveExternalExpenses = async () => {
    const value = Number(inputValue) || 0;
    setExternalExpenses(value);
    setShowSettings(false);
    if (user) {
      await supabase.from("profiles").update({ external_spent: value }).eq("user_id", user.id);
    }
  };

  const budgetUsed = allYearTotal + externalExpenses;
  const budgetPercent = Math.min((budgetUsed / budgetMax) * 100, 100);
  const budgetRemaining = Math.max(0, budgetMax - budgetUsed);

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
      <div className="px-4 pt-6 pb-8 space-y-5 max-w-2xl mx-auto">
        {/* Greeting */}
        <div>
          <h1 className="text-xl font-black text-slate-800 tracking-tight">
            Hallo{profile?.full_name ? `, ${profile.full_name.split(" ")[0]}` : ""}! 🌈
          </h1>
          <p className="text-sm text-slate-400 font-medium mt-0.5">Dein Überblick auf einen Blick.</p>
        </div>

        {/* Budget Card */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="p-5 bg-emerald-50 rounded-[2.5rem] border-[3px] border-emerald-100 relative"
        >
          <div className="flex items-center justify-between mb-1">
            <p className="text-[10px] font-black uppercase text-emerald-600 tracking-wide">
              Jahresbudget {currentYear}
            </p>
            <button
              onClick={() => {
                setInputValue(externalExpenses > 0 ? String(externalExpenses) : "");
                setShowSettings(true);
              }}
              className="w-7 h-7 rounded-full bg-emerald-100 flex items-center justify-center hover:bg-emerald-200 transition-colors"
            >
              <Settings className="w-3.5 h-3.5 text-emerald-600" />
            </button>
          </div>

          {budgetLoading ? (
            <div className="flex items-center justify-center py-6">
              <Loader2 className="w-5 h-5 animate-spin text-emerald-400" />
            </div>
          ) : (
            <>
              <div className="flex items-end justify-between">
                <p className="text-2xl font-black text-emerald-700">
                  {budgetRemaining.toFixed(2).replace(".", ",")} €
                </p>
                <span className="text-[11px] font-bold text-emerald-500 bg-emerald-100 px-2.5 py-0.5 rounded-full">
                  von {budgetMax.toFixed(2).replace(".", ",")} €
                </span>
              </div>
              <div className="mt-3 h-2.5 bg-emerald-100 rounded-full overflow-hidden">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${budgetPercent}%` }}
                  transition={{ duration: 0.8, ease: "easeOut" }}
                  className="h-full bg-emerald-500 rounded-full"
                />
              </div>
              <p className="text-[10px] font-bold text-emerald-500 mt-1.5">
                {budgetUsed.toFixed(2).replace(".", ",")} € verbraucht
              </p>
              <p className="text-[10px] font-medium text-emerald-400 mt-0.5">
                App: {allYearTotal.toFixed(2).replace(".", ",")} € | Extern:{" "}
                {externalExpenses.toFixed(2).replace(".", ",")} €
              </p>
              {budgetUsed >= budgetMax && (
                <p className="text-[10px] font-bold text-red-500 mt-1">
                  ⚠️ Budget aufgebraucht!
                </p>
              )}
            </>
          )}
        </motion.div>

        {/* Info Cards Grid */}
        <div className="grid grid-cols-2 gap-3">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.1 }}
            className="p-4 bg-blue-50 border-[3px] border-blue-100 rounded-[2.5rem]"
          >
            <Heart className="w-5 h-5 text-blue-500 mb-2" />
            <p className="text-[11px] font-bold text-blue-800 leading-snug">
              Dein 1.612 € Grundbudget für Pausen im Alltag (§ 39 SGB XI).
              Anspruch ab Pflegegrad 2, wenn die Pflege seit 6 Monaten besteht.
            </p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.15 }}
            className="p-4 bg-emerald-50 border-[3px] border-emerald-100 rounded-[2.5rem]"
          >
            <TrendingUp className="w-5 h-5 text-emerald-500 mb-2" />
            <p className="text-[11px] font-bold text-emerald-800 leading-snug">
              Nutze ungenutzte Mittel der Kurzzeitpflege (§ 42 SGB XI) für bis zu
              887 € extra. Der Antragstext wird automatisch im PDF ergänzt.
            </p>
          </motion.div>
        </div>

        {/* CTA */}
        <motion.button
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.2 }}
          onClick={() => navigate("/abrechnung")}
          className="w-full flex items-center justify-between p-5 bg-emerald-600 text-white rounded-[2.5rem] font-black text-sm hover:bg-emerald-700 transition-all hover:scale-[1.01] active:scale-[0.99]"
        >
          <span>Einsatz abrechnen →</span>
          <ChevronRight className="w-5 h-5" />
        </motion.button>
      </div>

      {/* Settings Dialog */}
      <Dialog open={showSettings} onOpenChange={setShowSettings}>
        <DialogContent className="rounded-[2rem] border-[3px] border-slate-200 max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-sm font-black text-slate-800">Budget-Einstellungen</DialogTitle>
            <DialogDescription className="text-xs text-slate-400">
              Trage hier den Betrag ein, den du bereits extern (z.B. über andere Pflegedienste) abgerechnet hast.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 pt-2">
            <label className="text-[10px] font-bold text-slate-500 block">
              Bisher extern abgerechnet (€)
            </label>
            <input
              type="number"
              min={0}
              step={0.01}
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder="0,00"
              className="w-full h-11 rounded-xl border-[3px] border-slate-200 px-3 text-sm font-bold text-slate-700 focus:border-emerald-400 focus:outline-none transition-colors"
            />
            <p className="text-[10px] text-slate-400">
              Dieser Betrag wird vom verfügbaren Budget abgezogen.
            </p>
            <button
              onClick={saveExternalExpenses}
              className="w-full h-11 bg-emerald-600 text-white rounded-xl font-bold text-sm hover:bg-emerald-700 transition-colors"
            >
              Speichern
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
};

export default Dashboard;
