import { useState, useEffect } from "react";
import { FREE_PROMISE } from "@/content/freePromise";
import { useNavigate, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { Mail, Lock, ArrowRight, Sparkles, Loader2, Sun, Heart, Smile, Baby, Hand, KeyRound, CheckCircle } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

const Auth = () => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [betaCode, setBetaCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [isSignUp, setIsSignUp] = useState(false);
  const [isForgot, setIsForgot] = useState(false);
  const [role, setRole] = useState<"parent" | "sitter">("parent");
  const [appliedBetaCode, setAppliedBetaCode] = useState<string | null>(null);

  const { user } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [searchParams] = useSearchParams();

  useEffect(() => {
    const code = searchParams.get("code");
    const signup = searchParams.get("signup");
    if (code) {
      setBetaCode(code.toUpperCase());
      setAppliedBetaCode(code.toUpperCase());
    }
    if (signup === "1" || code) setIsSignUp(true);
  }, [searchParams]);

  useEffect(() => {
    if (user) navigate("/dashboard");
  }, [user, navigate]);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (isForgot) {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/passwort-zuruecksetzen`,
        });
        if (error) throw error;
        toast({
          title: "E-Mail unterwegs! 💌",
          description: "Schau in dein Postfach für den Reset-Link.",
        });
        setIsForgot(false);
      } else if (isSignUp) {
        const codeTrim = betaCode.trim();
        if (!codeTrim) throw new Error("Bitte gib deinen Beta-Code ein.");
        const { data: ok, error: vErr } = await supabase.rpc("validate_beta_code", { _code: codeTrim });
        if (vErr) throw vErr;
        if (!ok) throw new Error("Ungültiger oder bereits genutzter Beta-Code.");

        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: { data: { role }, emailRedirectTo: `${window.location.origin}/dashboard` },
        });
        if (error) throw error;

        // Versuche sofort einzulösen (klappt nur wenn Auto-Confirm aktiv ist und Session existiert).
        // Sonst greift der Fallback in useAuth nach E-Mail-Bestätigung.
        try {
          await supabase.rpc("redeem_beta_code", { _code: codeTrim });
        } catch (_) {
          // Code zwischenparken für die erste Session
          localStorage.setItem("pending_beta_code", codeTrim);
        }
        toast({ title: "Willkommen in der Crew! 🌈", description: "Schau mal in dein Postfach." });
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        navigate("/dashboard");
      }
    } catch (error: any) {
      toast({ title: "Hoppla!", description: error.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-white flex flex-col justify-center items-center p-6 relative overflow-hidden font-sans">
      {/* SOFT BACKGROUND AURA */}
      <motion.div
        animate={{ scale: [1, 1.1, 1] }}
        transition={{ duration: 12, repeat: Infinity }}
        className="absolute top-[-10%] left-[-10%] w-[40rem] h-[40rem] bg-sky-50 rounded-full blur-[120px] opacity-60"
      />
      <motion.div
        animate={{ scale: [1, 1.2, 1] }}
        transition={{ duration: 10, repeat: Infinity, delay: 2 }}
        className="absolute bottom-[-10%] right-[-10%] w-[35rem] h-[35rem] bg-emerald-50 rounded-full blur-[130px] opacity-50"
      />

      {/* DER BUNTE REGENBOGEN-RAHMEN */}
      <div className="w-full max-w-[486px] p-[3px] rounded-[3.6rem] bg-gradient-to-r from-amber-200 via-rose-200 to-sky-200 shadow-[0_40px_120px_rgba(139,115,85,0.08)] z-10">
        <motion.div
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          className="w-full bg-white rounded-[3.5rem] p-8 md:p-12 relative"
        >
          {/* LOGO BEREICH */}
          <div className="text-center mb-10">
            <div className="relative inline-block">
              <motion.div
                animate={{ rotate: 360 }}
                transition={{ duration: 25, repeat: Infinity, ease: "linear" }}
                className="absolute inset-0 bg-gradient-to-tr from-amber-200 via-rose-200 to-sky-200 rounded-full blur-lg opacity-30"
              />
              <div className="w-24 h-24 bg-amber-100 rounded-full flex items-center justify-center relative z-10 shadow-sm border-4 border-white">
                <Sun className="w-12 h-12 text-amber-500 fill-amber-500/20" />
              </div>
            </div>

            <h1 className="text-4xl font-bold text-slate-800 tracking-tight mt-6">
              inkludly <span className="text-rose-400">!</span>
            </h1>
            <p className="text-slate-500 font-bold text-lg mt-1 flex items-center justify-center gap-2">
              Bunt. Offen. Wir. <Sparkles className="w-4 h-4 text-amber-400 fill-current" />
            </p>
          </div>

          {/* SWITCHER */}
          <div className="flex bg-slate-50 p-1.5 rounded-[2.2rem] mb-10 border border-slate-100">
            <button
              onClick={() => { setIsSignUp(false); setIsForgot(false); }}
              className={`flex-1 py-3.5 rounded-[1.8rem] text-sm font-bold transition-all ${!isSignUp ? "bg-white text-slate-800 shadow-md" : "text-slate-500 hover:text-slate-500"}`}
            >
              Login
            </button>
            <button
              onClick={() => { setIsSignUp(true); setIsForgot(false); }}
              className={`flex-1 py-3.5 rounded-[1.8rem] text-sm font-bold transition-all ${isSignUp ? "bg-white text-slate-800 shadow-md" : "text-slate-500 hover:text-slate-500"}`}
            >
              Neu hier?
            </button>
          </div>

          <form onSubmit={handleAuth} className="space-y-6">
            {/* ROLE SELECTOR */}
            <AnimatePresence>
              {isSignUp && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  className="space-y-4 mb-8 overflow-hidden"
                >
                  <div className="grid grid-cols-2 gap-4 p-1">
                    <button
                      type="button"
                      onClick={() => setRole("parent")}
                      className={`p-6 rounded-pill border-[3px] flex flex-col items-center gap-3 transition-all transform active:scale-95 ${role === "parent" ? "border-amber-200 bg-amber-50/50 shadow-lg shadow-amber-100/50" : "border-slate-50 bg-slate-50/50 opacity-60"}`}
                    >
                      <div className="w-12 h-12 rounded-full bg-white flex items-center justify-center shadow-sm">
                        <Baby className={`w-6 h-6 ${role === "parent" ? "text-amber-500" : "text-slate-500"}`} />
                      </div>
                      <span className="text-xs font-bold text-slate-600 uppercase tracking-wider">Familie</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setRole("sitter")}
                      className={`p-6 rounded-pill border-[3px] flex flex-col items-center gap-3 transition-all transform active:scale-95 ${role === "sitter" ? "border-emerald-200 bg-emerald-50/50 shadow-lg shadow-emerald-100/50" : "border-slate-50 bg-slate-50/50 opacity-60"}`}
                    >
                      <div className="w-12 h-12 rounded-full bg-white flex items-center justify-center shadow-sm">
                        <Hand className={`w-6 h-6 ${role === "sitter" ? "text-emerald-500" : "text-slate-500"}`} />
                      </div>
                      <span className="text-xs font-bold text-slate-600 uppercase tracking-wider">Sitter</span>
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {isSignUp && appliedBetaCode && (
              <motion.div
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                className="mb-6 p-4 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-start gap-3"
              >
                <CheckCircle className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-bold text-emerald-800">
                    Beta-Code automatisch übernommen
                  </p>
                  <p className="text-sm text-emerald-700 mt-0.5">
                    Eingeladen mit: <span className="font-mono font-bold tracking-wide">{appliedBetaCode}</span>
                  </p>
                </div>
              </motion.div>
            )}

            {isForgot && (
              <p className="text-sm text-slate-600 text-center -mt-2">
                Gib deine E-Mail ein – wir senden dir einen Link zum Zurücksetzen.
              </p>
            )}

            {/* FORM FIELDS */}
            <div className="space-y-4">
              <div className="relative group">
                <div className="absolute left-6 top-1/2 -translate-y-1/2 text-slate-600 group-focus-within:text-sky-400 transition-colors">
                  <Mail className="w-5 h-5" />
                </div>
                <Input
                  type="email"
                  placeholder="Deine E-Mail"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className="pl-16 py-7 rounded-pill bg-slate-50 border-transparent focus:bg-white focus:border-sky-100 focus:ring-4 focus:ring-sky-50 text-slate-700 font-bold text-lg transition-all"
                />
              </div>
              {!isForgot && (
                <div className="relative group">
                  <div className="absolute left-6 top-1/2 -translate-y-1/2 text-slate-600 group-focus-within:text-violet-400 transition-colors">
                    <Lock className="w-5 h-5" />
                  </div>
                  <Input
                    type="password"
                    placeholder="Passwort"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    className="pl-16 py-7 rounded-pill bg-slate-50 border-transparent focus:bg-white focus:border-violet-100 focus:ring-4 focus:ring-violet-50 text-slate-700 font-bold text-lg transition-all"
                  />
                </div>
              )}
              {isSignUp && (
                <div className="relative group">
                  <div className="absolute left-6 top-1/2 -translate-y-1/2 text-slate-600 group-focus-within:text-rose-400 transition-colors">
                    <KeyRound className="w-5 h-5" />
                  </div>
                  <Input
                    type="text"
                    placeholder="Beta-Code (z. B. BETA-XXXXX)"
                    value={betaCode}
                    onChange={(e) => setBetaCode(e.target.value.toUpperCase())}
                    required
                    autoCapitalize="characters"
                    className="pl-16 py-7 rounded-pill bg-amber-50/60 border-transparent focus:bg-white focus:border-rose-100 focus:ring-4 focus:ring-rose-50 text-slate-700 font-bold text-lg tracking-wider transition-all"
                  />
                </div>
              )}
            </div>

            {isSignUp && (
              <p className="text-xs text-slate-500 text-center -mt-2">
                inkludly ist aktuell in einer geschlossenen Beta. Du brauchst einen Einladungscode.
              </p>
            )}

            {isSignUp && (
              <p className="text-sm font-bold text-slate-600 text-center">
                {FREE_PROMISE}
              </p>
            )}

            {!isSignUp && (
              <div className="text-center">
                <button
                  type="button"
                  onClick={() => setIsForgot((v) => !v)}
                  className="text-sm font-semibold text-sky-600 hover:text-sky-700 transition-colors"
                >
                  {isForgot ? "← Zurück zum Login" : "Passwort vergessen?"}
                </button>
              </div>
            )}

            {/* --- DER NEUE BUNTE BUTTON --- */}
            <Button
              disabled={loading}
              className="w-full py-9 rounded-pill bg-gradient-to-r from-amber-400 via-rose-400 to-sky-400 hover:opacity-90 text-white font-bold text-xl transition-all shadow-xl shadow-rose-100 relative overflow-hidden group active:scale-95 border-none"
            >
              {loading ? (
                <Loader2 className="w-8 h-8 animate-spin" />
              ) : (
                <span className="flex items-center gap-3">
                  {isForgot ? "Reset-Link senden" : "Los geht's"} <ArrowRight className="w-6 h-6 group-hover:translate-x-2 transition-transform" />
                </span>
              )}
            </Button>
          </form>

          <div className="mt-12 text-center">
            <div className="flex justify-center gap-4 mb-4">
              <div className="w-1.5 h-1.5 rounded-full bg-amber-300" />
              <div className="w-1.5 h-1.5 rounded-full bg-rose-300" />
              <div className="w-1.5 h-1.5 rounded-full bg-sky-300" />
              <div className="w-1.5 h-1.5 rounded-full bg-emerald-300" />
            </div>
            <p className="text-slate-500 text-xs font-bold uppercase tracking-[0.3em]"><br /></p>
          </div>
        </motion.div>
      </div>

      {/* FOOTER DEKO */}
      <div className="mt-8 flex items-center gap-6 opacity-20 grayscale">
        <Smile className="w-6 h-6" />
        <Sparkles className="w-6 h-6" />
        <Hand className="w-6 h-6" />
      </div>
    </div>
  );
};

export default Auth;
