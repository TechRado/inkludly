import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { Menu, X, Heart, MessageSquare, Search, User, LogOut, LayoutDashboard, Shield, Receipt } from "lucide-react";
import NotificationBell from "@/components/NotificationBell";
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

  // Farb-Paletten für die einzelnen Menüpunkte (Color-Coding)
  const navLinks = [
    {
      label: "Sitter finden",
      href: "/suche",
      icon: Search,
      colors: {
        base: "from-rose-50/50 to-pink-50/50",
        hover: "group-hover:from-rose-100 group-hover:to-pink-100",
        text: "text-rose-400 group-hover:text-rose-500",
        fill: "fill-rose-100/30 group-hover:fill-rose-200",
        menuHover: "hover:bg-rose-50/60",
        border: "border-rose-100/30",
      },
    },
    ...(user
      ? [
          ...(isEltern
            ? [
                {
                  label: "Mein Dashboard",
                  href: "/dashboard",
                  icon: LayoutDashboard,
                  colors: {
                    base: "from-emerald-50/50 to-teal-50/50",
                    hover: "group-hover:from-emerald-100 group-hover:to-teal-100",
                    text: "text-emerald-400 group-hover:text-emerald-600",
                    fill: "fill-emerald-100/30 group-hover:fill-emerald-200",
                    menuHover: "hover:bg-emerald-50/60",
                    border: "border-emerald-100/30",
                  },
                },
                {
                  label: "Abrechnung",
                  href: "/abrechnung",
                  icon: Receipt,
                  colors: {
                    base: "from-emerald-50/50 to-green-50/50",
                    hover: "group-hover:from-emerald-100 group-hover:to-green-100",
                    text: "text-emerald-500 group-hover:text-emerald-700",
                    fill: "fill-emerald-100/30 group-hover:fill-emerald-200",
                    menuHover: "hover:bg-emerald-50/60",
                    border: "border-emerald-100/30",
                  },
                },
              ]
            : []),
          {
            label: "Nachrichten",
            href: "/nachrichten",
            icon: MessageSquare,
            badge: unreadCount,
            colors: {
              base: "from-sky-50/50 to-blue-50/50",
              hover: "group-hover:from-sky-100 group-hover:to-blue-100",
              text: "text-sky-400 group-hover:text-sky-600",
              fill: "fill-sky-100/30 group-hover:fill-sky-200",
              menuHover: "hover:bg-sky-50/60",
              border: "border-sky-100/30",
            },
          },
          ...(profileLink
            ? [
                {
                  label: "Mein Profil",
                  href: profileLink,
                  icon: User,
                  colors: {
                    base: "from-amber-50/50 to-orange-50/50",
                    hover: "group-hover:from-amber-100 group-hover:to-orange-100",
                    text: "text-amber-400 group-hover:text-amber-600",
                    fill: "fill-amber-100/30 group-hover:fill-amber-200",
                    menuHover: "hover:bg-amber-50/60",
                    border: "border-amber-100/30",
                  },
                },
              ]
            : []),
          ...(isAdmin
            ? [
                {
                  label: "Admin",
                  href: "/admin",
                  icon: Shield,
                  colors: {
                    base: "from-violet-50/50 to-purple-50/50",
                    hover: "group-hover:from-violet-100 group-hover:to-purple-100",
                    text: "text-violet-400 group-hover:text-violet-600",
                    fill: "fill-violet-100/30 group-hover:fill-violet-200",
                    menuHover: "hover:bg-violet-50/60",
                    border: "border-violet-100/30",
                  },
                },
              ]
            : []),
        ]
      : []),
  ];

  // Neutrale Farben für den Abmelden-Button
  const logoutColors = {
    base: "from-slate-50 to-slate-100/50",
    hover: "group-hover:from-slate-100 group-hover:to-slate-200",
    text: "text-slate-400 group-hover:text-slate-600",
    fill: "fill-slate-100/30 group-hover:fill-slate-200",
    menuHover: "hover:bg-slate-50/80",
    border: "border-slate-200/50",
  };

  return (
    <nav className="fixed top-0 left-0 right-0 z-50 bg-white/80 backdrop-blur-lg border-b border-slate-100">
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
              className={`group relative flex items-center gap-2.5 px-3 py-2 text-[15px] font-semibold text-slate-500 hover:text-slate-800 transition-colors rounded-2xl ${link.colors.menuHover}`}
            >
              {"icon" in link && link.icon && (
                <div
                  className={`w-8 h-8 rounded-full bg-gradient-to-br ${link.colors.base} ${link.colors.hover} border ${link.colors.border} flex items-center justify-center transition-all shadow-sm`}
                >
                  <link.icon
                    className={`w-4 h-4 ${link.colors.text} ${link.colors.fill} transition-all`}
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
          {user && <NotificationBell />}
          {user ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={signOut}
              className={`group flex items-center gap-2.5 text-slate-500 hover:text-slate-800 rounded-xl py-5 ${logoutColors.menuHover}`}
            >
              <div
                className={`w-8 h-8 rounded-full bg-gradient-to-br ${logoutColors.base} ${logoutColors.hover} border ${logoutColors.border} flex items-center justify-center transition-all shadow-sm`}
              >
                <LogOut
                  className={`w-4 h-4 ${logoutColors.text} ${logoutColors.fill} transition-all`}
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
                className="rounded-xl text-slate-600 font-semibold hover:bg-slate-50"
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
        <div className="md:hidden flex items-center gap-2">
          {user && <NotificationBell />}
          {user && unreadCount > 0 && (
            <Link to="/nachrichten" className="relative p-1 group">
              <div className="w-10 h-10 rounded-full bg-gradient-to-br from-sky-50 to-blue-50 border border-sky-100/50 flex items-center justify-center shadow-sm">
                <MessageSquare className="w-5 h-5 text-sky-500 fill-sky-100/50" strokeWidth={1.5} />
              </div>
              <span className="absolute top-0 right-0 bg-rose-500 text-white text-[10px] font-bold rounded-full w-[18px] h-[18px] flex items-center justify-center border-2 border-white shadow-sm">
                {unreadCount > 9 ? "9+" : unreadCount}
              </span>
            </Link>
          )}
          {user && (
            <button
              onClick={signOut}
              className="w-10 h-10 rounded-full bg-gradient-to-br from-slate-50 to-slate-100 border border-slate-200/50 flex items-center justify-center shadow-sm active:scale-95 transition-transform"
              aria-label="Abmelden"
            >
              <LogOut className="w-5 h-5 text-slate-400" strokeWidth={1.5} />
            </button>
          )}
          <button
            className="w-10 h-10 rounded-full bg-gradient-to-br from-slate-50 to-slate-100 border border-slate-200/50 flex items-center justify-center shadow-sm active:scale-95 transition-transform"
            onClick={() => setMobileOpen(!mobileOpen)}
            aria-label="Menü öffnen"
          >
            {mobileOpen ? (
              <X className="w-5 h-5 text-slate-500" strokeWidth={1.5} />
            ) : (
              <Menu className="w-5 h-5 text-slate-500" strokeWidth={1.5} />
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
            className="md:hidden bg-white border-b border-slate-100 overflow-hidden shadow-lg absolute w-full"
          >
            <div className="px-4 py-4 flex flex-col gap-1">
              {navLinks.map((link) => (
                <Link
                  key={link.href}
                  to={link.href}
                  className={`group flex items-center gap-3 text-[15px] font-semibold text-slate-600 hover:text-slate-900 py-3 px-3 rounded-2xl transition-colors ${link.colors.menuHover}`}
                  onClick={() => setMobileOpen(false)}
                >
                  {"icon" in link && link.icon && (
                    <div
                      className={`w-9 h-9 rounded-full bg-gradient-to-br ${link.colors.base} ${link.colors.hover} border ${link.colors.border} flex items-center justify-center transition-all shadow-sm`}
                    >
                      <link.icon
                        className={`w-[18px] h-[18px] ${link.colors.text} ${link.colors.fill} transition-colors`}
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

              <div className="h-px bg-slate-100 my-3 mx-2" />

              {user ? (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    signOut();
                    setMobileOpen(false);
                  }}
                  className={`group justify-start gap-3 py-6 px-3 text-slate-500 hover:text-slate-800 rounded-2xl ${logoutColors.menuHover}`}
                >
                  <div
                    className={`w-9 h-9 rounded-full bg-gradient-to-br ${logoutColors.base} ${logoutColors.hover} border ${logoutColors.border} flex items-center justify-center transition-all shadow-sm`}
                  >
                    <LogOut
                      className={`w-[18px] h-[18px] ${logoutColors.text} ${logoutColors.fill} transition-colors`}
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
