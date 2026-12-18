import { useState } from "react";
import { Flag, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { MELDE_GRUENDE, MELDEN_TEXT, type MeldeGrund } from "@/content/melden";
import { cn } from "@/lib/utils";

interface MeldenButtonProps {
  reportedUserId: string | null | undefined;
  context: "profil" | "chat";
  conversationId?: string | null;
  className?: string;
}

/**
 * F6: Profil oder Chat melden. Läuft über die Funktion melden(), die Tabelle
 * ist für Nutzer nicht beschreibbar. Der Freitext geht nie in Logs oder Toasts.
 */
const MeldenButton = ({ reportedUserId, context, conversationId, className }: MeldenButtonProps) => {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [grund, setGrund] = useState<MeldeGrund | null>(null);
  const [details, setDetails] = useState("");
  const [sending, setSending] = useState(false);

  if (!user || !reportedUserId || reportedUserId === user.id) return null;

  const senden = async () => {
    if (!grund) return;
    setSending(true);
    // Untypisiert, bis die generierten Typen die neue Funktion kennen.
    const { error } = await (supabase as any).rpc("melden", {
      _reported_user_id: reportedUserId,
      _context: context,
      _reason: grund,
      _details: details.trim(),
      _conversation_id: context === "chat" ? conversationId ?? null : null,
    });
    setSending(false);
    if (error) {
      toast.error(MELDEN_TEXT.fehler);
      return;
    }
    toast.success(MELDEN_TEXT.gesendet);
    setOpen(false);
    setGrund(null);
    setDetails("");
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={cn(
          "inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-rose-600 transition-colors",
          className,
        )}
      >
        <Flag className="w-3.5 h-3.5" aria-hidden="true" />
        {MELDEN_TEXT.button}
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="rounded-3xl max-w-md">
          <DialogHeader>
            <DialogTitle className="font-heading font-bold text-lg">{MELDEN_TEXT.title}</DialogTitle>
            <DialogDescription className="text-sm leading-relaxed">{MELDEN_TEXT.intro}</DialogDescription>
          </DialogHeader>
          <fieldset className="space-y-2">
            <legend className="sr-only">Grund</legend>
            {MELDE_GRUENDE.map((g) => (
              <label
                key={g.value}
                className={cn(
                  "flex items-center gap-3 rounded-2xl border-2 px-3 py-2 text-sm cursor-pointer",
                  grund === g.value ? "border-rose-300 bg-rose-50" : "border-border",
                )}
              >
                <input
                  type="radio"
                  name="melde-grund"
                  value={g.value}
                  checked={grund === g.value}
                  onChange={() => setGrund(g.value)}
                />
                {g.label}
              </label>
            ))}
          </fieldset>
          <Textarea
            value={details}
            onChange={(e) => setDetails(e.target.value)}
            aria-label={MELDEN_TEXT.detailsLabel}
            placeholder={MELDEN_TEXT.detailsLabel}
            maxLength={2000}
            className="min-h-[100px] rounded-2xl resize-none"
          />
          <p className="text-xs text-muted-foreground">{MELDEN_TEXT.notfall}</p>
          <Button onClick={senden} disabled={!grund || sending} className="w-full rounded-2xl font-bold">
            {sending && <Loader2 className="w-4 h-4 animate-spin mr-2" aria-hidden="true" />}
            {MELDEN_TEXT.senden}
          </Button>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default MeldenButton;
