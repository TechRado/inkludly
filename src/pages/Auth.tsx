import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { useToast } from "@/hooks/use-toast";
import { Shield, ArrowLeft } from "lucide-react";
import { Link } from "react-router-dom";
import type { Database } from "@/integrations/supabase/types";

type AppRole = Database["public"]["Enums"]["app_role"];

const Auth = () => {
  const [isLogin, setIsLogin] = useState(true);
  const [showForgot, setShowForgot] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [role, setRole] = useState<AppRole>("eltern");
  const [disclaimerAccepted, setDisclaimerAccepted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [forgotLoading, setForgotLoading] = useState(false);
  const { toast } = useToast();
  const navigate = useNavigate();

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) {
      toast({ title: "Bitte gib deine E-Mail-Adresse ein.", variant: "destructive" });
      return;
    }
    setForgotLoading(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/passwort-zuruecksetzen`,
      });
      if (error) throw error;
      toast({
        title: "E-Mail gesendet!",
        description: "Prüfe dein Postfach für den Link zum Zurücksetzen.",
      });
      setShowForgot(false);
    } catch (error: any) {
      toast({ title: "Fehler", description: error.message, variant: "destructive" });
    } finally {
      setForgotLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      if (isLogin) {
        const { data: signInData, error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;

        if (signInData.user) {
          // Check if blocked
          const { data: profileData } = await supabase
            .from("profiles")
            .select("is_blocked")
            .eq("user_id", signInData.user.id)
            .single();

          if (profileData && (profileData as any).is_blocked) {
            await supabase.auth.signOut();
            toast({ title: "Konto gesperrt", description: "Dein Konto wurde von einem Administrator gesperrt.", variant: "destructive" });
            setLoading(false);
            return;
          }

          const { data: roles } = await supabase.from("user_roles").select("role").eq("user_id", signInData.user.id);
          const userRoles = roles?.map(r => r.role) ?? [];
          if (userRoles.includes("fachkraft")) {
            navigate("/sitter/profil");
          } else if (userRoles.includes("eltern")) {
            const onboardingPending = localStorage.getItem("onboarding_pending");
            const onboardingComplete = localStorage.getItem("onboarding_complete");
            if (onboardingPending && !onboardingComplete) {
              localStorage.removeItem("onboarding_pending");
              navigate("/onboarding");
            } else {
              navigate("/dashboard");
            }
          } else {
            navigate("/");
          }
        }
      } else {
        if (!disclaimerAccepted) {
          toast({ title: "Bitte bestätige den Haftungsausschluss.", variant: "destructive" });
          setLoading(false);
          return;
        }
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: { full_name: fullName },
            emailRedirectTo: window.location.origin,
          },
        });
        if (error) throw error;

        // Assign role
        if (data.user) {
          await supabase.from("user_roles").insert({ user_id: data.user.id, role });

          // If fachkraft, create sitter_profile
          if (role === "fachkraft") {
            const { data: profileData } = await supabase
              .from("profiles")
              .select("id")
              .eq("user_id", data.user.id)
              .single();
            if (profileData) {
              await supabase.from("sitter_profiles").insert({ profile_id: profileData.id });
            }
          }
        }

        toast({
          title: "Registrierung erfolgreich!",
          description: "Bitte bestätige deine E-Mail-Adresse.",
        });

        // Mark for onboarding if parent
        if (role === "eltern") {
          localStorage.setItem("onboarding_pending", "true");
        }
      }
    } catch (error: any) {
      toast({ title: "Fehler", description: error.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  if (showForgot) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center px-4">
        <div className="w-full max-w-md">
          <button onClick={() => setShowForgot(false)} className="flex items-center gap-2 mb-8 text-muted-foreground hover:text-foreground transition-colors">
            <ArrowLeft className="w-4 h-4" />
            Zurück zum Login
          </button>

          <div className="bg-card rounded-2xl p-8 border border-border card-elevated">
            <div className="flex items-center gap-2 mb-6">
              <div className="w-9 h-9 rounded-lg hero-gradient flex items-center justify-center">
                <Shield className="w-5 h-5 text-primary-foreground" />
              </div>
              <span className="font-heading font-bold text-lg text-foreground">SpezialSitter</span>
            </div>

            <h1 className="font-heading text-2xl font-bold text-foreground mb-2">Passwort vergessen?</h1>
            <p className="text-sm text-muted-foreground mb-6">
              Gib deine E-Mail-Adresse ein und wir senden dir einen Link zum Zurücksetzen.
            </p>

            <form onSubmit={handleForgotPassword} className="space-y-4">
              <div>
                <Label htmlFor="forgotEmail">E-Mail</Label>
                <Input id="forgotEmail" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
              </div>
              <Button type="submit" className="w-full" disabled={forgotLoading}>
                {forgotLoading ? "Laden..." : "Link senden"}
              </Button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex items-center justify-center px-4">
      <div className="w-full max-w-md">
        <Link to="/" className="flex items-center gap-2 mb-8 text-muted-foreground hover:text-foreground transition-colors">
          <ArrowLeft className="w-4 h-4" />
          Zurück zur Startseite
        </Link>

        <div className="bg-card rounded-2xl p-8 border border-border card-elevated">
          <div className="flex items-center gap-2 mb-6">
            <div className="w-9 h-9 rounded-lg hero-gradient flex items-center justify-center">
              <Shield className="w-5 h-5 text-primary-foreground" />
            </div>
            <span className="font-heading font-bold text-lg text-foreground">SpezialSitter</span>
          </div>

          <h1 className="font-heading text-2xl font-bold text-foreground mb-2">
            {isLogin ? "Anmelden" : "Registrieren"}
          </h1>
          <p className="text-sm text-muted-foreground mb-6">
            {isLogin ? "Willkommen zurück!" : "Erstelle dein Konto – unverbindlich und ohne Grundgebühr."}
          </p>

          <form onSubmit={handleSubmit} className="space-y-4">
            {!isLogin && (
              <>
                <div>
                  <Label htmlFor="fullName">Vollständiger Name</Label>
                  <Input id="fullName" value={fullName} onChange={(e) => setFullName(e.target.value)} required />
                </div>
                <div>
                  <Label>Ich bin...</Label>
                  <div className="flex gap-3 mt-1.5">
                    <Button
                      type="button"
                      variant={role === "eltern" ? "default" : "outline"}
                      size="sm"
                      onClick={() => setRole("eltern")}
                    >
                      Elternteil
                    </Button>
                    <Button
                      type="button"
                      variant={role === "fachkraft" ? "default" : "outline"}
                      size="sm"
                      onClick={() => setRole("fachkraft")}
                    >
                      Fachkraft
                    </Button>
                  </div>
                </div>
              </>
            )}

            <div>
              <Label htmlFor="email">E-Mail</Label>
              <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </div>
            <div>
              <Label htmlFor="password">Passwort</Label>
              <Input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={6} />
            </div>

            {isLogin && (
              <div className="text-right">
                <button
                  type="button"
                  onClick={() => setShowForgot(true)}
                  className="text-xs text-primary hover:underline"
                >
                  Passwort vergessen?
                </button>
              </div>
            )}

            {!isLogin && (
              <div className="flex items-start gap-3 p-3 bg-accent/50 rounded-lg border border-border">
                <Checkbox
                  id="disclaimer"
                  checked={disclaimerAccepted}
                  onCheckedChange={(v) => setDisclaimerAccepted(v === true)}
                />
                <label htmlFor="disclaimer" className="text-xs text-muted-foreground leading-relaxed cursor-pointer">
                  Ich bestätige, dass SpezialSitter ein reiner Vermittler ist und keine Haftung
                  für die Betreuungsqualität oder die Richtigkeit hochgeladener Dokumente übernimmt.
                  Dokumente sind beim persönlichen Kennenlernen im Original zu prüfen.
                </label>
              </div>
            )}

            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? "Laden..." : isLogin ? "Anmelden" : "Jetzt registrieren"}
            </Button>
          </form>

          <p className="text-sm text-center mt-4 text-muted-foreground">
            {isLogin ? "Noch kein Konto? " : "Bereits registriert? "}
            <button onClick={() => setIsLogin(!isLogin)} className="text-primary hover:underline font-medium">
              {isLogin ? "Jetzt registrieren" : "Anmelden"}
            </button>
          </p>
        </div>
      </div>
    </div>
  );
};

export default Auth;
