import { useState, useEffect, useMemo } from "react";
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
  Sparkles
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

const DATE_NIGHT_IDEAS = [
  { emoji: "🍽️", text: "Essen gehen – ganz ohne Kinderstuhl." },
  { emoji: "🎬", text: "Endlich der Film, über den alle reden." },
  { emoji: "🌙", text: "Ein Spaziergang. Nur Hand in Hand." },
  { emoji: "🍷", text: "Wein, Couch und echte Gespräche." },
  { emoji: "🎶", text: "Musik hören, ohne dass jemand mitsingt." },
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

  const randomIdea = useMemo(() => DATE_NIGHT_IDEAS[Math.floor(Math.random() * DATE_NIGHT_IDEAS.length)], []);

  useEffect(() => {
    if (authLoading) return;
    if (!user) { navigate("/auth"); return; }
    if (!roles.includes("eltern")) { navigate("/"); return; }
    fetchDashboardData();
  }, [user, roles, authLoading]);

  const fetchDashboardData = async () => {
    if (!user) return;
    setLoading(true);
    try {
      const [childrenRes, convRes, bookingsRes] = await Promise.all([
        supabase.from("children").select("id, first_name").eq("parent_id", user.id).order("created_at"),
        supabase.from("conversations").select("id").or(`parent_id.eq.${user.id},sitter_user_id.eq.${user.id}`),
        supabase.from("bookings")
          .select("sitter_earnings, total_price, hourly_rate_at_booking, start_time, end_time, status, created_at")
          .eq("parent_id", user.id)
          .in("status", ["confirmed", "completed", "pending"]),
      ]);