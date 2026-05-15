import { ReactNode, useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Home, Search, MessageSquare, User, LayoutDashboard, ArrowLeft, Sparkles, Shield, LogOut, Star } from "lucide-react";
import { motion } from "framer-motion";
import { useAuth } from "@/hooks/useAuth";
import { useUnreadCount } from "@/hooks/useUnreadCount";
import { cn } from "@/lib/utils";

import RouteSkeleton from "@/components/layout/RouteSkeleton";

interface AppShellProps {
  children: ReactNode;
  /** Show back button instead of logo */
  backTo?: string;
  /** Custom page title in top bar */
  title?: string;
  /** Hide bottom tabs (e.g. for auth, onboarding) */
  hideTabs?: boolean;
  /** Override page background classes (defaults to bg-background) */
  bgClassName?: string;
}

const AppShell = ({ children, backTo, title, hideTabs = false, bgClassName = "bg-background" }: AppShellProps) => {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, roles, signOut } = useAuth();
  const unreadCount = useUnreadCount();
  const [scrolled, setScrolled] = useState(false);
  const [isRouteSwitching, setIsRouteSwitching] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 10);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Show skeleton briefly on route change to smooth out content mount jank
  useEffect(() => {
    setIsRouteSwitching(true);
    const t = window.setTimeout(() => setIsRouteSwitching(false), 250);
    return () => window.clearTimeout(t);
  }, [location.pathname]);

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
    <div className={cn("min-h-screen flex flex-col", bgClassName)}>
      {/* Top Bar */}
      <motion.header
        initial={typeof window !== "undefined" && sessionStorage.getItem("headerAnimated") ? false : { y: -64, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
        onAnimationComplete={() => {
          if (typeof window !== "undefined") sessionStorage.setItem("headerAnimated", "true");
        }}
        className={cn(
          "fixed top-0 left-0 right-0 z-50 bg-gradient-to-r from-emerald-600 to-sky-500 px-5 py-3 h-16 flex items-center justify-between transition-all duration-300 safe-area-pt",
          scrolled
            ? "shadow-xl shadow-emerald-500/20 backdrop-blur-sm"
            : "shadow-lg shadow-emerald-500/20"
        )}
      >
        {/* Left: Logo or Back */}
        <div className="flex items-center gap-2 flex-1 min-w-0">
          {backTo ? (
            <button
              onClick={() => navigate(backTo)}
              className="flex items-center gap-1.5 text-white/90 hover:text-white transition-colors min-h-11 min-w-11 p-2"
            >
              <ArrowLeft className="w-5 h-5" />
              {title && <span className="text-sm font-medium">Zurück</span>}
            </button>
          ) : (
            <Link to={user ? "/dashboard" : "/"} className="flex items-center gap-2">
              <div className="w-9 h-9 rounded-xl bg-white/20 backdrop-blur-sm border border-white/30 flex items-center justify-center flex-shrink-0">
                <Sparkles className="w-5 h-5 text-white" strokeWidth={2} />
              </div>
              <span className="text-white font-bold text-xl tracking-tight leading-none">
                inkludly
              </span>
            </Link>
          )}
        </div>

        {/* Center: Title or Pionier badge */}
        <div className="flex-shrink-0">
          {title ? (
            <h1 className="font-heading font-bold text-white text-base truncate max-w-[160px]">
              {title}
            </h1>
          ) : (
            user && (
              <div className="px-3 py-1.5 rounded-full bg-white/15 backdrop-blur-sm border border-white/30 flex items-center gap-1.5 transition-all duration-200 hover:bg-white/25 hover:scale-[1.02]">
                <Star className="w-3 h-3 text-violet-200 fill-violet-200" />
                <span className="text-white font-bold text-xs tracking-wide whitespace-nowrap">
                  Pionier · Kostenlos
                </span>
              </div>
            )
          )}
        </div>

        {/* Right: Action */}
        <div className="flex justify-end flex-1">
          {user && (
            <button
              onClick={signOut}
              className="min-h-11 min-w-11 p-2 rounded-xl bg-white/10 backdrop-blur-sm flex items-center justify-center hover:bg-white/20 transition-colors"
              title="Abmelden"
              aria-label="Abmelden"
            >
              <LogOut className="w-4 h-4 text-white/80" />
            </button>
          )}
        </div>
      </motion.header>

      {/* Rainbow accent stripe directly under the header */}
      <div className="fixed top-16 left-0 right-0 z-40 h-[3px] w-full bg-gradient-to-r from-rose-400 via-amber-300 via-emerald-400 via-sky-400 to-violet-400" />

      {/* Main Content */}
      <main className={cn("flex-1 pt-16", !hideTabs && "pb-20")}>
        <motion.div
          key={location.pathname}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, ease: "easeOut" }}
        >
          {isRouteSwitching ? <RouteSkeleton /> : children}
        </motion.div>
        
      </main>

      {/* Bottom Tab Bar */}
      {!hideTabs && (
        <nav className="fixed bottom-0 left-0 right-0 z-50 bg-white border-t border-slate-100 shadow-[0_-4px_24px_rgba(0,0,0,0.08)] safe-area-pb">
          <div className="flex items-center justify-around h-[72px] max-w-lg mx-auto px-2">
            {tabs.map((tab) => {
              const path = location.pathname;
              const isHome = tab.href === "/dashboard" || tab.href === "/";
              const active = isHome
                ? path === tab.href || (tab.href === "/dashboard" && path === "/")
                : path === tab.href || path.startsWith(tab.href + "/") || path.startsWith(tab.href);
              const showDot = tab.href === "/nachrichten" && unreadCount > 0;
              return (
                <Link
                  key={tab.href}
                  to={tab.href}
                  className="relative flex items-center justify-center min-w-[60px]"
                >
                  <motion.div
                    whileTap={{ scale: 0.92 }}
                    animate={active ? { scale: 1.05 } : { scale: 1 }}
                    transition={{ type: "spring", stiffness: 400, damping: 25 }}
                    className={cn(
                      "relative flex flex-col items-center gap-1",
                      active &&
                        "px-4 py-2 rounded-2xl bg-emerald-500 shadow-lg shadow-emerald-500/30 text-white"
                    )}
                  >
                    <tab.icon
                      className={cn(
                        "w-5 h-5",
                        active ? "text-white" : "text-slate-500"
                      )}
                    />
                    <span
                      className={cn(
                        "text-xs uppercase tracking-widest",
                        active
                          ? "text-white font-bold"
                          : "text-slate-500 font-medium"
                      )}
                    >
                      {tab.label}
                    </span>
                    {showDot && (
                      <span className="absolute top-1 right-3 w-2 h-2 bg-rose-500 rounded-full" />
                    )}
                  </motion.div>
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
