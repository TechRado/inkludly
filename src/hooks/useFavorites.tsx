import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

export function useFavorites() {
  const { user } = useAuth();
  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!user) { setFavoriteIds(new Set()); return; }
    setLoading(true);
    supabase
      .from("favorites")
      .select("sitter_profile_id")
      .eq("parent_id", user.id)
      .then(({ data }) => {
        setFavoriteIds(new Set((data || []).map((f) => f.sitter_profile_id)));
        setLoading(false);
      });
  }, [user]);

  const toggleFavorite = useCallback(async (sitterProfileId: string) => {
    if (!user) return;
    const isFav = favoriteIds.has(sitterProfileId);
    // Optimistic update
    setFavoriteIds((prev) => {
      const next = new Set(prev);
      if (isFav) next.delete(sitterProfileId);
      else next.add(sitterProfileId);
      return next;
    });

    if (isFav) {
      await supabase.from("favorites").delete().eq("parent_id", user.id).eq("sitter_profile_id", sitterProfileId);
    } else {
      await supabase.from("favorites").insert({ parent_id: user.id, sitter_profile_id: sitterProfileId });
    }
  }, [user, favoriteIds]);

  const isFavorite = useCallback((sitterProfileId: string) => favoriteIds.has(sitterProfileId), [favoriteIds]);

  return { isFavorite, toggleFavorite, favoriteIds, loading };
}
