import { useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import { Send, Loader2 } from "lucide-react";
import { SUPPORT_ERROR, SUPPORT_TEXT, type SupportAudience } from "@/content/support";

interface FeedbackDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * F7: Feedback und Fragen direkt an Alex. Kein Antwortzeit-Versprechen.
 * Nachrichten landen in der Tabelle feedback und sind im Admin-Bereich sichtbar.
 */
const FeedbackDialog = ({ open, onOpenChange }: FeedbackDialogProps) => {
  const { user, profile, roles } = useAuth();
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);

  const audience: SupportAudience = roles.includes("fachkraft") ? "sitter" : "eltern";
  const text = SUPPORT_TEXT[audience];

  const handleSend = async () => {
    if (!message.trim() || !user) return;
    setSending(true);
    try {
      const { error } = await supabase.from("feedback").insert({
        user_id: user.id,
        user_name: profile?.full_name || "Nutzer",
        message: message.trim(),
        status: "unread",
      });
      if (error) throw error;
      toast.success(text.sent);
      setMessage("");
      onOpenChange(false);
    } catch {
      toast.error(SUPPORT_ERROR);
    } finally {
      setSending(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="rounded-3xl border-2 border-amber-100 bg-gradient-to-br from-white to-amber-50/30 max-w-md">
        <DialogHeader>
          <DialogTitle className="font-heading font-bold text-lg text-foreground">{text.title}</DialogTitle>
          <DialogDescription className="text-sm text-muted-foreground leading-relaxed">{text.intro}</DialogDescription>
        </DialogHeader>
        <p className="text-sm text-muted-foreground leading-relaxed">{text.body}</p>
        <p className="text-sm font-semibold text-foreground">{text.signature}</p>
        <Textarea
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder={text.placeholder}
          aria-label="Nachricht an Alex"
          className="min-h-[120px] rounded-2xl border-2 border-amber-100 focus:border-amber-300 bg-white resize-none"
          maxLength={2000}
        />
        <Button
          onClick={handleSend}
          disabled={!message.trim() || sending}
          className="w-full rounded-2xl font-bold bg-amber-500 hover:bg-amber-600 text-white"
        >
          {sending ? (
            <Loader2 className="w-4 h-4 animate-spin mr-2" aria-hidden="true" />
          ) : (
            <Send className="w-4 h-4 mr-2" aria-hidden="true" />
          )}
          Absenden
        </Button>
      </DialogContent>
    </Dialog>
  );
};

export default FeedbackDialog;
