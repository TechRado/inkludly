import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { Shield, ArrowLeft } from "lucide-react";
import { Link } from "react-router-dom";

const PasswortZuruecksetzen = () => {
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [isRecovery, setIsRecovery] = useState(false);
  const [checkingLink, setCheckingLink] = useState(true);
  const { toast } = useToast();
  const navigate = useNavigate();

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") {
        setIsRecovery(true);
        setCheckingLink(false);
      }
    });

    const openRecoverySession = async () => {
      const query = new URLSearchParams(window.location.search);
      const hash = new URLSearchParams(window.location.hash.replace(/^#/, ""));
      const code = query.get("code");
      const tokenHash = query.get("token_hash");
      const type = query.get("type") ?? hash.get("type");

      try {
        if (code) {
          const { error } = await supabase.auth.exchangeCodeForSession(code);
          if (error) throw error;
          setIsRecovery(true);
        } else if (tokenHash && type === "recovery") {
          const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type: "recovery" });
          if (error) throw error;
          setIsRecovery(true);
        } else if (type === "recovery") {
          const { data } = await supabase.auth.getSession();
          setIsRecovery(Boolean(data.session));
        }
      } catch {
        setIsRecovery(false);
      } finally {
        setCheckingLink(false);
      }
    };

    void openRecoverySession();

    return () => subscription.unsubscribe();
  }, []);

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();

    if (password !== confirmPassword) {
      toast({ title: "Fehler", description: "Passwörter stimmen nicht überein.", variant: "destructive" });
      return;
    }

    if (password.length < 6) {
      toast({ title: "Fehler", description: "Passwort muss mindestens 6 Zeichen lang sein.", variant: "destructive" });
      return;
    }

    setLoading(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;

      toast({ title: "Passwort geändert!", description: "Du kannst dich jetzt mit deinem neuen Passwort anmelden." });
      navigate("/auth");
    } catch (error: any) {
      toast({ title: "Fehler", description: error.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  if (checkingLink) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center px-4">
        <p className="text-sm text-muted-foreground">Reset-Link wird geprüft …</p>
      </div>
    );
  }

  if (!isRecovery) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center px-4">
        <div className="w-full max-w-md">
          <Link to="/auth" className="flex items-center gap-2 mb-8 text-muted-foreground hover:text-foreground transition-colors">
            <ArrowLeft className="w-4 h-4" />
            Zurück zum Login
          </Link>
          <div className="bg-card rounded-2xl p-8 border border-border card-elevated text-center">
            <div className="flex items-center gap-2 mb-6 justify-center">
              <div className="w-9 h-9 rounded-lg hero-gradient flex items-center justify-center">
                <Shield className="w-5 h-5 text-primary-foreground" />
              </div>
              <span className="font-heading font-bold text-lg text-foreground">SpezialSitter</span>
            </div>
            <h1 className="font-heading text-2xl font-bold text-foreground mb-2">Ungültiger Link</h1>
            <p className="text-sm text-muted-foreground mb-6">
              Der Link zum Zurücksetzen des Passworts ist ungültig oder abgelaufen. Bitte fordere einen neuen an.
            </p>
            <Link to="/auth">
              <Button className="w-full">Zurück zum Login</Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex items-center justify-center px-4">
      <div className="w-full max-w-md">
        <Link to="/auth" className="flex items-center gap-2 mb-8 text-muted-foreground hover:text-foreground transition-colors">
          <ArrowLeft className="w-4 h-4" />
          Zurück zum Login
        </Link>

        <div className="bg-card rounded-2xl p-8 border border-border card-elevated">
          <div className="flex items-center gap-2 mb-6">
            <div className="w-9 h-9 rounded-lg hero-gradient flex items-center justify-center">
              <Shield className="w-5 h-5 text-primary-foreground" />
            </div>
            <span className="font-heading font-bold text-lg text-foreground">SpezialSitter</span>
          </div>

          <h1 className="font-heading text-2xl font-bold text-foreground mb-2">Neues Passwort setzen</h1>
          <p className="text-sm text-muted-foreground mb-6">Gib dein neues Passwort ein.</p>

          <form onSubmit={handleReset} className="space-y-4">
            <div>
              <Label htmlFor="password">Neues Passwort</Label>
              <Input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={6} />
            </div>
            <div>
              <Label htmlFor="confirmPassword">Passwort bestätigen</Label>
              <Input id="confirmPassword" type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} required minLength={6} />
            </div>
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? "Laden..." : "Passwort ändern"}
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
};

export default PasswortZuruecksetzen;
