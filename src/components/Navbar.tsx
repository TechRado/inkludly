import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { Menu, X, Heart, MessageSquare, Search, User, LogOut, LayoutDashboard, Shield } from "lucide-react";
import { Button } from "@/components/ui/button";
import { motion, AnimatePresence } from "framer-motion";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";

const Navbar = () => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { user, roles, signOut } = useAuth();
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    if (!user) {
      setUnreadCount(0);
      return;
    }

    const fetchUnread = async () => {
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

    const channel = supabase
      .channel("navbar-unread")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages" }, () => {
        fetchUnread();
      })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "messages" }, () => {
        fetchUnread();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user]);

  const isEltern = roles.includes("eltern");
  const isFachkraft = roles.includes("fachkraft");
  const isAdmin = roles.includes("admin");

  const profileLink = isFachkraft ? "/sitter/profil" : isEltern ? "/eltern/profil" : null;

  const navLinks = [
    { label: "Sitter finden", href: "/suche", icon: Search },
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
    <nav className="fixed top-0 left-0 right-0 z-50 bg-white/80 backdrop-blur-lg border-b border-rose-50">
      <div className="container mx-auto flex items-center justify-between h-16 px-4 md:px-6">
        {/* Logo / Brand */}
        <Link to="/" className="flex items-center gap-2.5 transition-transform active:scale-95">
          <div className="w-9 h-9 rounded-full bg-gradient-to-br from-rose-200 to-amber-200 flex items-center justify-center shadow-sm">
            <Heart className="w-5 h-5 text-rose-600 fill-rose-100" strokeWidth={1.5} />
          </div>
          <div className="flex flex-col">
            <span className="font-heading font-extrabold text-[22px] text-slate-800 leading-none tracking-tight">
              inkludly<span className="text-rose-500">.</span>
            </span>
          </div>
        </Link>

        {/* Desktop Navigation Links */}
        <div className="hidden md:flex items-center gap-2">
          {navLinks.map((link) => (
            <Link
              key={link.href}
              to={link.href}
              className="group relative flex items-center gap-2.5 px-3 py-2 text-[15px] font-semibold text-slate-500 hover:text-slate-800 transition-colors rounded-2xl hover:bg-rose-50/40"
            >
              {"icon" in link && link.icon && (
                <div className="w-8 h-8 rounded-full bg-gradient-to-br from-rose-50 to-amber-50 group-hover:from-rose-100 group-hover:to-amber-100 border border-rose-100/50 flex items-center justify-center transition-all shadow-sm">
                  <link.icon
                    className="w-4 h-4 text-rose-400 fill-rose-100/50 group-hover:text-rose-500 group-hover:fill-rose-200 transition-all"
                    strokeWidth={1.5}
                  />
                </div>
              )}
              {link.label}
              {"badge" in link && (link as any).badge > 0 && (
                <span className="absolute top-1 right-1 bg-rose-500 text-white text-[10px] font-bold rounded-full min-w-[18px] h-[18px] flex items-center justify-center px-1 shadow-sm border border-white z-10">
                  {(link as any).badge > 9 ? "9+" : (link as any).badge}
                </span>
              )}
            </Link>
          ))}
        </div>

        {/* Desktop Actions */}
        <div className="hidden md:flex items-center gap-3">
          {user ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={signOut}
              className="group flex items-center gap-2.5 text-slate-500 hover:text-slate-800 rounded-xl hover:bg-rose-50/40 py-5"
            >
              <div className="w-8 h-8 rounded-full bg-gradient-to-br from-rose-50 to-amber-50 group-hover:from-rose-100 group-hover:to-amber-100 border border-rose-100/50 flex items-center justify-center transition-all shadow-sm">
                <LogOut
                  className="w-4 h-4 text-rose-400 fill-rose-100/50 group-hover:text-rose-500 group-hover:fill-rose-200 transition-all"
                  strokeWidth={1.5}
                />
              </div>
              Abmelden
            </Button>
          ) : (
            <>
              <Button
                variant="ghost"
                size="sm"
                className="rounded-xl text-slate-600 font-semibold hover:bg-rose-50/50"
                asChild
              >
                <Link to="/login">Anmelden</Link>
              </Button>
              <Button
                size="sm"
                className="rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold shadow-sm"
                asChild
              >
                <Link to="/registrieren">Registrieren</Link>
              </Button>
            </>
          )}
        </div>

        {/* Mobile Navigation Icons */}
        <div className="md:hidden flex items-center gap-3">
          {user && unreadCount > 0 && (
            <Link to="/nachrichten" className="relative p-1 group">
              <div className="w-10 h-10 rounded-full bg-gradient-to-br from-rose-50 to-amber-50 border border-rose-100/50 flex items-center justify-center shadow-sm">
                <MessageSquare className="w-5 h-5 text-rose-400 fill-rose-100/50" strokeWidth={1.5} />
              </div>
              <span className="absolute top-0 right-0 bg-rose-500 text-white text-[10px] font-bold rounded-full w-[18px] h-[18px] flex items-center justify-center border-2 border-white shadow-sm">
                {unreadCount > 9 ? "9+" : unreadCount}
              </span>
            </Link>
          )}
          <button
            className="w-10 h-10 rounded-full bg-gradient-to-br from-rose-50 to-amber-50 border border-rose-100/50 flex items-center justify-center shadow-sm active:scale-95 transition-transform"
            onClick={() => setMobileOpen(!mobileOpen)}
            aria-label="Menü öffnen"
          >
            {mobileOpen ? (
              <X className="w-5 h-5 text-rose-500" strokeWidth={1.5} />
            ) : (
              <Menu className="w-5 h-5 text-rose-500" strokeWidth={1.5} />
            )}
          </button>
        </div>
      </div>

      {/* Mobile Menu Dropdown */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="md:hidden bg-white border-b border-rose-50 overflow-hidden shadow-lg absolute w-full"
          >
            <div className="px-4 py-4 flex flex-col gap-1">
              {navLinks.map((link) => (
                <Link
                  key={link.href}
                  to={link.href}
                  className="group flex items-center gap-3 text-[15px] font-semibold text-slate-600 hover:text-slate-900 py-3 px-3 rounded-2xl hover:bg-rose-50/50 transition-colors"
                  onClick={() => setMobileOpen(false)}
                >
                  {"icon" in link && link.icon && (
                    <div className="w-9 h-9 rounded-full bg-gradient-to-br from-rose-50 to-amber-50 border border-rose-100/50 flex items-center justify-center transition-all shadow-sm">
                      <link.icon
                        className="w-[18px] h-[18px] text-rose-400 fill-rose-100/50 group-hover:text-rose-500 group-hover:fill-rose-200 transition-colors"
                        strokeWidth={1.5}
                      />
                    </div>
                  )}
                  {link.label}
                  {"badge" in link && (link as any).badge > 0 && (
                    <span className="bg-rose-500 text-white text-[11px] font-bold rounded-full min-w-[20px] h-5 flex items-center justify-center px-1 ml-auto shadow-sm">
                      {(link as any).badge > 9 ? "9+" : (link as any).badge}
                    </span>
                  )}
                </Link>
              ))}

              <div className="h-px bg-rose-50 my-3 mx-2" />

              {user ? (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    signOut();
                    setMobileOpen(false);
                  }}
                  className="group justify-start gap-3 py-6 px-3 text-slate-500 hover:text-slate-900 rounded-2xl hover:bg-rose-50/50"
                >
                  <div className="w-9 h-9 rounded-full bg-gradient-to-br from-rose-50 to-amber-50 border border-rose-100/50 flex items-center justify-center transition-all shadow-sm">
                    <LogOut
                      className="w-[18px] h-[18px] text-rose-400 fill-rose-100/50 group-hover:text-rose-500 group-hover:fill-rose-200 transition-colors"
                      strokeWidth={1.5}
                    />
                  </div>
                  <span className="text-[15px] font-semibold">Abmelden</span>
                </Button>
              ) : (
                <div className="flex flex-col gap-3 pt-2 px-2">
                  <Button
                    variant="outline"
                    className="w-full rounded-2xl py-6 border-slate-200 text-slate-700 font-semibold"
                    asChild
                  >
                    <Link to="/login" onClick={() => setMobileOpen(false)}>
                      Anmelden
                    </Link>
                  </Button>
                  <Button
                    className="w-full rounded-2xl py-6 bg-slate-900 hover:bg-slate-800 text-white font-bold"
                    asChild
                  >
                    <Link to="/registrieren" onClick={() => setMobileOpen(false)}>
                      Jetzt registrieren
                    </Link>
                  </Button>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </nav>
  );
};

export default Navbar;
