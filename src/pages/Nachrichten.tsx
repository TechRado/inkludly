import { useState, useEffect, useRef, useMemo } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import AppShell from "@/components/AppShell";
import MeldenButton from "@/components/MeldenButton";
import { Input } from "@/components/ui/input";
import {
  Send,
  Loader2,
  UserRound,
  MessageSquare,
  MessageCircle,
  ArrowLeft,
  Search as SearchIcon,
  Check,
  CheckCheck,
  Sparkles,
  CalendarCheck,
  ArrowRight,
  CheckCircle2,
  XCircle,
  Clock,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";

interface Conversation {
  id: string;
  parent_id: string;
  sitter_user_id: string;
  updated_at: string;
  other_id: string;
  other_name: string;
  other_avatar: string | null;
  last_message: string | null;
  last_message_at: string | null;
  last_message_mine: boolean;
  unread_count: number;
}

interface Message {
  id: string;
  conversation_id: string;
  sender_id: string;
  content: string;
  read_at: string | null;
  created_at: string;
}

interface BookingLite {
  id: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
  status: string;
  created_at: string;
  response_note: string | null;
}

const DAY_NAMES_LONG = ["Sonntag", "Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag"];
const DAY_NAMES_SHORT = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];

const Nachrichten = () => {
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialConvId = searchParams.get("conv");

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConv, setActiveConv] = useState<string | null>(initialConvId);
  const [messages, setMessages] = useState<Message[]>([]);
  const [bookings, setBookings] = useState<BookingLite[]>([]);
  const [newMessage, setNewMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [search, setSearch] = useState("");
  const [otherIsTyping, setOtherIsTyping] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const typingChannelRef = useRef<any>(null);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastTypingSentRef = useRef<number>(0);

  // ---------- Initial load ----------
  useEffect(() => {
    if (authLoading) return;
    if (!user) { navigate("/auth"); return; }
    fetchConversations();
  }, [user, authLoading]);

  useEffect(() => { if (activeConv) fetchMessages(activeConv); }, [activeConv]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, otherIsTyping]);

  // ---------- Realtime: messages in active conversation ----------
  useEffect(() => {
    if (!activeConv) return;
    const channel = supabase
      .channel(`messages-${activeConv}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages", filter: `conversation_id=eq.${activeConv}` },
        (payload) => {
          const msg = payload.new as Message;
          setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
          if (msg.sender_id !== user?.id) {
            supabase.from("messages").update({ read_at: new Date().toISOString() }).eq("id", msg.id);
          }
        }
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "messages", filter: `conversation_id=eq.${activeConv}` },
        (payload) => {
          const updated = payload.new as Message;
          setMessages((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
        }
      )
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [activeConv, user?.id]);

  // ---------- Realtime: typing indicator (broadcast, no DB) ----------
  useEffect(() => {
    if (!activeConv || !user) return;
    setOtherIsTyping(false);
    const ch = supabase
      .channel(`typing-${activeConv}`, { config: { broadcast: { self: false } } })
      .on("broadcast", { event: "typing" }, (payload) => {
        if (payload.payload?.userId !== user.id) {
          setOtherIsTyping(true);
          if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
          typingTimeoutRef.current = setTimeout(() => setOtherIsTyping(false), 3000);
        }
      })
      .subscribe();
    typingChannelRef.current = ch;
    return () => {
      supabase.removeChannel(ch);
      typingChannelRef.current = null;
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    };
  }, [activeConv, user?.id]);

  // ---------- Realtime: refresh list on any new message ----------
  useEffect(() => {
    if (!user) return;
    const channel = supabase
      .channel("messages-list-refresh")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages" }, () => fetchConversations())
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "messages" }, () => fetchConversations())
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [user?.id]);

  // ---------- Realtime: bookings status updates for active conversation ----------
  useEffect(() => {
    if (!activeConv || !user) return;
    const channel = supabase
      .channel(`bookings-${activeConv}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "bookings" },
        (payload) => {
          const row: any = payload.new ?? payload.old;
          if (!row) return;
          const conv = conversations.find((c) => c.id === activeConv);
          if (conv && row.parent_id === conv.parent_id) {
            fetchBookingsForConversation(activeConv);
          }
        }
      )
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [activeConv, user?.id, conversations]);

  // ---------- Data fetchers ----------
  const fetchConversations = async () => {
    if (!user) return;
    const { data: convs } = await supabase
      .from("conversations")
      .select("*")
      .or(`parent_id.eq.${user.id},sitter_user_id.eq.${user.id}`)
      .order("updated_at", { ascending: false });
    if (!convs || convs.length === 0) { setConversations([]); setLoading(false); return; }

    const otherIds = [...new Set(convs.map((c) => (c.parent_id === user.id ? c.sitter_user_id : c.parent_id)))];
    const convIds = convs.map((c) => c.id);

    const [{ data: profiles }, { data: lastMsgs }, { data: unreadMsgs }] = await Promise.all([
      supabase.from("profiles").select("user_id, full_name, avatar_url").in("user_id", otherIds),
      supabase
        .from("messages")
        .select("conversation_id, content, created_at, sender_id")
        .in("conversation_id", convIds)
        .order("created_at", { ascending: false }),
      supabase
        .from("messages")
        .select("conversation_id")
        .in("conversation_id", convIds)
        .is("read_at", null)
        .neq("sender_id", user.id),
    ]);

    const profileMap = new Map(profiles?.map((p) => [p.user_id, p]) ?? []);
    const lastByConv = new Map<string, { content: string; created_at: string; sender_id: string }>();
    lastMsgs?.forEach((m) => {
      if (!lastByConv.has(m.conversation_id)) lastByConv.set(m.conversation_id, m);
    });
    const unreadByConv = new Map<string, number>();
    unreadMsgs?.forEach((m) => {
      unreadByConv.set(m.conversation_id, (unreadByConv.get(m.conversation_id) ?? 0) + 1);
    });

    const mapped: Conversation[] = convs.map((c) => {
      const otherId = c.parent_id === user.id ? c.sitter_user_id : c.parent_id;
      const otherProfile = profileMap.get(otherId);
      const last = lastByConv.get(c.id);
      return {
        ...c,
        other_id: otherId,
        other_name: otherProfile?.full_name ?? "Unbekannt",
        other_avatar: otherProfile?.avatar_url ?? null,
        last_message: last?.content ?? null,
        last_message_at: last?.created_at ?? c.updated_at,
        last_message_mine: last?.sender_id === user.id,
        unread_count: unreadByConv.get(c.id) ?? 0,
      };
    });

    // Sort by last message time
    mapped.sort((a, b) => new Date(b.last_message_at ?? 0).getTime() - new Date(a.last_message_at ?? 0).getTime());
    setConversations(mapped);
    if (initialConvId && mapped.some((c) => c.id === initialConvId)) setActiveConv(initialConvId);
    setLoading(false);
  };

  const fetchMessages = async (convId: string) => {
    const { data } = await supabase.from("messages").select("*").eq("conversation_id", convId).order("created_at", { ascending: true });
    if (data) {
      setMessages(data);
      const unread = data.filter((m) => m.sender_id !== user?.id && !m.read_at);
      if (unread.length > 0) {
        await Promise.all(unread.map((m) =>
          supabase.from("messages").update({ read_at: new Date().toISOString() }).eq("id", m.id)
        ));
      }
    }
    fetchBookingsForConversation(convId);
  };

  // Load bookings between the two users in this conversation so we can sync
  // status into "Terminanfrage"-cards in the chat.
  const fetchBookingsForConversation = async (convId: string) => {
    const conv = conversations.find((c) => c.id === convId);
    if (!conv) { setBookings([]); return; }

    // Find sitter_profile_id for the sitter user in this conversation
    const { data: sp } = await supabase
      .from("sitter_profiles")
      .select("id, profile_id, profiles!sitter_profiles_profile_id_fkey(user_id)")
      .eq("profiles.user_id", conv.sitter_user_id)
      .maybeSingle();

    const sitterProfileId = (sp as any)?.id;
    if (!sitterProfileId) { setBookings([]); return; }

    const { data: bks } = await supabase
      .from("bookings")
      .select("id, day_of_week, start_time, end_time, status, created_at, response_note")
      .eq("parent_id", conv.parent_id)
      .eq("sitter_profile_id", sitterProfileId)
      .order("created_at", { ascending: false });

    setBookings((bks ?? []) as BookingLite[]);
  };

  // ---------- Send + typing broadcast ----------
  const handleSend = async () => {
    if (!newMessage.trim() || !activeConv || !user) return;
    setSending(true);
    const content = newMessage.trim();
    setNewMessage("");
    await supabase.from("messages").insert({ conversation_id: activeConv, sender_id: user.id, content });
    setSending(false);
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setNewMessage(e.target.value);
    const now = Date.now();
    if (typingChannelRef.current && now - lastTypingSentRef.current > 1500) {
      lastTypingSentRef.current = now;
      typingChannelRef.current.send({
        type: "broadcast",
        event: "typing",
        payload: { userId: user?.id },
      });
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleSend(); }
  };

  // ---------- Helpers ----------
  const activeConversation = conversations.find((c) => c.id === activeConv);

  const filteredConversations = useMemo(() => {
    if (!search.trim()) return conversations;
    const q = search.toLowerCase();
    return conversations.filter((c) =>
      c.other_name.toLowerCase().includes(q) ||
      (c.last_message ?? "").toLowerCase().includes(q)
    );
  }, [conversations, search]);

  const formatTime = (dateStr: string) => {
    const d = new Date(dateStr);
    return d.toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" });
  };

  const formatListTime = (dateStr: string) => {
    const d = new Date(dateStr);
    const now = new Date();
    const isToday = d.toDateString() === now.toDateString();
    const yesterday = new Date(now); yesterday.setDate(yesterday.getDate() - 1);
    const isYesterday = d.toDateString() === yesterday.toDateString();
    const sameYear = d.getFullYear() === now.getFullYear();
    if (isToday) return d.toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" });
    if (isYesterday) return "Gestern";
    if (sameYear) return d.toLocaleDateString("de-DE", { day: "2-digit", month: "short" });
    return d.toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit", year: "2-digit" });
  };

  const formatDayLabel = (d: Date) => {
    const now = new Date();
    const isToday = d.toDateString() === now.toDateString();
    const yesterday = new Date(now); yesterday.setDate(yesterday.getDate() - 1);
    const isYesterday = d.toDateString() === yesterday.toDateString();
    if (isToday) return "Heute";
    if (isYesterday) return "Gestern";
    return d.toLocaleDateString("de-DE", { weekday: "long", day: "2-digit", month: "long" });
  };

  // Group messages by day for separators
  const groupedMessages = useMemo(() => {
    const groups: Array<{ dayKey: string; dayLabel: string; items: Message[] }> = [];
    messages.forEach((m) => {
      const d = new Date(m.created_at);
      const dayKey = d.toDateString();
      const last = groups[groups.length - 1];
      if (last && last.dayKey === dayKey) last.items.push(m);
      else groups.push({ dayKey, dayLabel: formatDayLabel(d), items: [m] });
    });
    return groups;
  }, [messages]);

  const initials = (name: string) =>
    name.split(" ").map((n) => n[0]).filter(Boolean).slice(0, 2).join("").toUpperCase() || "?";

  // Parse "📅 Terminanfrage: Mittwoch, 19:00–23:00 Uhr" → { dow, start, end }
  const parseRequestContent = (content: string): { dow: number; start: string; end: string } | null => {
    const cleaned = content.replace(/^📅\s*(Terminanfrage|Neue Buchungsanfrage):\s*/, "").split("\n")[0];
    const m = cleaned.match(/^([A-Za-zÄÖÜäöüß]+),\s*(\d{2}:\d{2})\s*[–-]\s*(\d{2}:\d{2})/);
    if (!m) return null;
    const dayInput = m[1].toLowerCase();
    let dow = DAY_NAMES_LONG.findIndex((d) => d.toLowerCase() === dayInput);
    if (dow < 0) dow = DAY_NAMES_SHORT.findIndex((d) => d.toLowerCase() === dayInput);
    if (dow < 0) return null;
    return { dow, start: m[2], end: m[3] };
  };

  // Match a "Terminanfrage"-message with its actual booking row (closest by created_at).
  const findBookingForRequest = (msg: Message): BookingLite | null => {
    const parsed = parseRequestContent(msg.content);
    if (!parsed) return null;
    const candidates = bookings.filter(
      (b) =>
        b.day_of_week === parsed.dow &&
        b.start_time.slice(0, 5) === parsed.start &&
        b.end_time.slice(0, 5) === parsed.end
    );
    if (candidates.length === 0) return null;
    const msgTime = new Date(msg.created_at).getTime();
    candidates.sort(
      (a, b) =>
        Math.abs(new Date(a.created_at).getTime() - msgTime) -
        Math.abs(new Date(b.created_at).getTime() - msgTime)
    );
    return candidates[0];
  };

  // ---------- Loading ----------
  if (authLoading || loading) {
    return (
      <AppShell bgClassName="bg-[#FBF9F3]">
        <div className="flex items-center justify-center pt-32">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      </AppShell>
    );
  }

  // ---------- Chat view ----------
  if (activeConv && activeConversation) {
    return (
      <AppShell hideTabs bgClassName="bg-[#FBF9F3]">
        <div className="flex flex-col h-[calc(100dvh-56px)] bg-gradient-to-b from-rose-50/30 via-background to-background">
          {/* Chat header */}
          <div className="px-3 py-2.5 border-b border-border/60 flex items-center gap-3 bg-card/95 backdrop-blur-md sticky top-0 z-10">
            <button
              onClick={() => setActiveConv(null)}
              className="w-9 h-9 -ml-1 rounded-full flex items-center justify-center text-muted-foreground hover:bg-muted/60 active:scale-95 transition-all"
              aria-label="Zurück"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div className="relative">
              <div className="w-10 h-10 rounded-full bg-gradient-to-br from-rose-100 to-amber-100 flex items-center justify-center overflow-hidden ring-2 ring-white shadow-sm">
                {activeConversation.other_avatar ? (
                  <img src={activeConversation.other_avatar} alt="" className="w-full h-full object-cover" />
                ) : (
                  <span className="text-sm font-bold text-rose-700">{initials(activeConversation.other_name)}</span>
                )}
              </div>
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-heading font-bold text-foreground text-sm truncate leading-tight">
                {activeConversation.other_name}
              </p>
              <p className="text-xs text-muted-foreground truncate">
                {otherIsTyping ? (
                  <span className="text-emerald-600 font-medium">schreibt …</span>
                ) : (
                  "Aktiv im Chat"
                )}
              </p>
            </div>
            <MeldenButton
              reportedUserId={activeConversation.other_id}
              context="chat"
              conversationId={activeConversation.id}
              className="px-2"
            />
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
            {messages.length === 0 && (
              <div className="flex flex-col items-center justify-center pt-16 px-6 text-center">
                <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-rose-100 to-amber-100 flex items-center justify-center mb-3 shadow-sm">
                  <Sparkles className="w-7 h-7 text-rose-500" />
                </div>
                <p className="font-heading font-bold text-foreground">Sag Hallo 👋</p>
                <p className="text-sm text-muted-foreground mt-1 max-w-[260px]">
                  Schreibe die erste Nachricht an {activeConversation.other_name.split(" ")[0]}.
                </p>
              </div>
            )}

            {groupedMessages.map((group) => (
              <div key={group.dayKey} className="space-y-1">
                {/* Day separator */}
                <div className="flex items-center justify-center py-3">
                  <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground/70 bg-card/70 backdrop-blur-sm px-3 py-1 rounded-full border border-border/40">
                    {group.dayLabel}
                  </span>
                </div>

                {group.items.map((msg, idx) => {
                  const isMine = msg.sender_id === user?.id;
                  const prev = group.items[idx - 1];
                  const next = group.items[idx + 1];
                  const samePrev = prev && prev.sender_id === msg.sender_id &&
                    new Date(msg.created_at).getTime() - new Date(prev.created_at).getTime() < 60_000;
                  const sameNext = next && next.sender_id === msg.sender_id &&
                    new Date(next.created_at).getTime() - new Date(msg.created_at).getTime() < 60_000;
                  const showTime = !sameNext;

                  return (
                    <motion.div
                      key={msg.id}
                      initial={{ opacity: 0, y: 8, scale: 0.98 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      transition={{ duration: 0.18, ease: "easeOut" }}
                      className={cn(
                        "flex items-end gap-2",
                        isMine ? "justify-end" : "justify-start",
                        samePrev ? "mt-0.5" : "mt-2"
                      )}
                    >
                      {/* Avatar slot for other (only on last of group) */}
                      {!isMine && (
                        <div className={cn("w-7 h-7 shrink-0", sameNext && "invisible")}>
                          <div className="w-7 h-7 rounded-full bg-gradient-to-br from-rose-100 to-amber-100 flex items-center justify-center overflow-hidden">
                            {activeConversation.other_avatar ? (
                              <img src={activeConversation.other_avatar} alt="" className="w-full h-full object-cover" />
                            ) : (
                              <span className="text-xs font-bold text-rose-700">{initials(activeConversation.other_name)}</span>
                            )}
                          </div>
                        </div>
                      )}

                      <div className={cn("max-w-[78%] flex flex-col", isMine ? "items-end" : "items-start")}>
                        {(() => {
                          const isBookingRequest = msg.content.startsWith("📅 Terminanfrage") || msg.content.startsWith("📅 Neue Buchungsanfrage");
                          const isBookingResponse = msg.content.startsWith("✅ Terminanfrage") || msg.content.startsWith("❌ Terminanfrage");

                          if (isBookingRequest) {
                            const linkedBooking = findBookingForRequest(msg);
                            const status = linkedBooking?.status ?? "pending";
                            const isConfirmed = status === "confirmed" || status === "active" || status === "completed";
                            const isRejected = status === "rejected" || status === "cancelled" || status === "no_show";
                            const isPending = !linkedBooking || status === "pending";

                            const headerStyle = isConfirmed
                              ? "bg-emerald-100/70 border-emerald-200/70 text-emerald-800"
                              : isRejected
                                ? "bg-slate-100/70 border-slate-200/70 text-slate-700"
                                : "bg-amber-100/60 border-amber-200/60 text-amber-800";

                            const cardBorder = isConfirmed
                              ? "border-emerald-300 bg-gradient-to-br from-emerald-50 to-white"
                              : isRejected
                                ? "border-slate-200 bg-gradient-to-br from-slate-50 to-white"
                                : isMine
                                  ? "border-rose-300 bg-gradient-to-br from-rose-50 to-amber-50"
                                  : "border-amber-200 bg-gradient-to-br from-amber-50 to-rose-50";

                            const StatusIcon = isConfirmed ? CheckCircle2 : isRejected ? XCircle : CalendarCheck;
                            // Status wird IMMER perspektivunabhängig angezeigt:
                            // sobald confirmed/rejected, sehen Eltern UND Sitter dasselbe ✅/❌ Label.
                            const headerLabel = isConfirmed
                              ? "✅ Termin bestätigt"
                              : isRejected
                                ? status === "cancelled"
                                  ? "❌ Termin storniert"
                                  : "❌ Anfrage abgelehnt"
                                : isMine
                                  ? "Anfrage gesendet"
                                  : "Neue Anfrage";

                            return (
                              <div className={cn("rounded-2xl border-2 overflow-hidden shadow-sm", cardBorder)}>
                                <div className={cn("px-3.5 py-2 border-b flex items-center gap-2", headerStyle)}>
                                  <StatusIcon className="w-3.5 h-3.5" />
                                  <span className="text-xs font-bold uppercase tracking-wider">
                                    {headerLabel}
                                  </span>
                                  {isPending && (
                                    <span className="ml-auto flex items-center gap-1 text-xs font-bold opacity-70">
                                      <Clock className="w-3 h-3" /> Ausstehend
                                    </span>
                                  )}
                                </div>
                                <div className="px-3.5 py-2.5 text-[14px] leading-snug whitespace-pre-line break-words text-foreground">
                                  {msg.content.replace(/^📅\s*(Terminanfrage|Neue Buchungsanfrage):\s*/, "")}
                                </div>
                                {linkedBooking?.response_note && (isConfirmed || isRejected) && (
                                  <div className="px-3.5 pb-2 -mt-1 text-[12px] italic text-muted-foreground">
                                    „{linkedBooking.response_note}"
                                  </div>
                                )}
                                {!isMine && isPending && (
                                  <button
                                    onClick={() => navigate("/dashboard")}
                                    className="w-full px-3.5 py-2.5 bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors active:scale-[0.99]"
                                  >
                                    Im Dashboard annehmen / ablehnen
                                    <ArrowRight className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            );
                          }

                          if (isBookingResponse) {
                            const accepted = msg.content.startsWith("✅");
                            return (
                              <div className={cn(
                                "px-3.5 py-2.5 rounded-2xl border-2 text-[14px] leading-snug whitespace-pre-line break-words shadow-sm",
                                accepted
                                  ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                                  : "border-slate-200 bg-slate-50 text-slate-700"
                              )}>
                                {msg.content}
                              </div>
                            );
                          }

                          return (
                            <div
                              className={cn(
                                "px-3.5 py-2 text-[14.5px] leading-snug whitespace-pre-line break-words shadow-sm",
                                isMine
                                  ? "bg-gradient-to-br from-rose-500 to-rose-600 text-white"
                                  : "bg-card text-foreground border border-border/50",
                                isMine
                                  ? cn(
                                      "rounded-2xl rounded-br-md",
                                      samePrev && "rounded-tr-md",
                                      sameNext && "rounded-br-2xl"
                                    )
                                  : cn(
                                      "rounded-2xl rounded-bl-md",
                                      samePrev && "rounded-tl-md",
                                      sameNext && "rounded-bl-2xl"
                                    )
                              )}
                            >
                              {msg.content}
                            </div>
                          );
                        })()}
                        {showTime && (
                          <div className={cn(
                            "flex items-center gap-1 mt-0.5 px-1",
                            isMine ? "flex-row-reverse" : ""
                          )}>
                            <span className="text-xs text-muted-foreground/70">
                              {formatTime(msg.created_at)}
                            </span>
                            {isMine && (
                              msg.read_at ? (
                                <CheckCheck className="w-3 h-3 text-rose-500" />
                              ) : (
                                <Check className="w-3 h-3 text-muted-foreground/60" />
                              )
                            )}
                          </div>
                        )}
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            ))}

            {/* Typing indicator */}
            <AnimatePresence>
              {otherIsTyping && (
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 8 }}
                  className="flex items-end gap-2 mt-2"
                >
                  <div className="w-7 h-7 rounded-full bg-gradient-to-br from-rose-100 to-amber-100 flex items-center justify-center overflow-hidden shrink-0">
                    {activeConversation.other_avatar ? (
                      <img src={activeConversation.other_avatar} alt="" className="w-full h-full object-cover" />
                    ) : (
                      <span className="text-xs font-bold text-rose-700">{initials(activeConversation.other_name)}</span>
                    )}
                  </div>
                  <div className="bg-card border border-border/50 rounded-2xl rounded-bl-md px-4 py-2.5 shadow-sm">
                    <div className="flex gap-1 items-center h-3">
                      {[0, 1, 2].map((i) => (
                        <motion.span
                          key={i}
                          className="w-1.5 h-1.5 rounded-full bg-muted-foreground/60"
                          animate={{ y: [0, -3, 0], opacity: [0.4, 1, 0.4] }}
                          transition={{ duration: 0.9, repeat: Infinity, delay: i * 0.15 }}
                        />
                      ))}
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <div ref={messagesEndRef} />
          </div>

          {/* Input */}
          <div className="px-3 pt-2 pb-3 border-t border-border/60 bg-card/95 backdrop-blur-md safe-area-pb">
            <div className="flex items-end gap-2">
              <div className="flex-1 relative">
                <Input
                  value={newMessage}
                  onChange={handleInputChange}
                  onKeyDown={handleKeyDown}
                  placeholder="Nachricht schreiben…"
                  className="rounded-full pl-4 pr-4 h-11 bg-muted/50 border-border/50 focus-visible:ring-rose-200 focus-visible:border-rose-300"
                  disabled={sending}
                />
              </div>
              <button
                onClick={handleSend}
                disabled={!newMessage.trim() || sending}
                className={cn(
                  "w-11 h-11 rounded-full flex items-center justify-center shrink-0 transition-all shadow-sm",
                  newMessage.trim() && !sending
                    ? "bg-gradient-to-br from-rose-500 to-rose-600 text-white hover:shadow-md active:scale-95"
                    : "bg-muted text-muted-foreground/50 cursor-not-allowed"
                )}
                aria-label="Senden"
              >
                {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" strokeWidth={2.2} />}
              </button>
            </div>
          </div>
        </div>
      </AppShell>
    );
  }

  // ---------- Conversation list ----------
  const totalUnread = conversations.reduce((s, c) => s + c.unread_count, 0);

  return (
    <AppShell bgClassName="bg-[#FBF9F3]">
      <div className="px-4 pt-3 pb-6 max-w-2xl mx-auto">
        {/* Header */}
        <div className="flex items-end justify-between mb-3">
          <div>
            <h1 className="font-heading text-2xl font-extrabold text-foreground tracking-tight">
              Nachrichten
            </h1>
            <p className="text-xs text-muted-foreground mt-0.5">
              {totalUnread > 0
                ? `${totalUnread} ungelesene Nachricht${totalUnread === 1 ? "" : "en"}`
                : conversations.length > 0
                  ? `${conversations.length} Gespräch${conversations.length === 1 ? "" : "e"}`
                  : "Noch nichts hier"}
            </p>
          </div>
        </div>

        {/* Search */}
        {conversations.length > 0 && (
          <div className="relative mb-4">
            <SearchIcon className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground/60" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Suchen…"
              className="w-full h-10 pl-10 pr-3 rounded-full bg-muted/60 border border-transparent text-sm placeholder:text-muted-foreground/60 focus:outline-none focus:bg-card focus:border-border focus:ring-2 focus:ring-rose-100 transition-all"
            />
          </div>
        )}

        {conversations.length === 0 ? (
          <div className="flex flex-col items-center gap-4 py-20 text-center px-6">
            <div className="w-16 h-16 rounded-full bg-violet-100 flex items-center justify-center">
              <MessageCircle className="w-8 h-8 text-violet-400" />
            </div>
            <p className="font-bold text-lg text-slate-700">
              Noch keine Nachrichten
            </p>
            <p className="text-sm text-slate-500 max-w-xs leading-relaxed">
              Sobald du eine Fachkraft angefragt hast, erscheint hier euer Gespräch.
            </p>
            <Link
              to="/suche"
              className="mt-2 inline-flex items-center gap-2 rounded-full bg-violet-500 px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-violet-600 transition-colors"
            >
              Anfrage senden
            </Link>
            <p className="text-xs text-slate-500">
              Finde eine passende Fachkraft und kontaktiere sie direkt.
            </p>
          </div>
        ) : filteredConversations.length === 0 ? (
          <div className="text-center py-12">
            <p className="text-sm text-muted-foreground">Keine Treffer für „{search}".</p>
          </div>
        ) : (
          <div className="space-y-1">
            {filteredConversations.map((conv) => (
              <motion.button
                key={conv.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2 }}
                onClick={() => setActiveConv(conv.id)}
                className={cn(
                  "w-full text-left px-3 py-3 rounded-2xl transition-all flex items-center gap-3 group active:scale-[0.99]",
                  conv.unread_count > 0
                    ? "bg-rose-50/60 hover:bg-rose-50"
                    : "hover:bg-muted/50"
                )}
              >
                <div className="relative shrink-0">
                  <div className="w-12 h-12 rounded-full bg-gradient-to-br from-rose-100 to-amber-100 flex items-center justify-center overflow-hidden ring-2 ring-white shadow-sm">
                    {conv.other_avatar ? (
                      <img src={conv.other_avatar} alt="" className="w-full h-full object-cover" />
                    ) : (
                      <span className="text-sm font-bold text-rose-700">{initials(conv.other_name)}</span>
                    )}
                  </div>
                  {conv.unread_count > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] rounded-full bg-rose-500 text-white text-xs font-bold flex items-center justify-center px-1 ring-2 ring-background shadow-sm">
                      {conv.unread_count > 9 ? "9+" : conv.unread_count}
                    </span>
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2 mb-0.5">
                    <p className={cn(
                      "text-sm truncate",
                      conv.unread_count > 0 ? "font-bold text-foreground" : "font-semibold text-foreground"
                    )}>
                      {conv.other_name}
                    </p>
                    <span className={cn(
                      "text-xs shrink-0 tabular-nums",
                      conv.unread_count > 0 ? "text-rose-600 font-semibold" : "text-muted-foreground"
                    )}>
                      {conv.last_message_at ? formatListTime(conv.last_message_at) : ""}
                    </span>
                  </div>
                  <p className={cn(
                    "text-xs truncate",
                    conv.unread_count > 0 ? "text-foreground/80 font-medium" : "text-muted-foreground"
                  )}>
                    {conv.last_message
                      ? (conv.last_message_mine ? "Du: " : "") + conv.last_message
                      : <span className="italic">Noch keine Nachricht</span>}
                  </p>
                </div>
              </motion.button>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
};

export default Nachrichten;
