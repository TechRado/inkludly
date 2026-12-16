import { ReactNode, useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Home, Search, MessageSquare, User, LayoutDashboard, ArrowLeft, Shield, LogOut, Star } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useUnreadCount } from "@/hooks/useUnreadCount";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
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
  const [isRouteSwitching, setIsRouteSwitching] = useState(false);

  useEffect(() => {
    setIsRouteSwitching(true);
    const t = window.setTimeout(() => setIsRouteSwitching(false), 250);
    return () => window.clearTimeout(t);
  }, [location.pathname]);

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

  const showSpectrum = location.pathname === "/";

  return (
    <div className={cn("min-h-screen flex flex-col", bgClassName)}>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-skip focus:bg-primary focus:px-4 focus:py-3 focus:text-primary-foreground"
      >
        Zum Inhalt springen
      </a>

      <header className="sticky top-0 z-header flex h-header items-center justify-between border-b border-border bg-background/95 px-5">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          {backTo ? (
            <Button variant="ghost" size="icon" onClick={() => navigate(backTo)} aria-label="Zurück">
              <ArrowLeft />
            </Button>
          ) : (
            <Link to={user ? "/dashboard" : "/"} className="font-display text-[1.75rem] leading-none text-foreground">
              inkludly
            </Link>
          )}
          {title && <p className="truncate font-sans text-body font-semibold text-foreground">{title}</p>}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {!title && user && (
            <span className="inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-3 py-1.5 text-label text-foreground">
              <Star className="h-4 w-4" aria-hidden="true" />
              Pionier · Kostenlos
            </span>
          )}
          {user && (
            <Button variant="ghost" size="icon" onClick={signOut} aria-label="Abmelden">
              <LogOut />
            </Button>
          )}
        </div>
      </header>

      {showSpectrum && <div className="spectrum-rule" aria-hidden="true" />}

      <main id="main" className={cn("flex-1", !hideTabs && "pb-bottom-nav")}>
        {isRouteSwitching ? <RouteSkeleton /> : children}
      </main>

      {!hideTabs && (
        <nav className="fixed bottom-0 left-0 right-0 z-bottom-nav border-t border-border bg-card pb-[env(safe-area-inset-bottom)]">
          <div className="mx-auto flex h-bottom-nav max-w-lg items-center justify-around px-2">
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
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "relative flex min-h-14 min-w-16 flex-col items-center justify-center gap-1 active:scale-[0.97] motion-reduce:transform-none",
                    active ? "font-semibold text-foreground" : "text-muted-foreground",
                  )}
                >
                  {active && <span className="absolute inset-x-2 top-0 h-[3px] bg-foreground" aria-hidden="true" />}
                  <tab.icon className="h-6 w-6" aria-hidden="true" />
                  <span className="text-label">{tab.label}</span>
                  {showDot && (
                    <>
                      <span className="absolute right-3 top-2 h-2 w-2 rounded-full bg-destructive" aria-hidden="true" />
                      <span className="sr-only">, ungelesene Nachrichten</span>
                    </>
                  )}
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
