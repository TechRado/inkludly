import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { Heart, Mail, Lock, ArrowRight, Sparkles, ShieldCheck, Star, Loader2, User } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

const Auth = () => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [isSignUp, setIsSignUp] = useState(false);
  const [role, setRole] = useState<"parent" | "sitter">("parent");

  const { user } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();

  // Redirect wenn bereits eingeloggt
  useEffect(() => {
    if (user) navigate("/dashboard");
  }, [user, navigate]);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      if (isSignUp) {
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: { role: role }, // Speichert die Rolle in den Metadata
          },
        });
        if (error) throw error;
        toast({ title: "Check dein Postfach! 📧", description: "Wir haben dir einen Bestätigungslink geschickt." });
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        navigate("/dashboard");
      }
    } catch (error: any) {
      toast({
        title: "Hoppla!",
        description: error.message || "Da lief etwas schief.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50/50 flex flex-col justify-center items-center p-4 relative overflow-hidden">
      {/* Hintergrund-Deko (Pastell-Blobs) */}
      <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-rose-100/40 rounded-full blur-[120px] -z-10" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-sky-100/40 rounded-full blur-[120px] -z-10" />

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-[440px] bg-white rounded-[2.5rem] shadow-[0_20px_50px_rgba(0,0,0,0.04)] border border-slate-100 p-8 md:p-10 relative"
      >
        {/* LOGO BEREICH */}
        <div className="text-center mb-10">
          <div className="w-16 h-16 bg-rose-500 rounded-3xl flex items-center justify-center mx-auto mb-6 shadow-lg shadow-rose-200 rotate-3">
            <Heart className="w-8 h-8 text-white fill-current" />
          </div>
          <h1 className="text-3xl font-black text-slate-800 tracking-tight">
            {isSignUp ? "Komm ins Team" : "Willkommen zurück"}
          </h1>
          <p className="text-slate-500 font-medium mt-2">
            {isSignUp ? "Werde Teil der inkludly Community." : "Schön, dass du wieder da bist!"}
          </p>
        </div>

        {/* LOGIN / SIGNUP TOGGLE */}
        <div className="flex bg-slate-50 p-1.5 rounded-2xl mb-8">
          <button
            onClick={() => setIsSignUp(false)}
            className={`flex-1 py-3 rounded-xl text-sm font-bold transition-all ${!isSignUp ? "bg-white shadow-sm text-slate-800" : "text-slate-400 hover:text-slate-600"}`}
          >
            Login
          </button>
          <button
            onClick={() => setIsSignUp(true)}
            className={`flex-1 py-3 rounded-xl text-sm font-bold transition-all ${isSignUp ? "bg-white shadow-sm text-slate-800" : "text-slate-400 hover:text-slate-600"}`}
          >
            Registrieren
          </button>
        </div>

        <form onSubmit={handleAuth} className="space-y-5">
          {/* ROLLENAUSWAHL (Nur bei Registrierung) */}
          <AnimatePresence>
            {isSignUp && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                className="space-y-3 mb-6"
              >
                <Label className="text-xs font-black text-slate-400 uppercase tracking-widest ml-1">Ich bin...</Label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setRole("parent")}
                    className={`p-4 rounded-2xl border-2 flex flex-col items-center gap-2 transition-all ${role === "parent" ? "border-rose-500 bg-rose-50/30" : "border-slate-50 bg-slate-50/50 opacity-60"}`}
                  >
                    <Star className={`w-5 h-5 ${role === "parent" ? "text-rose-500" : "text-slate-400"}`} />
                    <span className="text-xs font-bold">Familie</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setRole("sitter")}
                    className={`p-4 rounded-2xl border-2 flex flex-col items-center gap-2 transition-all ${role === "sitter" ? "border-sky-500 bg-sky-50/30" : "border-slate-50 bg-slate-50/50 opacity-60"}`}
                  >
                    <User className={`w-5 h-5 ${role === "sitter" ? "text-sky-500" : "text-slate-400"}`} />
                    <span className="text-xs font-bold">Sitter</span>
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* EMAIL & PASSWORT */}
          <div className="space-y-4">
            <div className="space-y-2">
              <Label className="text-slate-700 font-bold ml-1">E-Mail</Label>
              <div className="relative">
                <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-300" />
                <Input
                  type="email"
                  placeholder="name@beispiel.de"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className="pl-12 py-6 rounded-2xl bg-slate-50/50 border-slate-100 focus:bg-white transition-all shadow-sm"
                />
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex justify-between items-center px-1">
                <Label className="text-slate-700 font-bold">Passwort</Label>
                {!isSignUp && (
                  <button type="button" className="text-xs font-bold text-rose-500 hover:text-rose-600">
                    Vergessen?
                  </button>
                )}
              </div>
              <div className="relative">
                <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-300" />
                <Input
                  type="password"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="pl-12 py-6 rounded-2xl bg-slate-50/50 border-slate-100 focus:bg-white transition-all shadow-sm"
                />
              </div>
            </div>
          </div>

          <Button
            type="submit"
            disabled={loading}
            className="w-full py-7 rounded-[1.5rem] bg-slate-900 hover:bg-slate-800 text-white font-bold text-lg shadow-xl shadow-slate-200 active:scale-[0.98] transition-all mt-4"
          >
            {loading ? (
              <Loader2 className="w-6 h-6 animate-spin" />
            ) : (
              <span className="flex items-center gap-2">
                {isSignUp ? "Account erstellen" : "Einloggen"}
                <ArrowRight className="w-5 h-5" />
              </span>
            )}
          </Button>
        </form>

        <div className="mt-8 pt-8 border-t border-slate-50 text-center">
          <p className="text-sm text-slate-400 font-medium flex items-center justify-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-500" />
            Deine Daten sind bei uns sicher.
          </p>
        </div>
      </motion.div>

      {/* FOOTER INFO */}
      <p className="mt-8 text-slate-400 text-sm font-bold uppercase tracking-widest flex items-center gap-2">
        <Sparkles className="w-4 h-4 text-rose-300" /> Powered by inkludly Inklusion
      </p>
    </div>
  );
};

export default Auth;
