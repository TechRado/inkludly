import { useState, useEffect, useMemo } from "react";
import { useNavigate, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import ParentLayout from "@/components/ParentLayout";
import {
  MessageSquare,
  Receipt,
  CalendarCheck,
  Loader2,
  Baby,
  Search,
  ShieldCheck,
  ArrowRight,
  Heart,
  Sparkles,
} from "lucide-react";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";

interface ChildBubble {
  id: string;
  first_name: string;
}

interface ActionItem {
  label: string;
  description: string;
  href: string;
  icon: any;
  badge?: string | number;
  iconColor: string;
}

const childGradients = [
  "from-pink-200 to-rose-300",
  "from-orange-200 to-amber-300",
  "from-green-200 to-emerald-300",
  "from-blue-200 to-sky-300",
  "from-purple-200 to-violet-300",
];

const DATE_NIGHT_IDEAS = [
  { emoji: "🍽️", text: "Essen gehen – ganz ohne Kinderstuhl." },
  { emoji: "🎬", text: "Endlich der Film, über den alle reden." },
  { emoji: "🌙", text: "Ein Spaziergang. Nur Hand in Hand." },
  { emoji: "🍷", text: "Wein, Couch und echte Gespräche." },
  { emoji: "🎶", text: "Musik hören, ohne dass jemand mitsingt." },
];

const Dashboard = () => {
  const { user, profile, roles, loading: authLoading } = useAuth();
  const navigate = useNavigate();

  const [children, setChildren] = useState<ChildBubble[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [budgetUsed, setBudgetUsed] = useState(0);
  const [upcomingCount, setUpcomingCount] = useState(0);
  const [nextBookingDate, setNextBookingDate] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const randomIdea = useMemo(() => DATE_NIGHT_IDEAS[Math.floor(Math.random() * DATE_NIGHT_IDEAS.length)], []);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      navigate("/auth");
      return;
    }
    if (!roles.includes("eltern")) {
      navigate("/");
      return;
    }
    fetchDashboardData();
  }, [user, roles, authLoading]);

  const fetchDashboardData = async () => {
    if (!user) return;
    setLoading(true);

    try {
      const [childrenRes, convRes, bookingsRes] = await Promise.all([
        supabase.from("children").select("id, first_name").eq("parent_id", user.id).order("created_at"),
        supabase
          .from("conversations")
          .select("id")
          .or("parent_id.eq." + user.id + ",sitter_user_id.eq." + user.id),
        supabase
          .from("bookings")
          .select("sitter_earnings, total_price, hourly_rate_at_booking, start_time, end_time, status, created_at")
          .eq("parent_id", user.id)
          .in("status", ["confirmed", "completed", "pending"]),
      ]);

      if (childrenRes.data) {
        setChildren(childrenRes.data);
      }

      if (convRes.data && convRes.data.length > 0) {
        const convIds = convRes.data.map((c) => c.id);
        const { count } = await supabase
          .from("messages")
          .select("id", { count: "exact", head: true })
          .in("conversation_id", convIds)
          .neq("sender_id", user.id)
          .is("read_at", null);
        setUnreadCount(count ?? 0);
      }

      if (bookingsRes.data) {
        const confirmed = bookingsRes.data.filter((b) => b.status === "confirmed" || b.status === "completed");
        const total = confirmed.reduce((sum, b: any) => sum + (Number(b.sitter_earnings) || 0), 0);
        setBudgetUsed(total);

        const upcoming = bookingsRes.data.filter((b) => b.status === "confirmed" || b.status === "pending");
        setUpcomingCount(upcoming.length);
        if (upcoming.length > 0) {
          setNextBookingDate(upcoming[0].created_at);
        }
      }
    } catch (error) {
      console.error("Fehler beim Laden:", error);
    } finally {
      setLoading(false);
    }
  };

  if (authLoading || loading) {
    return (
      <ParentLayout>
        <div className="flex items-center justify-center min-h-[60vh]">
          <Loader2 className="w-10 h-10 animate-spin text-rose-400" />
        </div>
      </ParentLayout>
    );
  }

  const firstName = profile?.full_name?.split(" ")[0] || "dort";

  const actions: ActionItem[] = [
    {
      label: "Nachrichten",
      description: unreadCount > 0 ? unreadCount + " neu" : "Postfach",
      href: "/nachrichten",
      icon: MessageSquare,
      badge: unreadCount > 0 ? unreadCount : undefined,
      iconColor: "text-blue-500",
    },
    {
      label: "Geld zurück",
      description: budgetUsed.toFixed(0) + "€ gesammelt",
      href: "/abrechnung",
      icon: Receipt,
      badge: budgetUsed > 0 ? budgetUsed.toFixed(0) + "€" : undefined,
      iconColor: "text-emerald-500",
    },
    {
      label: "Suche",
      description: "Fachkraft finden",
      href: "/suche",
      icon: Search,
      iconColor: "text-rose-500",
    },
    {
      label: "Termine",
      description: upcomingCount > 0 ? upcomingCount + " geplant" : "Kalender",
      href: "/termine",
      icon: CalendarCheck,
      badge: upcomingCount > 0 ? upcomingCount : undefined,
      iconColor: "text-amber-500",
    },
  ];

  return (
    <ParentLayout>
      <div className="container mx-auto px-4 pb-20 max-w-lg relative">
        {/* Soft Animated Background */}
        <div className="absolute inset-0 pointer-events-none overflow-hidden -z-10 bg-slate-50/50">
          <div className="absolute -top-20 -right-20 w-64 h-64 rounded-full bg-rose-100/50 blur-3xl animate-pulse" />
          <div className="absolute top-1/3 -left-20 w-72 h-72 rounded-full bg-sky-100/50 blur-3xl" />
        </div>

        {/* Heart-Felt Greeting */}
        <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} className="pt-6 mb-8 text-center">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-white shadow-sm border-2 border-rose-100 mb-4">
            <Heart className="w-8 h-8 text-rose-500 fill-rose-50" />
          </div>
          <h1 className="font-heading text-3xl font-extrabold tracking-tight text-foreground">Hallo {firstName}! 🌈</h1>
          <p className="text-muted-foreground mt-2 text-base px-4">
            Ich weiß, wie wertvoll jede freie Minute ist. Wie kann ich euch heute entlasten?
          </p>
        </motion.div>

        {/* Date-Night & Mission Card */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.1 }}
          className="mb-10"
        >
          <div className="rounded-[2.5rem] bg-white border border-rose-100/60 shadow-sm p-6 relative overflow-hidden">
            <div className="absolute -top-4 -right-4 w-20 h-20 bg-rose-50 rounded-full opacity-50" />

            {nextBookingDate ? (
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 rounded-2xl bg-rose-500 flex items-center justify-center shadow-lg shadow-rose-200 flex-shrink-0">
                  <Sparkles className="w-8 h-8 text-white" />
                </div>
                <div>
                  <p className="font-bold text-foreground text-lg">Eure Date-Night naht! 💛</p>
                  <p className="text-muted-foreground text-sm">
                    Termin steht. Genießt die Vorfreude auf eure gemeinsame Zeit.
                  </p>
                </div>
              </div>
            ) : (
              <div>
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-12 h-12 rounded-2xl bg-amber-100 flex items-center justify-center flex-shrink-0">
                    <Heart className="w-6 h-6 text-amber-600" />
                  </div>
                  <p className="font-bold text-foreground">Idee für eure Paar-Zeit</p>
                </div>
                <p className="text-foreground/90 text-lg font-medium mb-5 bg-amber-50/50 p-3 rounded-2xl border border-amber-100/50">
                  {randomIdea.emoji} {randomIdea.text}
                </p>
                <Button
                  asChild
                  className="w-full rounded-2xl py-6 text-base font-bold shadow-md hover:shadow-lg transition-all bg-rose-500 hover:bg-rose-600"
                >
                  <Link to="/suche">
                    <Search className="w-5 h-5 mr-2" />
                    Fachkraft finden
                  </Link>
                </Button>
              </div>
            )}
          </div>
        </motion.div>

        {/* Children Quick Access - FIX: Link goes to specific child */}
        {children.length > 0 && (
          <div className="mb-12 text-center">
            <h3 className="text-sm font-bold text-muted-foreground uppercase tracking-widest px-1 mb-5 flex items-center justify-center gap-2">
              <Baby className="w-4 h-4" /> Eure Kinder
            </h3>
            <div className="flex justify-center flex-wrap gap-8 pb-2">
              {children.map((child, i) => (
                <Link
                  key={child.id}
                  to={`/kind/${child.id}`}
                  className="flex-shrink-0 flex flex-col items-center group"
                >
                  <div
                    className={`w-20 h-20 rounded-[2rem] bg-gradient-to-br ${childGradients[i % childGradients.length]} flex items-center justify-center shadow-md group-hover:shadow-lg group-active:scale-95 transition-all duration-300 group-hover:-translate-y-1`}
                  >
                    <Baby className="w-10 h-10 text-white" />
                  </div>
                  <span className="text-base font-bold mt-3 text-foreground">{child.first_name}</span>
                </Link>
              ))}
            </div>
          </div>
        )}

        {/* The Hub: Action Grid - FIX: Free standing, massive icons */}
        <div className="grid grid-cols-2 gap-y-10 gap-x-4 mb-14">
          {actions.map((action) => (
            <Link
              key={action.label}
              to={action.href}
              className="group flex flex-col items-center text-center transition-all active:scale-95"
            >
              <div className="relative mb-3 flex items-center justify-center">
                {/* RIESIGES, freistehendes Icon */}
                <action.icon
                  className={`w-16 h-16 ${action.iconColor} drop-shadow-md transition-transform duration-300 group-hover:scale-110 group-hover:-translate-y-1`}
                  strokeWidth={1.2}
                />
                {action.badge && (
                  <span className="absolute -top-1 -right-2 bg-rose-500 text-white text-[12px] font-black rounded-full h-6 min-w-[24px] flex items-center justify-center px-1 border-2 border-slate-50 shadow-sm z-10">
                    {action.badge}
                  </span>
                )}
              </div>
              <span className="text-base font-bold text-foreground leading-tight">{action.label}</span>
              <span className="text-[12px] text-muted-foreground mt-1">{action.description}</span>
            </Link>
          ))}
        </div>

        {/* Mission & Roadmap Section */}
        <motion.div
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          className="p-6 rounded-[2.5rem] bg-white border border-slate-100 shadow-sm mb-10"
        >
          <div className="flex items-center gap-2 mb-3">
            <ShieldCheck className="w-5 h-5 text-sky-500" />
            <h4 className="font-bold text-slate-800">Gegen die Bürokratie</h4>
          </div>
          <p className="text-sm text-slate-600 leading-relaxed mb-4">
            Ich bin selbst pflegender Vater. Ich weiß, wie der Staat uns hängen lässt. Meine Mission:
          </p>
          <div className="space-y-3">
            <div className="flex items-center gap-3 text-xs font-semibold text-slate-500">
              <div className="w-6 h-6 rounded-full bg-emerald-500 text-white flex items-center justify-center flex-shrink-0">
                1
              </div>
              <span>Jetzt: Hilfe bei Verhinderungspflege (PDF-Export)</span>
            </div>
            <div className="flex items-center gap-3 text-xs font-semibold text-slate-400">
              <div className="w-6 h-6 rounded-full bg-slate-200 text-slate-500 flex items-center justify-center flex-shrink-0">
                2
              </div>
              <span>In Arbeit: Zertifiziertes Qualitäts-Siegel</span>
            </div>
            <div className="flex items-center gap-3 text-xs font-semibold text-slate-400">
              <div className="w-6 h-6 rounded-full bg-slate-200 text-slate-500 flex items-center justify-center flex-shrink-0">
                3
              </div>
              <span>Ziel: Direkte Abrechnung der 125€ Entlastung</span>
            </div>
          </div>
        </motion.div>

        {/* Footer-Link to Profile */}
        <div className="text-center pb-8">
          <Link
            to="/profile"
            className="text-xs font-bold text-muted-foreground hover:text-primary flex items-center justify-center gap-1"
          >
            Daten & Profil verwalten <ArrowRight className="w-3 h-3" />
          </Link>
        </div>
      </div>
    </ParentLayout>
  );
};

export default Dashboard;
