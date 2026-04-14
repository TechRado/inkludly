import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

export const useUnreadCount = () => {
  const { user } = useAuth();
  const [unreadCount, setUnreadCount] = useState(0);

  const fetchCount = useCallback(async () => {
    if (!user) { setUnreadCount(0); return; }

    const { count } = await supabase
      .from("messages")
      .select("*, conversations!inner(id)", { count: "exact", head: true })
      .is("read_at", null)
      .neq("sender_id", user.id)
      .or(`parent_id.eq.${user.id},sitter_user_id.eq.${user.id}`, { referencedTable: "conversations" });

    setUnreadCount(count ?? 0);
  }, [user]);

  useEffect(() => {
    fetchCount();

    if (!user) return;

    const channel = supabase
      .channel("unread-badge")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages" }, () => fetchCount())
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "messages" }, () => fetchCount())
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [fetchCount, user]);

  return unreadCount;
};
