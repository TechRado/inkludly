import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { Mail, Lock, ArrowRight, Sparkles, Loader2, Sun, Heart, Smile, Baby, Hand } from "lucide-react";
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
          options: { data: { role } },
        });
        if (error) throw error;
        toast({ title: "Fast geschafft!", description: "Bestätige kurz deine E-Mail." });
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        navigate("/dashboard");
      }
    } catch (error: any) {
      toast({ title: "Oje!", description: error.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FFFDF5] flex flex-col justify-center items-center p-6 relative overflow-hidden font-sans">
      {/* ORGANISCHE BACKGROUND-ELEMENTE (Headspace Style) */}
      <div className="absolute top-[-10%] left-[-5%] w-72 h-72 bg-[#FFD966] rounded-full blur-[80px] opacity-40 animate-pulse" />
      <div className="absolute bottom-[-10%] right-[-5%] w-80 h-80 bg-[#98D8AA] rounded-full blur-[90px] opacity-40" />
      <div className="absolute top-[20%] right-[-10%] w-64 h-64 bg-[#A7C7E7] rounded-full blur-[70px] opacity-30" />

      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="w-full max-w-[460px] bg-white rounded-[3rem] shadow-[0_30px_60px_rgba(139,115,85,0.08)] border-4 border-[#F5F2EA] p-8 md:p-12 relative z-10"
      >
        {/* ICON & TITLE */}
        <div className="text-center mb-8">
          <div className="w-20 h-20 bg-[#FFD966] rounded-full flex items-center justify-center mx-auto mb-6 shadow-inner overflow-hidden relative">
            <motion.div animate={{ rotate: [0, 10, -10, 0] }} transition={{ repeat: Infinity, duration: 4 }}>
              <Sun className="w-10 h-10 text-[#B8860B] fill-[#B8860B]/20" />
            </motion.div>
          </div>
          <h1 className="text-3xl font-black text-[#4A4A4A] tracking-tight">
            {isSignUp ? "Lass uns starten!" : "Schön dich zu sehen"}
          </h1>
          <p className="text-[#8C8C8C] font-semibold mt-2">Dein sicherer Ort für Inklusion.</p>
        </div>

        {/* SWITCHER */}
        <div className="flex bg-[#F7F5EF] p-2 rounded-[2rem] mb-8">
          <button
            onClick={() => setIsSignUp(false)}
            className={`flex-1 py-3 rounded-[1.5rem] text-sm font-black transition-all ${!isSignUp ? "bg-white text-[#4A4A4A] shadow-sm" : "text-[#A0A0A0]"}`}
          >
            Login
          </button>
          <button
            onClick={() => setIsSignUp(true)}
            className={`flex-1 py-3 rounded-[1.5rem] text-sm font-black transition-all ${isSignUp ? "bg-white text-[#4A4A4A] shadow-sm" : "text-[#A0A0A0]"}`}
          >
            Neu hier?
          </button>
        </div>

        <form onSubmit={handleAuth} className="space-y-6">
          {/* ROLE PICKER (Bunt & Illustrativ) */}
          <AnimatePresence>
            {isSignUp && (
              <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="space-y-3">
                <p className="text-[10px] font-black text-[#A0A0A0] uppercase tracking-[0.2em] text-center mb-2">
                  Wer bist du?
                </p>
                <div className="grid grid-cols-2 gap-4">
                  <button
                    type="button"
                    onClick={() => setRole("parent")}
                    className={`p-5 rounded-[2rem] border-4 flex flex-col items-center gap-2 transition-all ${role === "parent" ? "border-[#FFD966] bg-[#FFF9E6]" : "border-transparent bg-[#F7F5EF]"}`}
                  >
                    <Baby className={`w-6 h-6 ${role === "parent" ? "text-[#B8860B]" : "text-[#A0A0A0]"}`} />
                    <span className="text-xs font-black text-[#4A4A4A]">Familie</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setRole("sitter")}
                    className={`p-5 rounded-[2rem] border-4 flex flex-col items-center gap-2 transition-all ${role === "sitter" ? "border-[#98D8AA] bg-[#EEF9F1]" : "border-transparent bg-[#F7F5EF]"}`}
                  >
                    <Hand className={`w-6 h-6 ${role === "sitter" ? "text-[#4F795B]" : "text-[#A0A0A0]"}`} />
                    <span className="text-xs font-black text-[#4A4A4A]">Sitter</span>
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* INPUTS */}
          <div className="space-y-4">
            <div className="relative group">
              <Mail className="absolute left-5 top-1/2 -translate-y-1/2 w-5 h-5 text-[#A0A0A0] group-focus-within:text-[#98D8AA] transition-colors" />
              <Input
                type="email"
                placeholder="Deine E-Mail"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="pl-14 py-7 rounded-[1.8rem] bg-[#F7F5EF] border-none focus:ring-4 focus:ring-[#98D8AA]/20 text-[#4A4A4A] font-semibold"
              />
            </div>
            <div className="relative group">
              <Lock className="absolute left-5 top-1/2 -translate-y-1/2 w-5 h-5 text-[#A0A0A0] group-focus-within:text-[#98D8AA] transition-colors" />
              <Input
                type="password"
                placeholder="Dein Passwort"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="pl-14 py-7 rounded-[1.8rem] bg-[#F7F5EF] border-none focus:ring-4 focus:ring-[#98D8AA]/20 text-[#4A4A4A] font-semibold"
              />
            </div>
          </div>

          <Button
            disabled={loading}
            className="w-full py-8 rounded-[2rem] bg-[#4A4A4A] hover:bg-[#333333] text-white font-black text-lg transition-all shadow-xl hover:shadow-[#4A4A4A]/20"
          >
            {loading ? (
              <Loader2 className="w-6 h-6 animate-spin" />
            ) : (
              <span className="flex items-center gap-3">
                Los geht's <ArrowRight className="w-5 h-5" />
              </span>
            )}
          </Button>
        </form>

        <p className="mt-10 text-[#A0A0A0] text-[11px] font-bold text-center flex items-center justify-center gap-2">
          <Heart className="w-3 h-3 text-[#FF9E9E] fill-[#FF9E9E]" /> Inklusion beginnt hier.
        </p>
      </motion.div>

      {/* FOOTER DEKO */}
      <div className="mt-8 flex items-center gap-6 opacity-30">
        <Smile className="w-6 h-6 text-[#4A4A4A]" />
        <Sparkles className="w-6 h-6 text-[#4A4A4A]" />
        <Hand className="w-6 h-6 text-[#4A4A4A]" />
      </div>
    </div>
  );
};

export default Auth;
