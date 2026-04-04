import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { Menu, X, Shield, MessageSquare, Search, User, LogOut, LayoutDashboard } from "lucide-react";
import { Button } from "@/components/ui/button";
import { motion, AnimatePresence } from "framer-motion";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";

const Navbar = () => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { user, roles, signOut } = useAuth();
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    if (!user) { setUnreadCount(0); return; }

    const fetchUnread = async () => {
      // Get conversations for this user
      const { data: convs } = await supabase
        .from("conversations")
        .select("id")
        .or(`parent_id.eq.${user.id},sitter_user_id.eq.${user.id}`);

      if (!convs || convs.length === 0) return;

      const convIds = convs.map((c) => c.id);
      const { count } = await supabase
        .from("messages")
        .select("id", { count: "exact", head: true })
        .in("conversation_id", convIds)
        .neq("sender_id", user.id)
        .is("read_at", null);

      setUnreadCount(count ?? 0);
    };

    fetchUnread();

    // Realtime subscription for new messages
    const channel = supabase
      .channel("navbar-unread")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages" }, () => {
        fetchUnread();
      })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "messages" }, () => {
        fetchUnread();
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [user]);

  const isEltern = roles.includes("eltern");
  const isFachkraft = roles.includes("fachkraft");
  const isAdmin = roles.includes("admin");

  const profileLink = isFachkraft ? "/sitter/profil" : isEltern ? "/eltern/profil" : null;

  const navLinks = [
    { label: "Fachkraft suchen", href: "/suche", icon: Search },
    ...(user
      ? [
          ...(isEltern ? [{ label: "Mein Dashboard", href: "/dashboard", icon: LayoutDashboard }] : []),
          { label: "Nachrichten", href: "/nachrichten", icon: MessageSquare, badge: unreadCount },
          ...(profileLink ? [{ label: "Mein Profil", href: profileLink, icon: User }] : []),
          ...(isAdmin ? [{ label: "Admin", href: "/admin", icon: Shield }] : []),
        ]
      : []),
  ];

  return (
    <nav className="fixed top-0 left-0 right-0 z-50 bg-card/80 backdrop-blur-lg border-b border-border">
      <div className="container mx-auto flex items-center justify-between h-16 px-4">
        <Link to="/" className="flex items-center gap-2">
          <div className="w-9 h-9 rounded-lg hero-gradient flex items-center justify-center">
            <Shield className="w-5 h-5 text-primary-foreground" />
          </div>
          <div className="flex flex-col">
            <span className="font-heading font-bold text-lg text-foreground leading-none">SpezialSitter</span>
            <div className="rainbow-gradient h-[2px] w-full rounded-full mt-0.5" />
          </div>
        </Link>

        <div className="hidden md:flex items-center gap-5">
          {navLinks.map((link) => (
            <Link
              key={link.href}
              to={link.href}
              className="relative flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
            >
              {"icon" in link && link.icon && <link.icon className="w-4 h-4" />}
              {link.label}
              {"badge" in link && (link as any).badge > 0 && (
                <span className="absolute -top-2 -right-3 bg-destructive text-destructive-foreground text-[10px] font-bold rounded-full w-5 h-5 flex items-center justify-center">
                  {(link as any).badge > 9 ? "9+" : (link as any).badge}
                </span>
              )}
            </Link>
          ))}
        </div>

        <div className="hidden md:flex items-center gap-3">
          {user ? (
            <Button variant="ghost" size="sm" onClick={signOut} className="flex items-center gap-1.5">
              <LogOut className="w-4 h-4" />
              Abmelden
            </Button>
          ) : (
            <>
              <Button variant="ghost" size="sm" asChild>
                <Link to="/login">Anmelden</Link>
              </Button>
              <Button size="sm" asChild>
                <Link to="/registrieren">Jetzt registrieren</Link>
              </Button>
            </>
          )}
        </div>

        <div className="md:hidden flex items-center gap-2">
          {user && unreadCount > 0 && (
            <Link to="/nachrichten" className="relative p-2">
              <MessageSquare className="w-5 h-5 text-foreground" />
              <span className="absolute top-0.5 right-0.5 bg-destructive text-destructive-foreground text-[9px] font-bold rounded-full w-4 h-4 flex items-center justify-center">
                {unreadCount > 9 ? "9+" : unreadCount}
              </span>
            </Link>
          )}
          <button
            className="text-foreground"
            onClick={() => setMobileOpen(!mobileOpen)}
            aria-label="Menü öffnen"
          >
            {mobileOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="md:hidden bg-card border-b border-border overflow-hidden"
          >
            <div className="px-4 py-4 flex flex-col gap-3">
              {navLinks.map((link) => (
                <Link
                  key={link.href}
                  to={link.href}
                  className="flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground py-2"
                  onClick={() => setMobileOpen(false)}
                >
                  {"icon" in link && link.icon && <link.icon className="w-4 h-4" />}
                  {link.label}
                  {"badge" in link && (link as any).badge > 0 && (
                    <span className="bg-destructive text-destructive-foreground text-[10px] font-bold rounded-full w-5 h-5 flex items-center justify-center ml-1">
                      {(link as any).badge > 9 ? "9+" : (link as any).badge}
                    </span>
                  )}
                </Link>
              ))}
              <hr className="border-border" />
              {user ? (
                <Button variant="ghost" size="sm" onClick={() => { signOut(); setMobileOpen(false); }} className="justify-start gap-2">
                  <LogOut className="w-4 h-4" />
                  Abmelden
                </Button>
              ) : (
                <>
                  <Button variant="ghost" size="sm" asChild>
                    <Link to="/login" onClick={() => setMobileOpen(false)}>Anmelden</Link>
                  </Button>
                  <Button size="sm" asChild>
                    <Link to="/registrieren" onClick={() => setMobileOpen(false)}>Jetzt registrieren</Link>
                  </Button>
                </>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </nav>
  );
};

export default Navbar;
