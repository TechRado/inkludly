import { useState, useEffect, useRef } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import Navbar from "@/components/Navbar";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Send, Loader2, UserRound, MessageSquare, ArrowLeft } from "lucide-react";

interface Conversation {
  id: string;
  parent_id: string;
  sitter_user_id: string;
  updated_at: string;
  other_name: string;
  other_avatar: string | null;
}

interface Message {
  id: string;
  conversation_id: string;
  sender_id: string;
  content: string;
  read_at: string | null;
  created_at: string;
}

const Nachrichten = () => {
  const { user, profile: myProfile, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialConvId = searchParams.get("conv");

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConv, setActiveConv] = useState<string | null>(initialConvId);
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (authLoading) return;
    if (!user) { navigate("/auth"); return; }
    fetchConversations();
  }, [user, authLoading]);

  useEffect(() => {
    if (activeConv) fetchMessages(activeConv);
  }, [activeConv]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Realtime subscription
  useEffect(() => {
    if (!activeConv) return;

    const channel = supabase
      .channel(`messages-${activeConv}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
          filter: `conversation_id=eq.${activeConv}`,
        },
        (payload) => {
          const msg = payload.new as Message;
          setMessages((prev) => {
            if (prev.some((m) => m.id === msg.id)) return prev;
            return [...prev, msg];
          });
          // Mark as read if from other user
          if (msg.sender_id !== user?.id) {
            supabase.from("messages").update({ read_at: new Date().toISOString() }).eq("id", msg.id);
          }
        }
      )
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [activeConv, user?.id]);

  const fetchConversations = async () => {
    if (!user) return;
    setLoading(true);

    const { data: convs } = await supabase
      .from("conversations")
      .select("*")
      .or(`parent_id.eq.${user.id},sitter_user_id.eq.${user.id}`)
      .order("updated_at", { ascending: false });

    if (!convs || convs.length === 0) {
      setConversations([]);
      setLoading(false);
      return;
    }

    // Get other user names
    const otherIds = convs.map((c) => (c.parent_id === user.id ? c.sitter_user_id : c.parent_id));
    const uniqueIds = [...new Set(otherIds)];

    const { data: profiles } = await supabase
      .from("profiles")
      .select("user_id, full_name, avatar_url")
      .in("user_id", uniqueIds);

    const profileMap = new Map(profiles?.map((p) => [p.user_id, p]) ?? []);

    const mapped: Conversation[] = convs.map((c) => {
      const otherId = c.parent_id === user.id ? c.sitter_user_id : c.parent_id;
      const otherProfile = profileMap.get(otherId);
      return { ...c, other_name: otherProfile?.full_name ?? "Unbekannt", other_avatar: otherProfile?.avatar_url ?? null };
    });

    setConversations(mapped);
    if (initialConvId && mapped.some((c) => c.id === initialConvId)) {
      setActiveConv(initialConvId);
    }
    setLoading(false);
  };

  const fetchMessages = async (convId: string) => {
    const { data } = await supabase
      .from("messages")
      .select("*")
      .eq("conversation_id", convId)
      .order("created_at", { ascending: true });

    if (data) {
      setMessages(data);
      // Mark unread messages as read
      const unread = data.filter((m) => m.sender_id !== user?.id && !m.read_at);
      if (unread.length > 0) {
        await Promise.all(
          unread.map((m) =>
            supabase.from("messages").update({ read_at: new Date().toISOString() }).eq("id", m.id)
          )
        );
      }
    }
  };

  const handleSend = async () => {
    if (!newMessage.trim() || !activeConv || !user) return;
    setSending(true);

    await supabase.from("messages").insert({
      conversation_id: activeConv,
      sender_id: user.id,
      content: newMessage.trim(),
    });

    setNewMessage("");
    setSending(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const activeConversation = conversations.find((c) => c.id === activeConv);

  const formatTime = (dateStr: string) => {
    const d = new Date(dateStr);
    const now = new Date();
    const isToday = d.toDateString() === now.toDateString();
    if (isToday) return d.toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" });
    return d.toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit" }) + " " +
      d.toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" });
  };

  if (authLoading || loading) {
    return (
      <div className="min-h-screen bg-background">
        <Navbar />
        <div className="flex items-center justify-center pt-32">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <div className="pt-24 pb-4">
        <div className="container mx-auto px-4 max-w-5xl">
          <h1 className="font-heading text-2xl font-bold text-foreground mb-4">Nachrichten</h1>

          <div className="bg-card rounded-xl border border-border overflow-hidden" style={{ height: "calc(100vh - 180px)" }}>
            <div className="flex h-full">
              {/* Conversation list */}
              <div className={`w-full sm:w-80 border-r border-border flex-shrink-0 flex flex-col ${activeConv ? "hidden sm:flex" : "flex"}`}>
                <div className="p-3 border-b border-border">
                  <p className="text-sm font-medium text-foreground">Alle Gespräche</p>
                </div>
                <div className="flex-1 overflow-y-auto">
                  {conversations.length === 0 ? (
                    <div className="p-6 text-center">
                      <MessageSquare className="w-10 h-10 text-muted-foreground mx-auto mb-2" />
                      <p className="text-sm text-muted-foreground">Noch keine Nachrichten.</p>
                      <p className="text-xs text-muted-foreground mt-1">Starte ein Gespräch über eine Fachkraft-Profilseite.</p>
                    </div>
                  ) : (
                    conversations.map((conv) => (
                      <button
                        key={conv.id}
                        onClick={() => setActiveConv(conv.id)}
                        className={`w-full text-left px-4 py-3 border-b border-border transition-colors ${
                          activeConv === conv.id ? "bg-primary/5" : "hover:bg-muted/50"
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0 overflow-hidden">
                            {conv.other_avatar ? (
                              <img src={conv.other_avatar} alt={conv.other_name} className="w-full h-full object-cover" />
                            ) : (
                              <UserRound className="w-5 h-5 text-primary/60" />
                            )}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium text-foreground truncate">{conv.other_name}</p>
                            <p className="text-xs text-muted-foreground">{formatTime(conv.updated_at)}</p>
                          </div>
                        </div>
                      </button>
                    ))
                  )}
                </div>
              </div>

              {/* Chat area */}
              <div className={`flex-1 flex flex-col ${!activeConv ? "hidden sm:flex" : "flex"}`}>
                {activeConv && activeConversation ? (
                  <>
                    {/* Chat header */}
                    <div className="px-4 py-3 border-b border-border flex items-center gap-3">
                      <button
                        onClick={() => setActiveConv(null)}
                        className="sm:hidden text-muted-foreground hover:text-foreground"
                      >
                        <ArrowLeft className="w-5 h-5" />
                      </button>
                      <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center overflow-hidden">
                        {activeConversation.other_avatar ? (
                          <img src={activeConversation.other_avatar} alt={activeConversation.other_name} className="w-full h-full object-cover" />
                        ) : (
                          <UserRound className="w-4 h-4 text-primary/60" />
                        )}
                      </div>
                      <p className="font-medium text-foreground text-sm">{activeConversation.other_name}</p>
                    </div>

                    {/* Messages */}
                    <div className="flex-1 overflow-y-auto p-4 space-y-3">
                      {messages.length === 0 && (
                        <p className="text-center text-sm text-muted-foreground py-8">
                          Schreibe die erste Nachricht!
                        </p>
                      )}
                      {messages.map((msg) => {
                        const isMine = msg.sender_id === user?.id;
                        const avatarSrc = isMine ? myProfile?.avatar_url : activeConversation?.other_avatar;
                        return (
                          <div key={msg.id} className={`flex items-end gap-2 ${isMine ? "justify-end" : "justify-start"}`}>
                            {!isMine && (
                              <div className="w-7 h-7 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0 overflow-hidden">
                                {avatarSrc ? (
                                  <img src={avatarSrc} alt="" className="w-full h-full object-cover" />
                                ) : (
                                  <UserRound className="w-3.5 h-3.5 text-primary/60" />
                                )}
                              </div>
                            )}
                            <div
                              className={`max-w-[70%] rounded-2xl px-4 py-2.5 ${
                                isMine
                                  ? "bg-primary text-primary-foreground rounded-br-md"
                                  : "bg-muted text-foreground rounded-bl-md"
                              }`}
                            >
                              <p className="text-sm whitespace-pre-line">{msg.content}</p>
                              <p className={`text-[10px] mt-1 ${isMine ? "text-primary-foreground/60" : "text-muted-foreground"}`}>
                                {formatTime(msg.created_at)}
                              </p>
                            </div>
                            {isMine && (
                              <div className="w-7 h-7 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0 overflow-hidden">
                                {avatarSrc ? (
                                  <img src={avatarSrc} alt="" className="w-full h-full object-cover" />
                                ) : (
                                  <UserRound className="w-3.5 h-3.5 text-primary/60" />
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                      <div ref={messagesEndRef} />
                    </div>

                    {/* Input */}
                    <div className="p-3 border-t border-border">
                      <div className="flex items-center gap-2">
                        <Input
                          value={newMessage}
                          onChange={(e) => setNewMessage(e.target.value)}
                          onKeyDown={handleKeyDown}
                          placeholder="Nachricht schreiben..."
                          className="flex-1"
                          disabled={sending}
                        />
                        <Button
                          size="icon"
                          onClick={handleSend}
                          disabled={!newMessage.trim() || sending}
                        >
                          <Send className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="flex-1 flex items-center justify-center">
                    <div className="text-center">
                      <MessageSquare className="w-12 h-12 text-muted-foreground mx-auto mb-3" />
                      <p className="text-sm text-muted-foreground">Wähle ein Gespräch aus</p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Nachrichten;
