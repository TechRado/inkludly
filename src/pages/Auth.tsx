import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { Mail, Lock, ArrowRight, Sparkles, Loader2, Sun, Heart, Smile, Baby, Hand, CloudSun } from "lucide-react";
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
    <div className="min-h-screen bg-[#FFFDF5] flex flex-col justify-center items-center p-6 relative overflow-hidden font-sans">
      {/* DIE REGENBOGEN-WELT (Hintergrund Animationen) */}
      <motion.div
        animate={{ scale: [1, 1.1, 1], rotate: [0, 5, 0] }}
        transition={{ duration: 10, repeat: Infinity }}
        className="absolute top-[-5%] left-[-5%] w-96 h-96 bg-[#FFD966] rounded-full blur-[100px] opacity-30"
      />
      <motion.div
        animate={{ scale: [1, 1.2, 1] }}
        transition={{ duration: 8, repeat: Infinity, delay: 1 }}
        className="absolute bottom-[-10%] right-[-5%] w-[30rem] h-[30rem] bg-[#98D8AA] rounded-full blur-[110px] opacity-30"
      />
      <div className="absolute top-[20%] right-[-10%] w-80 h-80 bg-[#C3B1E1] rounded-full blur-[90px] opacity-20" />
      <div className="absolute bottom-[20%] left-[-10%] w-72 h-72 bg-[#FF9E9E] rounded-full blur-[80px] opacity-25" />

      <motion.div
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-[480px] bg-white rounded-[3.5rem] shadow-[0_40px_80px_rgba(139,115,85,0.1)] border-[6px] border-[#F5F2EA] p-8 md:p-12 relative z-10"
      >
        {/* LOGO BEREICH: DIE LACHENDE SONNE */}
        <div className="text-center mb-8">
          <div className="relative inline-block">
            <motion.div
              animate={{ rotate: 360 }}
              transition={{ duration: 20, repeat: Infinity, ease: "linear" }}
              className="absolute inset-0 bg-gradient-to-tr from-[#FFD966] via-[#FF9E9E] to-[#A7C7E7] rounded-full blur-md opacity-50"
            />
            <div className="w-24 h-24 bg-[#FFD966] rounded-full flex items-center justify-center relative z-10 shadow-inner">
              <Sun className="w-12 h-12 text-[#B8860B] fill-[#B8860B]/10 animate-bounce" />
            </div>
          </div>

          <h1 className="text-4xl font-black text-[#4A4A4A] tracking-tight mt-6">
            inkludly <span className="text-[#FF9E9E]">!</span>
          </h1>
          <p className="text-[#8C8C8C] font-bold text-lg mt-1 flex items-center justify-center gap-2">
            Bunt. Offen. Wir. <Sparkles className="w-4 h-4 text-[#FFD966] fill-current" />
          </p>
        </div>

        {/* SWITCHER (Soft & Round) */}
        <div className="flex bg-[#F7F5EF] p-2 rounded-[2.5rem] mb-10 border-2 border-[#F0EDE4]">
          <button
            onClick={() => setIsSignUp(false)}
            className={`flex-1 py-4 rounded-[2rem] text-sm font-black transition-all ${!isSignUp ? "bg-white text-[#4A4A4A] shadow-md" : "text-[#A0A0A0]"}`}
          >
            Login
          </button>
          <button
            onClick={() => setIsSignUp(true)}
            className={`flex-1 py-4 rounded-[2rem] text-sm font-black transition-all ${isSignUp ? "bg-white text-[#4A4A4A] shadow-md" : "text-[#A0A0A0]"}`}
          >
            Neu hier?
          </button>
        </div>

        <form onSubmit={handleAuth} className="space-y-6">
          {/* ROLE SELECTOR (Bunte Kacheln) */}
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
                    className={`p-6 rounded-[2.5rem] border-[4px] flex flex-col items-center gap-3 transition-all transform active:scale-95 ${role === "parent" ? "border-[#FFD966] bg-[#FFF9E6] shadow-lg shadow-[#FFD966]/20" : "border-transparent bg-[#F7F5EF]"}`}
                  >
                    <div
                      className={`w-12 h-12 rounded-full flex items-center justify-center ${role === "parent" ? "bg-white" : "bg-slate-200/50"}`}
                    >
                      <Baby className={`w-6 h-6 ${role === "parent" ? "text-[#B8860B]" : "text-[#A0A0A0]"}`} />
                    </div>
                    <span className="text-xs font-black text-[#4A4A4A] uppercase tracking-wider">Familie</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setRole("sitter")}
                    className={`p-6 rounded-[2.5rem] border-[4px] flex flex-col items-center gap-3 transition-all transform active:scale-95 ${role === "sitter" ? "border-[#98D8AA] bg-[#EEF9F1] shadow-lg shadow-[#98D8AA]/20" : "border-transparent bg-[#F7F5EF]"}`}
                  >
                    <div
                      className={`w-12 h-12 rounded-full flex items-center justify-center ${role === "sitter" ? "bg-white" : "bg-slate-200/50"}`}
                    >
                      <Hand className={`w-6 h-6 ${role === "sitter" ? "text-[#4F795B]" : "text-[#A0A0A0]"}`} />
                    </div>
                    <span className="text-xs font-black text-[#4A4A4A] uppercase tracking-wider">Sitter</span>
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* FORM FIELDS */}
          <div className="space-y-4">
            <div className="relative group">
              <div className="absolute left-6 top-1/2 -translate-y-1/2 p-1 bg-white rounded-lg shadow-sm">
                <Mail className="w-4 h-4 text-[#A7C7E7]" />
              </div>
              <Input
                type="email"
                placeholder="Deine E-Mail Adresse"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="pl-16 py-8 rounded-[2rem] bg-[#F7F5EF] border-none focus:ring-4 focus:ring-[#A7C7E7]/30 text-[#4A4A4A] font-bold text-lg placeholder:text-[#C0BDB4]"
              />
            </div>
            <div className="relative group">
              <div className="absolute left-6 top-1/2 -translate-y-1/2 p-1 bg-white rounded-lg shadow-sm">
                <Lock className="w-4 h-4 text-[#C3B1E1]" />
              </div>
              <Input
                type="password"
                placeholder="Dein Passwort"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="pl-16 py-8 rounded-[2rem] bg-[#F7F5EF] border-none focus:ring-4 focus:ring-[#C3B1E1]/30 text-[#4A4A4A] font-bold text-lg placeholder:text-[#C0BDB4]"
              />
            </div>
          </div>

          {/* SUBMIT BUTTON (Regenbogen-Glow) */}
          <Button
            disabled={loading}
            className="w-full py-9 rounded-[2.5rem] bg-[#4A4A4A] hover:bg-[#333333] text-white font-black text-xl transition-all shadow-2xl relative overflow-hidden group active:scale-95"
          >
            <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/10 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-1000" />
            {loading ? (
              <Loader2 className="w-8 h-8 animate-spin" />
            ) : (
              <span className="flex items-center gap-3">
                Ab geht's <ArrowRight className="w-6 h-6 group-hover:translate-x-2 transition-transform" />
              </span>
            )}
          </Button>
        </form>

        <div className="mt-12 text-center">
          <div className="flex justify-center gap-4 mb-4">
            <div className="w-2 h-2 rounded-full bg-[#FFD966]" />
            <div className="w-2 h-2 rounded-full bg-[#FF9E9E]" />
            <div className="w-2 h-2 rounded-full bg-[#A7C7E7]" />
            <div className="w-2 h-2 rounded-full bg-[#98D8AA]" />
          </div>
          <p className="text-[#A0A0A0] text-xs font-black uppercase tracking-[0.3em]">Gemeinsam mehr erreichen</p>
        </div>
      </motion.div>

      {/* DEKO ICONS IM HINTERGRUND */}
      <div className="absolute bottom-10 left-10 opacity-20 hidden lg:block">
        <CloudSun className="w-20 h-20 text-[#4A4A4A]" />
      </div>
      <div className="absolute top-10 right-10 opacity-20 hidden lg:block">
        <Smile className="w-16 h-16 text-[#4A4A4A]" />
      </div>
    </div>
  );
};

export default Auth;
