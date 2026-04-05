import { useState, useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import ParentLayout from "@/components/ParentLayout";
import { MessageSquare, Receipt, CalendarCheck, Loader2, Baby, ClipboardList, Heart } from "lucide-react";
import { motion } from "framer-motion";

interface ChildBubble {
  id: string;
  first_name: string;
}

interface ActionItem {
  label: string;
  description: string;
  href: string;
  icon: typeof MessageSquare;
  badge?: string | number;
  iconGradient: string;
}

// Pastel rainbow gradients for children cards (rotate through)
const childGradients = [
  "from-rose-200 to-pink-200",
  "from-amber-200 to-orange-200",
  "from-emerald-200 to-green-200",
  "from-sky-200 to-blue-200",
  "from-violet-200 to-purple-200",
  "from-fuchsia-200 to-pink-200",
];

const Dashboard = () => {
  const { user, profile, roles, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [children, setChildren] = useState<ChildBubble[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [budgetUsed, setBudgetUsed] = useState(0);
  const [upcomingCount, setUpcomingCount] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (authLoading) return;
    if (!user) { navigate("/auth"); return; }
    if (!roles.includes("eltern")) { navigate("/"); return; }
    fetchDashboardData();
  }, [user, roles, authLoading]);

  const fetchDashboardData = async () => {
    if (!user) return;
    setLoading(true);

    const [childrenRes, convRes, bookingsRes] = await Promise.all([
      supabase.from("children").select("id, first_name").eq("parent_id", user.id).order("created_at"),
      supabase.from("conversations").select("id").or(`parent_id.eq.${user.id},sitter_user_id.eq.${user.id}`),
      supabase.from("bookings")
        .select("sitter_earnings, total_price, hourly_rate_at_booking, start_time, end_time, status")
        .eq("parent_id", user.id)
        .in("status", ["confirmed", "completed", "pending"]),
    ]);

    if (childrenRes.data) setChildren(childrenRes.data);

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
      const total = confirmed.reduce((sum, b: any) => {
        if (b.sitter_earnings != null) return sum + Number(b.sitter_earnings);
        const rate = b.hourly_rate_at_booking ?? 0;
        const [sh, sm] = (b.start_time || "0:0").split(":").map(Number);
        const [eh, em] = (b.end_time || "0:0").split(":").map(Number);
        const hours = Math.max(0, (eh * 60 + em - (sh * 60 + sm)) / 60);
        return sum + rate * hours;
      }, 0);
      setBudgetUsed(total);

      const upcoming = bookingsRes.data.filter((b) => b.status === "confirmed" || b.status === "pending");
      setUpcomingCount(upcoming.length);
    }

    setLoading(false);
  };

  if (authLoading || loading) {
    return (
      <ParentLayout>
        <div className="flex items-center justify-center min-h-[60vh]">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      </ParentLayout>
    );
  }

  const firstName = profile?.full_name?.split(" ")[0] || "dort";

  const actions: ActionItem[] = [
    {
      label: "Nachrichten",
      description: unreadCount > 0 ? `${unreadCount} ungelesen` : "Keine neuen",
      href: "/nachrichten",
      icon: MessageSquare,
      badge: unreadCount > 0 ? unreadCount : undefined,
      iconGradient: "from-sky-200 to-blue-200",
    },
    {
      label: "Kassen-Budget",
      description: `${budgetUsed.toFixed(0)} € / 1.612 €`,
      href: "/abrechnung",
      icon: Receipt,
      badge: `${budgetUsed.toFixed(0)}€`,
      iconGradient: "from-emerald-200 to-teal-200",
    },
    {
      label: "Termine",
      description: upcomingCount > 0 ? `${upcomingCount} anstehend` : "Keine Termine",
      href: "/termine",
      icon: CalendarCheck,
      badge: upcomingCount > 0 ? upcomingCount : undefined,
      iconGradient: "from-amber-200 to-orange-200",
    },
    {
      label: "Meine Buchungen",
      description: "Abgeschlossene Einsätze",
      href: "/buchungen",
      icon: ClipboardList,
      iconGradient: "from-violet-200 to-purple-200",
    },
  ];

  return (
    <ParentLayout>
      <div className="container mx-auto px-4 max-w-lg relative">
        {/* Soft background orbs */}
        <div className="absolute inset-0 pointer-events-none overflow-hidden -z-10">
          <div className="absolute -top-32 -right-32 w-64 h-64 rounded-full bg-gradient-to-br from-rose-100/30 to-pink-100/20 blur-3xl" />
          <div className="absolute -bottom-32 -left-32 w-72 h-72 rounded-full bg-gradient-to-br from-sky-100/30 to-blue-100/20 blur-3xl" />
        </div>

        {/* Greeting with heart */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="mb-8 text-center"
        >
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-gradient-to-br from-rose-200 to-pink-200 mb-3 shadow-sm">
            <Heart className="w-7 h-7 text-rose-500" />
          </div>
          <h1 className="font-heading text-2xl md:text-3xl font-bold text-foreground">
            Hallo {firstName}! 🌈
          </h1>
          <p className="text-muted-foreground mt-1 text-sm">
            Schön, dass du da bist. Was möchtest du heute tun?
          </p>
        </motion.div>

        {/* Child cards */}
        {children.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.1 }}
            className="grid grid-cols-2 gap-4 mb-6"
          >
            {children.map((child, i) => (
              <Link
                key={child.id}
                to={`/kind/${child.id}`}
                className="group flex flex-col items-center text-center p-5 rounded-3xl bg-card border border-border/60 hover:shadow-lg hover:-translate-y-1 transition-all duration-300 active:scale-[0.97]"
              >
                <div className={`w-18 h-18 w-[72px] h-[72px] rounded-full bg-gradient-to-br ${childGradients[i % childGradients.length]} flex items-center justify-center mb-3 shadow-sm transition-transform duration-300 group-hover:scale-110`}>
                  <Baby className="w-9 h-9 text-foreground/60" />
                </div>
                <span className="text-sm font-semibold text-foreground">
                  {child.first_name}
                </span>
                <span className="text-[11px] text-muted-foreground mt-0.5">
                  Infos & Bedürfnisse
                </span>
              </Link>
            ))}
          </motion.div>
        )}

        {/* Rainbow divider */}
        <div className="h-1 rounded-full rainbow-gradient opacity-30 mb-6" />

        {/* Action grid */}
        <div className="grid grid-cols-2 gap-4">
          {actions.map((action, i) => (
            <motion.div
              key={action.label}
              initial={{ opacity: 0, scale: 0.93 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.35, delay: 0.15 + i * 0.07 }}
            >
              <Link
                to={action.href}
                className="group flex flex-col items-center text-center p-5 rounded-3xl bg-card border border-border/60 hover:shadow-lg hover:-translate-y-1 transition-all duration-300 active:scale-[0.97]"
              >
                <div className={`relative w-[72px] h-[72px] rounded-full bg-gradient-to-br ${action.iconGradient} flex items-center justify-center mb-3 shadow-sm transition-transform duration-300 group-hover:scale-110`}>
                  <action.icon className="w-8 h-8 text-foreground/60" />
                  {action.badge != null && (
                    <span className="absolute -top-1 -right-1 bg-destructive text-destructive-foreground text-[10px] font-bold rounded-full min-w-[22px] h-[22px] flex items-center justify-center px-1 shadow-sm">
                      {typeof action.badge === "number" && action.badge > 9
                        ? "9+"
                        : action.badge}
                    </span>
                  )}
                </div>
                <span className="text-sm font-semibold text-foreground">
                  {action.label}
                </span>
                <span className="text-[11px] text-muted-foreground mt-0.5">
                  {action.description}
                </span>
              </Link>
            </motion.div>
          ))}
        </div>
      </div>
    </ParentLayout>
  );
};

export default Dashboard;
