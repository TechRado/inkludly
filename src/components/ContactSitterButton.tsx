import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Loader2, MessageCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";

interface ContactSitterButtonProps {
  sitterUserId: string | null | undefined;
}

/**
 * F1 (#63): Familien schreiben einem Sitter direkt, ohne vorher einen Termin anzufragen.
 * Kein Pionier-, Premium- oder Bezahlstatus nötig. Kontakt ist kostenlos.
 */
export default function ContactSitterButton({ sitterUserId }: ContactSitterButtonProps) {
  const { user, roles } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);

  // Auf dem eigenen Profil gibt es nichts anzuschreiben. Sitter-Konten schreiben
  // keine anderen Sitter an, sonst stünde ein Sitter als Elternteil im Gespräch.
  const isSitterOnly = roles.includes("fachkraft") && !roles.includes("eltern");
  if (!sitterUserId || user?.id === sitterUserId || isSitterOnly) return null;

  const handleClick = async () => {
    if (!user) {
      toast.error("Bitte melde dich an.");
      navigate("/auth");
      return;
    }
    setLoading(true);
    try {
      const { data: existing, error: findErr } = await supabase
        .from("conversations")
        .select("id")
        .eq("parent_id", user.id)
        .eq("sitter_user_id", sitterUserId)
        .maybeSingle();
      if (findErr) throw findErr;
      if (!existing) {
        const { error: insertErr } = await supabase
          .from("conversations")
          .insert({ parent_id: user.id, sitter_user_id: sitterUserId });
        if (insertErr) throw insertErr;
      }
      navigate("/nachrichten");
    } catch {
      toast.error("Das Gespräch konnte nicht gestartet werden. Bitte versucht es noch einmal.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Button
      type="button"
      variant="outline"
      onClick={handleClick}
      disabled={loading}
      className="w-full py-6 rounded-card font-bold text-base"
    >
      {loading ? (
        <Loader2 className="w-5 h-5 mr-2 animate-spin" aria-hidden="true" />
      ) : (
        <MessageCircle className="w-5 h-5 mr-2" aria-hidden="true" />
      )}
      Nachricht schreiben
    </Button>
  );
}
