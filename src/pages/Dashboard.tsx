import { useState, useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import ParentLayout from "@/components/ParentLayout";
import { MessageSquare, Receipt, CalendarCheck, Loader2, Baby, ClipboardList } from "lucide-react";
import { cn } from "@/lib/utils";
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
  color: string;
}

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

    // Parallel fetches
    const [childrenRes, convRes, bookingsRes] = await Promise.all([
      supabase.from("children").select("id, first_name").eq("parent_id", user.id).order("created_at"),
      supabase.from("conversations").select("id").or(`parent_id.eq.${user.id},sitter_user_id.eq.${user.id}`),
      supabase.from("bookings")
        .select("sitter_earnings, total_price, hourly_rate_at_booking, start_time, end_time, status")
        .eq("parent_id", user.id)
        .in("status", ["confirmed", "completed", "pending"]),
    ]);

    // Children
    if (childrenRes.data) setChildren(childrenRes.data);

    // Unread messages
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

    // Budget & upcoming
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
      color: "bg-primary/10 text-primary",
    },
    {
      label: "Kassen-Budget",
      description: `${budgetUsed.toFixed(0)} € / 1.612 €`,
      href: "/abrechnung",
      icon: Receipt,
      badge: `${budgetUsed.toFixed(0)}€`,
      color: "bg-sage/10 text-sage",
    },
    {
      label: "Termine",
      description: upcomingCount > 0 ? `${upcomingCount} anstehend` : "Keine Termine",
      href: "/eltern/profil",
      icon: CalendarCheck,
      badge: upcomingCount > 0 ? upcomingCount : undefined,
      color: "bg-primary/10 text-primary",
    },
    {
      label: "Meine Buchungen",
      description: "Abgeschlossene Buchungen",
      href: "/eltern/profil",
      icon: ClipboardList,
      color: "bg-warm/10 text-warm",
    },
  ];

  return (
    <ParentLayout>
      <div className="container mx-auto px-4 max-w-lg">
        {/* Greeting */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="mb-8"
        >
          <h1 className="font-heading text-2xl md:text-3xl font-bold text-foreground">
            Hallo {firstName}! 👋
          </h1>
          <p className="text-muted-foreground mt-1 text-sm">
            Was möchtest du heute tun?
          </p>
        </motion.div>

        {/* Child bubbles */}
        {children.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.1 }}
            className="grid grid-cols-2 gap-4 mb-8"
          >
            {children.map((child) => (
              <Link
                key={child.id}
                to="/eltern/profil"
                className="group flex flex-col items-center text-center p-6 rounded-2xl bg-card border border-border hover:border-primary/30 hover:shadow-md transition-all duration-200 active:scale-[0.97]"
              >
                <div className="w-16 h-16 rounded-full bg-primary/10 border-2 border-primary/20 flex items-center justify-center mb-3 transition-transform duration-200 group-hover:scale-110">
                  <Baby className="w-8 h-8 text-primary" />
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

        {/* Action grid */}
        <div className="grid grid-cols-2 gap-4">
          {actions.map((action, i) => (
            <motion.div
              key={action.label}
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.3, delay: 0.15 + i * 0.07 }}
            >
              <Link
                to={action.href}
                className="group flex flex-col items-center text-center p-6 rounded-2xl bg-card border border-border hover:border-primary/30 hover:shadow-md transition-all duration-200 active:scale-[0.97]"
              >
                <div
                  className={cn(
                    "relative w-16 h-16 rounded-full flex items-center justify-center mb-3 transition-transform duration-200 group-hover:scale-110",
                    action.color
                  )}
                >
                  <action.icon className="w-7 h-7" />
                  {action.badge != null && (
                    <span className="absolute -top-1 -right-1 bg-destructive text-destructive-foreground text-[10px] font-bold rounded-full min-w-[22px] h-[22px] flex items-center justify-center px-1">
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
