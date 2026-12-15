import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Heart, Users, Calendar, Star, ArrowRight, Sparkles } from "lucide-react";
import { Mascot } from "@/components/Mascot";

interface OnboardingStep {
  icon: typeof Heart;
  iconBg: string;
  title: string;
  subtitle: string;
  body: string;
  accent: string;
  /** Show the Mascot instead of `icon` — used for the final, celebratory step. */
  showMascot?: boolean;
}

const steps: OnboardingStep[] = [
  {
    icon: Heart,
    iconBg: "from-rose-200 to-pink-200",
    title: "Hallo, ich bin Jan.",
    subtitle: "Vater eines wunderbaren Jungen.",
    body: "Mein Sohn ist non-verbaler Autist. Er lacht mit den Augen, liebt Züge über alles – und braucht Menschen, die ihn wirklich verstehen. Diese Plattform habe ich gebaut, weil ich weiß, wie es sich anfühlt, keinen passenden Babysitter zu finden.",
    accent: "hsl(var(--rainbow-red))",
  },
  {
    icon: Users,
    iconBg: "from-orange-200 to-amber-200",
    title: "Ihr seid nicht allein.",
    subtitle: "",
    body: "Jede Familie mit einem besonderen Kind kennt dieses Gefühl: Man möchte abends mal raus, aber wem vertraut man sein Kind an? Hier findest du Fachkräfte, die Erfahrung mit Autismus, Epilepsie, Trisomie 21 und vielen weiteren Besonderheiten haben.",
    accent: "hsl(var(--rainbow-orange))",
  },
  {
    icon: Calendar,
    iconBg: "from-green-200 to-emerald-200",
    title: "Zeit als Paar gewinnen.",
    subtitle: "Denn auch ihr verdient eine Auszeit.",
    body: "Ob Date-Night, Arzttermin oder einfach mal durchatmen – ihr habt es verdient. Und euer Kind verdient jemanden, der nicht nur aufpasst, sondern versteht. Genau das vermitteln wir.",
    accent: "hsl(var(--rainbow-green))",
  },
  {
    icon: Star,
    iconBg: "from-blue-200 to-indigo-200",
<<<<<<< HEAD
    title: "Verhinderungspflege",
    subtitle: "",
    body: "Über die Verhinderungspflege kann die Pflegekasse Kosten erstatten.",
=======
    title: "Alles abgesichert.",
    subtitle: "Bis zu 1.612 € pro Jahr von der Pflegekasse.",
    body: "Über die Verhinderungspflege (§ 39 SGB XI) kann die Pflegekasse Kosten übernehmen. inkludly vermittelt nur die Betreuung — Antrag und Vergütung bleiben zwischen euch und der Betreuungsperson.",
>>>>>>> a32e129 (Entferne Kassen-Abrechnung, V0060 und Verhinderungspflege-Antrag)
    accent: "hsl(var(--rainbow-blue))",
  },
  {
    icon: Star,
    iconBg: "from-amber-200 to-yellow-200",
    title: "Du bist Pionier!",
    subtitle: "Alles kostenlos — für immer als Danke.",
    body: "Wir starten gerade erst. Als Pionier-Nutzer ist inkludly für dich komplett kostenlos. Hilf uns mit deinem Feedback, die beste Plattform für besondere Familien zu bauen.",
    accent: "hsl(var(--rainbow-orange))",
    showMascot: true,
  },
];

const Onboarding = () => {
  const [current, setCurrent] = useState(0);
  const navigate = useNavigate();
  const step = steps[current];
  const isLast = current === steps.length - 1;

  const handleNext = () => {
    if (isLast) {
      localStorage.setItem("onboarding_complete", "true");
      navigate("/dashboard");
    } else {
      setCurrent((p) => p + 1);
    }
  };

  const handleSkip = () => {
    localStorage.setItem("onboarding_complete", "true");
    navigate("/dashboard");
  };

  return (
    <div className="min-h-screen bg-[#FBF9F3] flex flex-col items-center justify-center px-4 relative overflow-hidden">
      {/* Subtle rainbow gradient background orbs */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <div className="absolute -top-40 -left-40 w-80 h-80 rounded-full bg-gradient-to-br from-rose-100/40 to-pink-100/30 blur-3xl" />
        <div className="absolute -bottom-40 -right-40 w-96 h-96 rounded-full bg-gradient-to-br from-blue-100/40 to-indigo-100/30 blur-3xl" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-64 h-64 rounded-full bg-gradient-to-br from-green-100/30 to-emerald-100/20 blur-3xl" />
      </div>

      <div className="w-full max-w-md relative z-10">
        {/* Progress dots */}
        <div className="flex justify-center gap-2 mb-8">
          {steps.map((_, i) => (
            <button
              key={i}
              onClick={() => setCurrent(i)}
              className={`h-2 rounded-full transition-all duration-300 ${
                i === current ? "w-8 bg-primary" : i < current ? "w-2 bg-primary/40" : "w-2 bg-border"
              }`}
            />
          ))}
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={current}
            initial={{ opacity: 0, x: 60 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -60 }}
            transition={{ duration: 0.35, ease: "easeInOut" }}
            className="bg-card rounded-3xl p-8 border border-border shadow-lg"
          >
            {/* Icon */}
            <div className="flex justify-center mb-6">
              {step.showMascot ? (
                <Mascot pose="encouraging" size={80} />
              ) : (
                <div className={`w-20 h-20 rounded-full bg-gradient-to-br ${step.iconBg} flex items-center justify-center shadow-sm`}>
                  <step.icon className="w-10 h-10 text-foreground/70" />
                </div>
              )}
            </div>

            {/* Text */}
            <h1 className={`font-heading text-2xl font-bold text-foreground text-center ${step.subtitle ? "mb-1" : "mb-4"}`}>
              {step.title}
            </h1>
            {step.subtitle ? (
              <p className="text-sm font-medium text-center mb-4" style={{ color: step.accent }}>
                {step.subtitle}
              </p>
            ) : null}
            <p className="text-sm text-muted-foreground leading-relaxed text-center">
              {step.body}
            </p>
          </motion.div>
        </AnimatePresence>

        {/* Buttons */}
        <div className="mt-8 flex flex-col gap-3">
          <Button
            onClick={handleNext}
            size="lg"
            className="w-full rounded-2xl text-base gap-2"
          >
            {isLast ? (
              <>
                Los geht's! <Sparkles className="w-4 h-4" />
              </>
            ) : (
              <>
                Weiter <ArrowRight className="w-4 h-4" />
              </>
            )}
          </Button>
          {!isLast && (
            <button
              onClick={handleSkip}
              className="text-sm text-muted-foreground hover:text-foreground transition-colors text-center"
            >
              Überspringen
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default Onboarding;
