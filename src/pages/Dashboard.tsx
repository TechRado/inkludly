import { useState, useEffect } from "react";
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

const Dashboard = () => {
  const { user, profile, roles, loading: authLoading } = useAuth();
  const navigate = useNavigate();

  const [children, setChildren] = useState<ChildBubble[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [budgetUsed, setBudgetUsed] = useState(0);
  const [upcomingCount, setUpcomingCount] = useState(0);
  const [nextBookingDate, setNextBookingDate] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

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
      description: "Sitter finden",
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
          <div className="absolute -top-20 -right-20 w-64 h-64 rounded-full bg-rose-100/40 blur-3xl animate-pulse" />
          <div className="absolute top-1/3 -left-20 w-72 h-72 rounded-full bg-sky-100/40 blur-3xl" />
        </div>

        {/* Heart-Felt Greeting */}
        <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} className="pt-6 mb-8 text-center">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-white shadow-sm border border-slate-100 mb-4">
            <Heart className="w-8 h-8 text-rose-400" strokeWidth={1.5} />
          </div>
          <h1 className="font-heading text-3xl font-extrabold tracking-tight text-slate-800">Hallo {firstName}! 🌈</h1>
          <p className="text-slate-500 mt-2 text-base px-4">Wie kann ich euch heute entlasten?</p>
        </motion.div>

        {/* Premium Encouragement Card */}
        <motion.div
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.1 }}
          className="mb-12"
        >
          <div className="rounded-[2rem] bg-white shadow-[0_8px_30px_rgb(0,0,0,0.06)] border border-slate-100/80 p-7 relative overflow-hidden">
            {/* Subtle glow accent instead of solid colors */}
            <div className="absolute -top-12 -right-12 w-40 h-40 bg-rose-50/80 rounded-full blur-3xl pointer-events-none" />

            {nextBookingDate ? (
              <div className="relative z-10 flex flex-col items-center text-center">
                <div className="w-16 h-16 rounded-[1.5rem] bg-slate-900 flex items-center justify-center shadow-md mb-4">
                  <Sparkles className="w-8 h-8 text-white" strokeWidth={1.5} />
                </div>
                <h2 className="font-extrabold text-slate-800 text-xl mb-1">Auszeit naht! 💛</h2>
                <p className="text-slate-500 text-[15px] leading-relaxed">
                  Euer Termin steht. Genießt die Vorfreude auf ein wenig Zeit zum Durchatmen.
                </p>
              </div>
            ) : (
              <div className="relative z-10">
                <div className="flex items-center gap-3 mb-2">
                  <h2 className="font-extrabold text-slate-800 text-xl tracking-tight">Zeit zum Durchatmen</h2>
                </div>
                <p className="text-slate-500 text-[15px] leading-relaxed mb-6">
                  Schön, dass du da bist. Der Alltag verlangt euch viel ab – gönn dir eine wohlverdiente Pause. Wir
                  kümmern uns um den Rest.
                </p>
                {/* Premium Dark Button (much more elegant than red) */}
                <Button
                  asChild
                  className="w-full rounded-2xl py-6 text-[15px] font-bold shadow-sm hover:shadow-md transition-all bg-slate-900 hover:bg-slate-800 text-white border-0"
                >
                  <Link to="/suche">
                    <Search className="w-5 h-5 mr-2 opacity-80" />
                    Sitter finden
                  </Link>
                </Button>
              </div>
            )}
          </div>
        </motion.div>

        {/* Children Quick Access */}
        {children.length > 0 && (
          <div className="mb-12 text-center">
            <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest px-1 mb-5 flex items-center justify-center gap-2">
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
                    className={`w-20 h-20 rounded-[2rem] bg-gradient-to-br ${childGradients[i % childGradients.length]} flex items-center justify-center shadow-sm group-hover:shadow-md group-active:scale-95 transition-all duration-300 group-hover:-translate-y-1`}
                  >
                    <Baby className="w-10 h-10 text-white" strokeWidth={1.5} />
                  </div>
                  <span className="text-[15px] font-bold mt-3 text-slate-700">{child.first_name}</span>
                </Link>
              ))}
            </div>
          </div>
        )}

        {/* The Hub: Action Grid */}
        <div className="grid grid-cols-2 gap-y-10 gap-x-4 mb-16">
          {actions.map((action) => (
            <Link
              key={action.label}
              to={action.href}
              className="group flex flex-col items-center text-center transition-all active:scale-95"
            >
              <div className="relative mb-3 flex items-center justify-center">
                <action.icon
                  className={`w-16 h-16 ${action.iconColor} drop-shadow-sm transition-transform duration-300 group-hover:scale-110 group-hover:-translate-y-1`}
                  strokeWidth={1.2}
                />
                {action.badge && (
                  <span className="absolute -top-1 -right-1 bg-rose-500 text-white text-[11px] font-black rounded-full h-6 min-w-[24px] flex items-center justify-center px-1 shadow-sm z-10">
                    {action.badge}
                  </span>
                )}
              </div>
              <span className="text-[15px] font-bold text-slate-800 leading-tight">{action.label}</span>
              <span className="text-[12px] text-slate-500 mt-1">{action.description}</span>
            </Link>
          ))}
        </div>

        {/* Mission & Roadmap Section */}
        <motion.div
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          className="p-7 rounded-[2rem] bg-slate-50 border border-slate-100 shadow-sm mb-10"
        >
          <div className="flex items-center gap-2 mb-3">
            <ShieldCheck className="w-5 h-5 text-sky-500" strokeWidth={2} />
            <h4 className="font-extrabold text-slate-800">Gegen die Bürokratie</h4>
          </div>
          <p className="text-[15px] text-slate-600 leading-relaxed mb-6">
            Ich bin selbst pflegender Vater. Ich weiß, wie der Staat uns hängen lässt. Meine Mission:
          </p>
          <div className="space-y-4">
            <div className="flex items-center gap-3 text-sm font-semibold text-slate-600">
              <div className="w-7 h-7 rounded-full bg-emerald-500 text-white flex items-center justify-center flex-shrink-0 shadow-sm">
                1
              </div>
              <span>Jetzt: Hilfe bei Verhinderungspflege (PDF)</span>
            </div>
            <div className="flex items-center gap-3 text-sm font-semibold text-slate-400">
              <div className="w-7 h-7 rounded-full bg-slate-200 text-slate-500 flex items-center justify-center flex-shrink-0">
                2
              </div>
              <span>In Arbeit: Sitter-Qualitätssiegel</span>
            </div>
            <div className="flex items-center gap-3 text-sm font-semibold text-slate-400">
              <div className="w-7 h-7 rounded-full bg-slate-200 text-slate-500 flex items-center justify-center flex-shrink-0">
                3
              </div>
              <span>Ziel: Direkte Abrechnung der 125€</span>
            </div>
          </div>
        </motion.div>

        {/* Footer-Link to Profile */}
        <div className="text-center pb-8">
          <Link
            to="/profile"
            className="text-xs font-bold text-slate-400 hover:text-slate-600 flex items-center justify-center gap-1 transition-colors"
          >
            Daten & Profil verwalten <ArrowRight className="w-3 h-3" />
          </Link>
        </div>
      </div>
    </ParentLayout>
  );
};

export default Dashboard;
