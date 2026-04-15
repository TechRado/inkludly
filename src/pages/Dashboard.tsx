import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { Loader2, CalendarCheck, ChevronRight, Receipt, ClipboardEdit, Sparkles, X } from "lucide-react";
import SitterDashboardView from "@/components/SitterDashboardView";
import AppShell from "@/components/AppShell";
import { motion } from "framer-motion";
import ManualTrackingDialog from "@/components/ManualTrackingDialog";
import PendingTrackingsList from "@/components/PendingTrackingsList";
import FeedbackDialog from "@/components/FeedbackDialog";

const DAYS: Record<number, string> = { 0: "So", 1: "Mo", 2: "Di", 3: "Mi", 4: "Do", 5: "Fr", 6: "Sa" };

interface UpcomingBooking {
  id: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
  created_at: string;
  status: string;
  sitter_name: string;
}

const Dashboard = () => {
  const { user, profile, roles, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [upcomingBookings, setUpcomingBookings] = useState<UpcomingBooking[]>([]);
  const [loading, setLoading] = useState(true);
  const [showTrackingDialog, setShowTrackingDialog] = useState(false);
  const [trackingKey, setTrackingKey] = useState(0);
  const [pioneerDismissed, setPioneerDismissed] = useState(() => localStorage.getItem("pioneer_card_dismissed") === "true");
  const [showFeedback, setShowFeedback] = useState(false);

  useEffect(() => {
    if (authLoading) return;
    if (!user) { navigate("/auth"); return; }
  }, [user, authLoading]);

  useEffect(() => {
    if (authLoading || !user || !roles.includes("eltern")) return;
    fetchUpcoming();
  }, [authLoading, user, roles]);

  const fetchUpcoming = async () => {
    if (!user) return;
    setLoading(true);

    const { data: bk } = await supabase
      .from("bookings")
      .select(`
        id, day_of_week, start_time, end_time, created_at, status,
        sitter_profiles!bookings_sitter_profile_id_fkey (
          profiles!sitter_profiles_profile_id_fkey ( full_name )
        )
      `)
      .eq("parent_id", user.id)
      .in("status", ["pending", "confirmed"])
      .order("created_at", { ascending: false })
      .limit(5);

    if (bk) {
      setUpcomingBookings(
        bk.map((b: any) => ({
          id: b.id,
          day_of_week: b.day_of_week,
          start_time: b.start_time,
          end_time: b.end_time,
          created_at: b.created_at,
          status: b.status,
          sitter_name: b.sitter_profiles?.profiles?.full_name ?? "Fachkraft",
        }))
      );
    }
    setLoading(false);
  };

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
          <p className="text-sm text-muted-foreground font-medium mt-0.5">Schön, dass du da bist.</p>
        </div>

        {/* Gründer-Story Card */}
        {!pioneerDismissed && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            className="p-5 bg-gradient-to-br from-emerald-50/60 to-rose-50/40 rounded-3xl border-2 border-emerald-100 relative"
          >
            <button
              onClick={() => { localStorage.setItem("pioneer_card_dismissed", "true"); setPioneerDismissed(true); }}
              className="absolute top-3 right-3 w-6 h-6 rounded-full bg-white/60 flex items-center justify-center hover:bg-white transition-colors"
            >
              <X className="w-3.5 h-3.5 text-muted-foreground" />
            </button>
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-full bg-emerald-100 flex items-center justify-center shrink-0">
                <Sparkles className="w-5 h-5 text-emerald-600" />
              </div>
              <div className="space-y-2">
                <p className="text-sm font-black text-foreground">Schön, dass du da bist! 🎉</p>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Ich bin selbst pflegender Papa und ich weiß: Unser Mental Load ist oft am Limit. Ich wollte eine Plattform schaffen, die nur für uns ist. Eine, die uns Arbeit abnimmt, anstatt neue zu schaffen.
                </p>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  inkludly soll uns helfen, Anträge zu meistern und sicherzustellen, dass unsere Kinder in den besten Händen sind – damit wir auch mal für einen Abend nicht „nur" Eltern sein müssen, sondern einfach wir selbst.
                </p>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Hinter inkludly steht kein Konzern. Es ist mein Herzensprojekt, um uns allen zu helfen. Da ich alles allein aufbaue, brauche ich dich: Falls irgendwas nicht funktioniert oder du eine Idee hast – bitte hilf mir und schreib mir! Als Pionier nutzt du alles kostenlos, denn dein Feedback ist mein wichtigster Kompass. Nur gemeinsam machen wir inkludly zu der Stütze, die wir alle brauchen.
                </p>
                <button
                  onClick={() => setShowFeedback(true)}
                  className="mt-2 inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 transition-colors"
                >
                  ✉️ Feedback direkt an mich
                </button>
              </div>
            </div>
          </motion.div>
        )}

        {/* Upcoming Bookings */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="space-y-3"
        >
          <p className="text-[10px] font-black uppercase text-slate-400 tracking-wide">Nächste Termine</p>

          {loading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="w-5 h-5 animate-spin text-slate-300" />
            </div>
          ) : upcomingBookings.length === 0 ? (
            <div className="p-6 bg-slate-50 rounded-[2rem] border-[3px] border-slate-100 text-center">
              <CalendarCheck className="w-8 h-8 text-slate-300 mx-auto mb-2" />
              <p className="text-sm font-bold text-slate-400">Keine anstehenden Termine</p>
              <p className="text-xs text-slate-300 mt-1">Finde eine passende Fachkraft über die Suche.</p>
            </div>
          ) : (
            upcomingBookings.map((b) => (
              <div key={b.id} className="p-4 bg-slate-50 rounded-2xl border-[3px] border-slate-100">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-black text-slate-700">{b.sitter_name}</p>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        b.status === "confirmed"
                          ? "text-emerald-600 bg-emerald-50"
                          : "text-amber-600 bg-amber-50"
                      }`}>
                        {b.status === "confirmed" ? "Bestätigt" : "Anfrage"}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 font-bold mt-0.5">
                      {DAYS[b.day_of_week]} · {b.start_time.slice(0, 5)}–{b.end_time.slice(0, 5)}
                    </p>
                  </div>
                </div>
              </div>
            ))
          )}
        </motion.div>

        {/* Pending Trackings */}
        <PendingTrackingsList key={trackingKey} onUpdate={() => setTrackingKey(k => k + 1)} />

        {/* CTA to billing */}
        <motion.button
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.15 }}
          onClick={() => navigate("/abrechnung")}
          className="w-full flex items-center justify-between p-5 bg-emerald-600 text-white rounded-[2.5rem] font-black text-sm hover:bg-emerald-700 transition-all hover:scale-[1.01] active:scale-[0.99]"
        >
          <div className="flex items-center gap-3">
            <Receipt className="w-5 h-5" />
            <span>Einsatz abrechnen</span>
          </div>
          <ChevronRight className="w-5 h-5" />
        </motion.button>

        {/* Manual Tracking CTA */}
        <motion.button
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.25 }}
          onClick={() => setShowTrackingDialog(true)}
          className="w-full flex items-center justify-between p-5 bg-card border-2 border-border rounded-[2.5rem] font-black text-sm text-foreground hover:bg-accent transition-all hover:scale-[1.01] active:scale-[0.99]"
        >
          <div className="flex items-center gap-3">
            <ClipboardEdit className="w-5 h-5 text-primary" />
            <span>Einsatz manuell nacherfassen</span>
          </div>
          <ChevronRight className="w-5 h-5 text-muted-foreground" />
        </motion.button>

        <ManualTrackingDialog
          open={showTrackingDialog}
          onOpenChange={setShowTrackingDialog}
          onCreated={() => setTrackingKey(k => k + 1)}
        />
        <FeedbackDialog open={showFeedback} onOpenChange={setShowFeedback} />
      </div>
    </AppShell>
  );
};

export default Dashboard;
