import { useEffect, useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import {
  Loader2,
  Heart,
  TrendingUp,
  Settings,
  Info,
  ChevronRight,
} from "lucide-react";
import SitterDashboardView from "@/components/SitterDashboardView";
import AppShell from "@/components/AppShell";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { motion } from "framer-motion";

const BUDGET_MAX = 1612;

const Dashboard = () => {
  const { user, profile, roles, loading: authLoading } = useAuth();
  const navigate = useNavigate();

  const [budgetLoading, setBudgetLoading] = useState(true);
  const [allYearTotal, setAllYearTotal] = useState(0);
  const [externalExpenses, setExternalExpenses] = useState(0);
  const [showBudgetSettings, setShowBudgetSettings] = useState(false);
  const [showVpDialog, setShowVpDialog] = useState(false);

  const currentYear = new Date().getFullYear();

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      navigate("/auth");
    }
  }, [user, authLoading]);

  useEffect(() => {
    if (!user || !profile || !roles.includes("eltern")) return;
    fetchBudgetData();
    // Fallback: stop loading after 4s even if query hangs
    const timeout = setTimeout(() => setBudgetLoading(false), 4000);
    return () => clearTimeout(timeout);
  }, [user, profile, roles]);

  const fetchBudgetData = async () => {
    if (!user) return;
    setBudgetLoading(true);

    // Fetch completed + submitted bookings for this year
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
      setExternalExpenses(Number(profile.external_spent));
    }

    setBudgetLoading(false);
  };

  const saveExternalExpenses = async (value: number) => {
    setExternalExpenses(value);
    if (user) {
      await supabase.from("profiles").update({ external_spent: value }).eq("user_id", user.id);
    }
  };

  const budgetUsed = allYearTotal + externalExpenses;
  const budgetPercent = Math.min((budgetUsed / BUDGET_MAX) * 100, 100);
  const budgetRemaining = Math.max(0, BUDGET_MAX - budgetUsed);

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
            <Popover open={showBudgetSettings} onOpenChange={setShowBudgetSettings}>
              <PopoverTrigger asChild>
                <button className="w-7 h-7 rounded-full bg-emerald-100 flex items-center justify-center hover:bg-emerald-200 transition-colors">
                  <Settings className="w-3.5 h-3.5 text-emerald-600" />
                </button>
              </PopoverTrigger>
              <PopoverContent className="w-72 rounded-[2rem] border-[3px] border-slate-200 p-4">
                <p className="text-xs font-black text-slate-700 mb-2">Budget-Einstellungen</p>
                <label className="text-[10px] font-bold text-slate-500 block mb-1">
                  Bisher extern abgerechnet (€)
                </label>
                <input
                  type="number"
                  min={0}
                  step={0.01}
                  value={externalExpenses || ""}
                  onChange={(e) => saveExternalExpenses(Number(e.target.value) || 0)}
                  placeholder="0,00"
                  className="w-full h-10 rounded-xl border-[3px] border-slate-200 px-3 text-sm font-bold text-slate-700 focus:border-emerald-400 focus:outline-none transition-colors"
                />
                <p className="text-[10px] text-slate-400 mt-1.5">
                  Betrag der bereits bei der Kasse eingereicht wurde.
                </p>
              </PopoverContent>
            </Popover>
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
                  von {BUDGET_MAX.toFixed(2).replace(".", ",")} €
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
              {budgetUsed >= BUDGET_MAX && (
                <p className="text-[10px] font-bold text-red-500 mt-1">
                  ⚠️ Budget überschritten! Max. 806 € zusätzlich aus Kurzzeitpflege möglich.
                </p>
              )}
            </>
          )}
        </motion.div>

        {/* Info Cards Grid */}
        <div className="grid grid-cols-2 gap-3">
          {/* Verhinderungspflege */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.1 }}
            className="p-4 bg-blue-50 border-[3px] border-blue-100 rounded-[2.5rem] relative"
          >
            <div className="flex items-center gap-1.5 mb-2">
              <Heart className="w-5 h-5 text-blue-500" />
              <button
                onClick={() => setShowVpDialog(true)}
                className="w-5 h-5 rounded-full bg-blue-100 flex items-center justify-center hover:bg-blue-200 transition-colors"
              >
                <Info className="w-3 h-3 text-blue-500" />
              </button>
            </div>
            <p className="text-[11px] font-bold text-blue-800 leading-snug">
              Dein 1.612 € Grundbudget für Pausen im Alltag (§ 39 SGB XI).
              Anspruch ab Pflegegrad 2, wenn die Pflege seit 6 Monaten besteht.
            </p>
          </motion.div>

          {/* Budget-Boost */}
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

        {/* CTA: Direct to billing form */}
        <motion.button
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.2 }}
          onClick={() => navigate("/abrechnung")}
          className="w-full flex items-center justify-between p-5 bg-slate-800 text-white rounded-[2.5rem] font-black text-sm hover:bg-slate-900 transition-all hover:scale-[1.01] active:scale-[0.99]"
        >
          <span>Abrechnung erstellen →</span>
          <ChevronRight className="w-5 h-5" />
        </motion.button>
      </div>

      {/* Verhinderungspflege Info Dialog */}
      <Dialog open={showVpDialog} onOpenChange={setShowVpDialog}>
        <DialogContent className="rounded-[1.5rem] max-w-md">
          <DialogHeader>
            <DialogTitle className="font-black text-slate-800 text-lg flex items-center gap-2">
              <Heart className="w-5 h-5 text-blue-500" />
              Was ist Verhinderungspflege?
            </DialogTitle>
            <DialogDescription className="text-sm text-slate-500 leading-relaxed pt-2">
              Verhinderungspflege ist dein gesetzliches Budget von{" "}
              <span className="font-bold text-slate-700">1.612 € pro Jahr</span> für Ersatzpflege,
              wenn du als Hauptpflegeperson eine Pause brauchst. Anspruch besteht ab Pflegegrad 2, sobald die Pflege seit mindestens 6 Monaten in häuslicher Umgebung erfolgt.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 pt-1">
            <div className="p-4 bg-blue-50 rounded-2xl">
              <p className="text-xs font-bold text-blue-800 leading-relaxed">
                <strong>Anspruch:</strong> Ab Pflegegrad 2, wenn die häusliche Pflege seit mindestens
                6 Monaten besteht (§ 39 SGB XI).
              </p>
            </div>
            <div className="p-4 bg-emerald-50 rounded-2xl">
              <p className="text-xs font-bold text-emerald-800 leading-relaxed">
                <strong>Bonus:</strong> Nicht genutzte Kurzzeitpflege-Mittel (max. 806 €) können
                zusätzlich für Verhinderungspflege verwendet werden – insgesamt bis zu 2.418 €.
              </p>
            </div>
            <button
              onClick={() => setShowVpDialog(false)}
              className="w-full py-3 bg-slate-800 text-white rounded-2xl font-black text-sm hover:bg-slate-900 transition-all"
            >
              Verstanden
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
};

export default Dashboard;
