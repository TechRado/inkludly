import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import { Send, Loader2 } from "lucide-react";

interface FeedbackDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const FeedbackDialog = ({ open, onOpenChange }: FeedbackDialogProps) => {
  const { user, profile } = useAuth();
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);

  const handleSend = async () => {
    if (!message.trim() || !user) return;
    setSending(true);

    const userName = profile?.full_name || "Nutzer";

    // Insert into feedback table
    await supabase.from("feedback").insert({
      user_id: user.id,
      user_name: userName,
      message: message.trim(),
      status: "unread",
    });

    // Also notify admin
    const { data: adminRoles } = await supabase
      .from("user_roles")
      .select("user_id")
      .eq("role", "admin")
      .limit(1);

    const adminUserId = adminRoles?.[0]?.user_id;
    if (adminUserId) {
      await supabase.from("notifications").insert({
        user_id: adminUserId,
        title: `Feedback von ${userName}`,
        body: message.trim(),
        link: "/admin",
      });
    }

    toast.success("Danke! Dein Feedback ist angekommen. 💛");
    setMessage("");
    setSending(false);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="rounded-3xl border-2 border-amber-100 bg-gradient-to-br from-white to-amber-50/30 max-w-md">
        <DialogHeader>
          <DialogTitle className="font-heading font-black text-lg text-foreground">
            Feedback direkt an mich 💌
          </DialogTitle>
        </DialogHeader>
        <p className="text-sm text-muted-foreground leading-relaxed">
          Egal ob Fehlermeldung, Kritik oder neue Idee — schreib mir einfach alles. Jede Nachricht lese ich persönlich.
        </p>
        <Textarea
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Dein Feedback, deine Idee, deine Kritik..."
          className="min-h-[120px] rounded-2xl border-2 border-amber-100 focus:border-amber-300 bg-white resize-none"
          maxLength={2000}
        />
        <Button
          onClick={handleSend}
          disabled={!message.trim() || sending}
          className="w-full rounded-2xl font-bold bg-amber-500 hover:bg-amber-600 text-white"
        >
          {sending ? (
            <Loader2 className="w-4 h-4 animate-spin mr-2" />
          ) : (
            <Send className="w-4 h-4 mr-2" />
          )}
          Absenden
        </Button>
      </DialogContent>
    </Dialog>
  );
};

export default FeedbackDialog;
