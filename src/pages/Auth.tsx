import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { useToast } from "@/hooks/use-toast";
import { Shield, ArrowLeft, Mail, Lock, User, Heart, Stethoscope } from "lucide-react";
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

        if (data.user) {
          await supabase.from("user_roles").insert({ user_id: data.user.id, role });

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

  /* ── Branding header ── */
  const BrandHeader = () => (
    <div className="flex flex-col items-center mb-6">
      <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-sky-400 to-primary flex items-center justify-center shadow-lg mb-3">
        <Shield className="w-8 h-8 text-white" />
      </div>
      <span className="text-2xl font-black tracking-tight text-foreground">SpezialSitter</span>
    </div>
  );

  /* ── Forgot password view ── */
  if (showForgot) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-sky-50/60 to-white flex items-center justify-center px-4">
        <div className="w-full max-w-md">
          <button onClick={() => setShowForgot(false)} className="flex items-center gap-2 mb-8 text-muted-foreground hover:text-foreground transition-colors">
            <ArrowLeft className="w-4 h-4" />
            Zurück zum Login
          </button>

          <div className="bg-card rounded-[1.5rem] p-8 shadow-lg border-0">
            <BrandHeader />

            <div className="flex justify-center mb-4">
              <div className="w-12 h-12 rounded-full bg-amber-100 flex items-center justify-center">
                <Mail className="w-6 h-6 text-amber-600" />
              </div>
            </div>

            <h1 className="font-heading text-2xl font-bold text-foreground text-center mb-1">Passwort vergessen?</h1>
            <p className="text-sm text-muted-foreground text-center mb-6">
              Gib deine E-Mail-Adresse ein und wir senden dir einen Link zum Zurücksetzen.
            </p>

            <form onSubmit={handleForgotPassword} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="forgotEmail" className="flex items-center gap-1.5 text-muted-foreground">
                  <Mail className="w-3.5 h-3.5" /> E-Mail
                </Label>
                <Input id="forgotEmail" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required className="rounded-xl h-11" placeholder="name@beispiel.de" />
              </div>
              <Button type="submit" className="w-full rounded-xl h-12 text-base font-semibold bg-gradient-to-r from-sky-500 to-primary shadow-md hover:shadow-lg transition-shadow" disabled={forgotLoading}>
                {forgotLoading ? "Laden..." : "Link senden"}
              </Button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  /* ── Main auth view ── */
  return (
    <div className="min-h-screen bg-gradient-to-b from-sky-50/60 to-white flex items-center justify-center px-4 py-8">
      <div className="w-full max-w-md">
        <Link to="/" className="flex items-center gap-2 mb-8 text-muted-foreground hover:text-foreground transition-colors">
          <ArrowLeft className="w-4 h-4" />
          Zurück zur Startseite
        </Link>

        <div className="bg-card rounded-[1.5rem] p-8 shadow-lg border-0">
          <BrandHeader />

          <h1 className="font-heading text-2xl font-bold text-foreground text-center mb-1">
            {isLogin ? "Willkommen zurück!" : "Konto erstellen"}
          </h1>
          <p className="text-sm text-muted-foreground text-center mb-6">
            {isLogin ? "Melde dich an, um fortzufahren." : "Unverbindlich und ohne Grundgebühr."}
          </p>

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* ── Name & role (signup only) ── */}
            {!isLogin && (
              <>
                <div className="space-y-1.5">
                  <Label htmlFor="fullName" className="flex items-center gap-1.5 text-muted-foreground">
                    <User className="w-3.5 h-3.5" /> Vollständiger Name
                  </Label>
                  <Input id="fullName" value={fullName} onChange={(e) => setFullName(e.target.value)} required className="rounded-xl h-11" placeholder="Max Mustermann" />
                </div>

                <div className="space-y-1.5">
                  <Label className="text-muted-foreground">Ich bin...</Label>
                  <div className="grid grid-cols-2 gap-3">
                    {/* Eltern card */}
                    <button
                      type="button"
                      onClick={() => setRole("eltern")}
                      className={`flex flex-col items-center gap-2 p-4 rounded-[1.2rem] border-2 transition-all ${
                        role === "eltern"
                          ? "border-sky-400 bg-sky-50/70 ring-2 ring-sky-200"
                          : "border-border bg-muted/30 hover:border-sky-200"
                      }`}
                    >
                      <div className={`w-10 h-10 rounded-full flex items-center justify-center ${role === "eltern" ? "bg-sky-200" : "bg-sky-100"}`}>
                        <Heart className="w-5 h-5 text-sky-600" />
                      </div>
                      <span className="text-sm font-semibold text-foreground">Elternteil</span>
                      <span className="text-[11px] text-muted-foreground leading-tight text-center">Betreuung für mein Kind finden</span>
                    </button>

                    {/* Fachkraft card */}
                    <button
                      type="button"
                      onClick={() => setRole("fachkraft")}
                      className={`flex flex-col items-center gap-2 p-4 rounded-[1.2rem] border-2 transition-all ${
                        role === "fachkraft"
                          ? "border-rose-400 bg-rose-50/70 ring-2 ring-rose-200"
                          : "border-border bg-muted/30 hover:border-rose-200"
                      }`}
                    >
                      <div className={`w-10 h-10 rounded-full flex items-center justify-center ${role === "fachkraft" ? "bg-rose-200" : "bg-rose-100"}`}>
                        <Stethoscope className="w-5 h-5 text-rose-600" />
                      </div>
                      <span className="text-sm font-semibold text-foreground">Fachkraft</span>
                      <span className="text-[11px] text-muted-foreground leading-tight text-center">Als Betreuer:in Familien helfen</span>
                    </button>
                  </div>
                </div>
              </>
            )}

            {/* ── Email ── */}
            <div className="space-y-1.5">
              <Label htmlFor="email" className="flex items-center gap-1.5 text-muted-foreground">
                <Mail className="w-3.5 h-3.5" /> E-Mail
              </Label>
              <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required className="rounded-xl h-11" placeholder="name@beispiel.de" />
            </div>

            {/* ── Password ── */}
            <div className="space-y-1.5">
              <Label htmlFor="password" className="flex items-center gap-1.5 text-muted-foreground">
                <Lock className="w-3.5 h-3.5" /> Passwort
              </Label>
              <Input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={6} className="rounded-xl h-11" placeholder="Mindestens 6 Zeichen" />
            </div>

            {/* ── Forgot password link ── */}
            {isLogin && (
              <div className="text-right">
                <button type="button" onClick={() => setShowForgot(true)} className="text-xs text-primary hover:underline">
                  Passwort vergessen?
                </button>
              </div>
            )}

            {/* ── Disclaimer ── */}
            {!isLogin && (
              <div className="flex items-start gap-3 p-4 bg-amber-50/60 rounded-[1.2rem] border border-amber-200/60">
                <Checkbox
                  id="disclaimer"
                  checked={disclaimerAccepted}
                  onCheckedChange={(v) => setDisclaimerAccepted(v === true)}
                  className="mt-0.5"
                />
                <label htmlFor="disclaimer" className="text-xs text-muted-foreground leading-relaxed cursor-pointer">
                  Ich bestätige, dass SpezialSitter ein reiner Vermittler ist und keine Haftung
                  für die Betreuungsqualität oder die Richtigkeit hochgeladener Dokumente übernimmt.
                  Dokumente sind beim persönlichen Kennenlernen im Original zu prüfen.
                </label>
              </div>
            )}

            {/* ── Submit ── */}
            <Button type="submit" className="w-full rounded-xl h-12 text-base font-semibold bg-gradient-to-r from-sky-500 to-primary shadow-md hover:shadow-lg transition-shadow" disabled={loading}>
              {loading ? "Laden..." : isLogin ? "Anmelden" : "Jetzt registrieren"}
            </Button>
          </form>

          {/* ── Toggle login/register ── */}
          <p className="text-sm text-center mt-6 text-muted-foreground">
            {isLogin ? "Noch kein Konto? " : "Bereits registriert? "}
            <button onClick={() => setIsLogin(!isLogin)} className="text-primary hover:underline font-semibold">
              {isLogin ? "Jetzt registrieren" : "Anmelden"}
            </button>
          </p>
        </div>
      </div>
    </div>
  );
};

export default Auth;
