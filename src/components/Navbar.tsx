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
    if (!user) { setUnreadCount(0); return; }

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

    return () => { supabase.removeChannel(channel); };
  }, [user]);

  const isEltern = roles.includes("eltern");
  const isFachkraft = roles.includes("fachkraft");
  const isAdmin = roles.includes("admin");

  const profileLink = isFachkraft ? "/sitter/profil" : isEltern ? "/eltern/profil" : null;

  // Farb-Paletten für die einzelnen Menüpunkte (Color-Coding)
  const navLinks = [
    { 
      label: "Sitter finden", href: "/suche", icon: Search,
      colors: { base: "from-rose-50/50 to-pink-50/50", hover: "group-hover:from-rose-100 group-hover:to-pink-100", text: "text-rose-400 group-hover:text-rose-500", fill: "fill-rose-100/30 group-hover:fill-rose-200", menuHover: "hover:bg-rose-50/60", border: "border-rose-100/30" }
    },
    ...(user
      ? [
          ...(isEltern ? [{ 
            label: "Mein Dashboard", href: "/dashboard", icon: LayoutDashboard,
            colors: { base: "from-emerald-50/50 to-teal-50/50", hover: "group-hover:from-emerald-100 group-hover:to-teal-100", text: "text-emerald-400 group-hover:text-emerald-600", fill: "fill-emerald-100/30 group-hover:fill-emerald-200", menuHover: "hover:bg-emerald-50/60", border: "border-emerald-100/30" }
          }] : []),
          { 
            label: "Nachrichten", href: "/nachrichten", icon: MessageSquare, badge: unreadCount,
            colors: { base: "from-sky-50/50 to-blue-50/50", hover: "group-hover:from-sky-100 group-hover:to-blue-100", text: "text-sky-400 group-hover:text-sky-600", fill: "fill-sky-100/30 group-hover:fill-sky-200", menuHover: "hover:bg-sky-50/60", border: "border-sky-100/30" }
          },
          ...(profileLink ? [{ 
            label: "Mein Profil", href: profileLink, icon: User,
            colors: { base: "from-amber-50/50 to-orange-50/50", hover: "group-hover:from-amber-100 group-hover:to-orange-100", text: "text-amber-400 group-hover:text-amber-600", fill: "fill-amber-100/30 group-hover:fill-amber-200", menuHover: "hover:bg-amber-50/60", border: "border-amber-100/30" }
          }] : []),
          ...(isAdmin ? [{ 
            label: "Admin", href: "/admin", icon: Shield,
            colors: { base: "from-violet-50/50 to-purple-50/50", hover: "group-hover:from-violet-100 group-hover:to-purple-100", text: "text-violet-400 group-hover:text-violet-600", fill: "fill-violet-100/30 group-hover:fill-violet-200", menuHover: "hover:bg-violet-50/60", border: "border-violet-100/30" }
          }] : []),
        ]
      : []),
  ];

  // Neutrale Farben für den Abmelden-Button
  const logoutColors = {
    base: "from-slate-50 to-slate-100/50", hover: "group-hover:from-slate-100 group-hover:to-slate-200", text: "text-slate-400 group-hover:text-slate-600", fill: "fill-slate-100/30 group-hover:fill-slate-200", menuHover: "hover:bg-slate-50/80", border: "border-slate-200/50"
  };

  return (
    <nav className="fixed top-0 left-0 right-0 z-50 bg-white/80 backdrop-blur-lg border-b border-slate-100">
      <div className="container mx-auto flex items-center justify-between h-16 px-4 md