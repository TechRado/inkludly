import { useEffect, useState } from "react";
import { MessageCircle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { antwortzeitText } from "@/lib/antwortzeit";

/** F4: "Antwortet meist innerhalb von …" ab 3 Erstnachrichten. Nur mit Login. */
const AntwortzeitHinweis = ({ sitterProfileId }: { sitterProfileId: string | undefined }) => {
  const { user } = useAuth();
  const [text, setText] = useState<string | null>(null);

  useEffect(() => {
    let aktiv = true;
    if (!user || !sitterProfileId) {
      setText(null);
      return;
    }
    // Untypisiert, bis die generierten Typen die neue Funktion kennen.
    (supabase as any)
      .rpc("sitter_antwortzeit", { _sitter_profile_id: sitterProfileId })
      .then(({ data, error }: { data: { median_stunden: number | string | null }[] | null; error: unknown }) => {
        if (!aktiv || error || !data?.[0]) return;
        const wert = data[0].median_stunden;
        setText(antwortzeitText(wert == null ? null : Number(wert)));
      });
    return () => {
      aktiv = false;
    };
  }, [user, sitterProfileId]);

  if (!text) return null;
  return (
    <p className="text-xs text-muted-foreground text-center flex items-center justify-center gap-1.5">
      <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
      {text}
    </p>
  );
};

export default AntwortzeitHinweis;
