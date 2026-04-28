import { ReactNode, useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Home, Search, MessageSquare, User, LayoutDashboard, ArrowLeft, Sparkles, Shield, LogOut, Star } from "lucide-react";
import { motion } from "framer-motion";
import { useAuth } from "@/hooks/useAuth";
import { useUnreadCount } from "@/hooks/useUnreadCount";
import { cn } from "@/lib/utils";
import Footer from "@/components/Footer";

interface AppShellProps {
  children: ReactNode;
  /** Show back button instead of logo */
  backTo?: string;
  /** Custom page title in top bar */
  title?: string;
  /** Hide bottom tabs (e.g. for auth, onboarding) */
  hideTabs?: boolean;
}

const AppShell = ({ children, backTo, title, hideTabs = false }: AppShellProps) => {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, roles, signOut } = useAuth();
  const unreadCount = useUnreadCount();
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 10);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const isEltern = roles.includes("eltern");
  const isFachkraft = roles.includes("fachkraft");
  const isAdmin = roles.includes("admin");

  const tabs = user
    ? isAdmin
      ? [
          { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
          { label: "Nachrichten", href: "/nachrichten", icon: MessageSquare },
          { label: "Admin", href: "/admin", icon: Shield },
          { label: "Profil", href: isFachkraft ? "/sitter/profil" : "/eltern/profil", icon: User },
        ]
      : isFachkraft
        ? [
            { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
            { label: "Nachrichten", href: "/nachrichten", icon: MessageSquare },
            { label: "Profil", href: "/sitter/profil", icon: User },
          ]
        : [
            { label: "Home", href: "/dashboard", icon: Home },
            { label: "Suche", href: "/suche", icon: Search },
            { label: "Nachrichten", href: "/nachrichten", icon: MessageSquare },
            { label: "Profil", href: "/eltern/profil", icon: User },
          ]
    : [
        { label: "Home", href: "/", icon: Home },
        { label: "Suche", href: "/suche", icon: Search },
        { label: "Anmelden", href: "/auth", icon: User },
      ];

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Top Bar */}
      <motion.header
        initial={{ y: -64, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
        className={cn(
          "fixed top-0 left-0 right-0 z-50 bg-gradient-to-r from-emerald-600 to-sky-500 px-5 py-3 h-16 flex items-center justify-between transition-all duration-300 safe-area-pt",
          scrolled
            ? "shadow-xl shadow-emerald-500/20 backdrop-blur-sm"
            : "shadow-lg shadow-emerald-500/20"
        )}
      >
        {backTo ? (
          <button
            onClick={() => navigate(backTo)}
            className="flex items-center gap-1.5 text-white/90 hover:text-white transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
            {title && <span className="text-sm font-medium">Zurück</span>}
          </button>
        ) : (
          <Link to={user ? "/dashboard" : "/"} className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-white/20 backdrop-blur-sm border border-white/30 flex items-center justify-center">
              <Sparkles className="w-5 h-5 text-white" strokeWidth={2} />
            </div>
            <span className="text-white font-black text-xl tracking-tight leading-none">
              inkludly
            </span>
          </Link>
        )}

        {title ? (
          <h1 className="absolute left-1/2 -translate-x-1/2 font-heading font-bold text-white text-base truncate max-w-[200px]">
            {title}
          </h1>
        ) : (
          user && (
            <div className="absolute left-1/2 -translate-x-1/2 px-3 py-1.5 rounded-full bg-white/15 backdrop-blur-sm border border-white/30 flex items-center gap-1.5 transition-all duration-200 hover:bg-white/25 hover:scale-[1.02]">
              <Star className="w-3 h-3 text-yellow-300 fill-yellow-300" />
              <span className="text-white font-bold text-xs tracking-wide">
                Pionier · Kostenlos
              </span>
            </div>
          )
        )}

        <div className="ml-auto flex items-center gap-2">
          {user && (
            <button
              onClick={signOut}
              className="w-9 h-9 rounded-xl bg-white/10 backdrop-blur-sm flex items-center justify-center hover:bg-white/20 transition-colors"
              title="Abmelden"
              aria-label="Abmelden"
            >
              <LogOut className="w-4 h-4 text-white/80" />
            </button>
          )}
        </div>
      </motion.header>

      {/* Main Content */}
      <main className={cn("flex-1 pt-16", !hideTabs && "pb-20")}>
        <motion.div
          key={location.pathname}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, ease: "easeOut" }}
        >
          {children}
        </motion.div>
        <Footer />
      </main>

      {/* Bottom Tab Bar */}
      {!hideTabs && (
        <nav className="fixed bottom-0 left-0 right-0 z-50 bg-card/95 backdrop-blur-lg border-t border-border safe-area-pb">
          <div className="flex items-center justify-around h-16 max-w-lg mx-auto">
            {tabs.map((tab) => {
              const active = location.pathname === tab.href ||
                (tab.href === "/dashboard" && location.pathname === "/") ||
                (tab.href !== "/" && tab.href !== "/dashboard" && location.pathname.startsWith(tab.href));
              return (
                <Link
                  key={tab.href}
                  to={tab.href}
                  className={cn(
                    "relative flex flex-col items-center gap-0.5 px-3 py-1.5 rounded-lg transition-colors min-w-[60px]",
                    active
                      ? "text-primary"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {active && (
                    <motion.div
                      layoutId="tab-indicator"
                      className="absolute -top-px left-2 right-2 h-0.5 rounded-full bg-primary"
                      transition={{ type: "spring", stiffness: 380, damping: 30 }}
                    />
                  )}
                  <motion.div
                    whileTap={{ scale: 0.85 }}
                    transition={{ duration: 0.1 }}
                    className="relative"
                  >
                    <tab.icon className={cn("w-5 h-5", active && "stroke-[2.5]")} />
                    {tab.href === "/nachrichten" && unreadCount > 0 && (
                      <span className="absolute -top-1.5 -right-2.5 bg-destructive text-destructive-foreground text-[10px] font-bold rounded-full min-w-[18px] h-[18px] flex items-center justify-center px-1">
                        {unreadCount > 99 ? "99+" : unreadCount}
                      </span>
                    )}
                  </motion.div>
                  <span className="text-[10px] font-medium">{tab.label}</span>
                </Link>
              );
            })}
          </div>
        </nav>
      )}
    </div>
  );
};

export default AppShell;
