import { useEffect } from "react";
import { motion } from "framer-motion";
import { Link, useNavigate } from "react-router-dom";
import {
  Heart,
  Search,
  Users,
  Star,
  ArrowRight,
  Sparkles,
  Video,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import AppShell from "@/components/AppShell";
import Footer from "@/components/Footer";
import { useAuth } from "@/hooks/useAuth";
import heroImage from "@/assets/hero-illustration.jpg";

const fadeUp = {
  hidden: { opacity: 0, y: 24 },
  visible: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: { delay: i * 0.12, duration: 0.6, ease: "easeOut" as const },
  }),
};

const Index = () => {
  const { user, loading } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!loading && user) {
      navigate("/dashboard", { replace: true });
    }
  }, [user, loading]);

  return (
    <AppShell>
      {/* Hero */}
      <section className="px-4 pt-6 pb-8">
        <motion.div initial="hidden" animate="visible" className="space-y-5">
          <motion.div custom={0} variants={fadeUp}>
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-rose-100/80 text-rose-600 text-sm font-semibold">
              <Heart className="w-4 h-4 fill-rose-200" />
              Von einem Vater für Eltern
            </span>
          </motion.div>

          <motion.h1
            custom={1}
            variants={fadeUp}
            className="font-heading text-3xl font-extrabold text-foreground leading-tight tracking-tight"
          >
            <span className="block text-lg text-muted-foreground mb-1 font-semibold tracking-normal">
              Willkommen bei inkludly.
            </span>
            Damit ihr wieder{" "}
            <span className="relative inline-block">
              <span className="relative z-10">Zeit füreinander</span>
              <span className="absolute bottom-0.5 left-0 w-full h-2.5 bg-rose-200/60 -z-10 rounded-sm" />
            </span>{" "}
            habt.
          </motion.h1>

          <motion.p custom={2} variants={fadeUp} className="text-muted-foreground leading-relaxed">
            Sitter, denen ihr vertrauen könnt. Keine Extra-Bürokratie. Abrechnung mit der Pflegekasse? Erledigt die App für euch.
          </motion.p>

          <motion.div custom={3} variants={fadeUp} className="flex flex-col gap-3">
            <Button size="lg" className="rounded-2xl bg-primary hover:bg-primary/90 text-primary-foreground font-bold" asChild>
              <Link to="/registrieren">
                Sitter finden <ArrowRight className="ml-2 w-4 h-4 opacity-80" />
              </Link>
            </Button>
            <Button size="lg" variant="outline" className="rounded-2xl" asChild>
              <Link to="/registrieren">Ich bin Sitter</Link>
            </Button>
          </motion.div>
        </motion.div>

        {/* Hero Image */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.7, delay: 0.3 }}
          className="mt-6"
        >
          <div className="rounded-2xl overflow-hidden border border-border">
            <img src={heroImage} alt="Sitter betreut Kind in sicherer Umgebung" className="w-full h-auto" loading="lazy" />
          </div>
        </motion.div>
      </section>

      {/* Stats */}
      <section className="px-4 py-8">
        <div className="flex overflow-x-auto gap-4 pb-2 -mx-4 px-4 scrollbar-hide">
          {[
            { icon: Users, value: "250+", label: "Sitter" },
            { icon: Heart, value: "1.200+", label: "Familien" },
            { icon: Star, value: "4.9", label: "Bewertung" },
            { icon: Sparkles, value: "15+", label: "Förderbereiche" },
          ].map((stat) => (
            <div key={stat.label} className="flex-shrink-0 bg-card rounded-2xl border border-border p-4 text-center min-w-[120px]">
              <stat.icon className="w-6 h-6 text-primary mx-auto mb-2" />
              <p className="font-heading text-2xl font-extrabold text-foreground">{stat.value}</p>
              <p className="text-xs text-muted-foreground font-medium">{stat.label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Features */}
      <section className="px-4 py-8 space-y-4">
        <h2 className="font-heading text-xl font-extrabold text-foreground">Was wir anders machen</h2>
        {[
          { icon: Search, title: "Sitter, die dein Kind verstehen", desc: "Filter nach Autismus, ADHS, Down-Syndrom und mehr." },
          { icon: Heart, title: "Vertrauen von Anfang an", desc: "Alle Sitter können Qualifikationen prüfen lassen." },
          { icon: Video, title: "Erstmal kennenlernen", desc: "Video-Gespräch direkt in der App." },
        ].map((f) => (
          <div key={f.title} className="bg-card rounded-2xl border border-border p-4 flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center flex-shrink-0">
              <f.icon className="w-5 h-5 text-primary" />
            </div>
            <div>
              <h3 className="font-heading font-bold text-foreground text-sm">{f.title}</h3>
              <p className="text-xs text-muted-foreground mt-0.5">{f.desc}</p>
            </div>
          </div>
        ))}
      </section>

      {/* Founder Story */}
      <section className="px-4 py-8">
        <div className="bg-card rounded-2xl border border-border p-6">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-12 h-12 rounded-full bg-gradient-to-br from-rose-200 to-amber-200 flex items-center justify-center">
              <Heart className="w-6 h-6 text-rose-500 fill-rose-100" strokeWidth={1.5} />
            </div>
            <div>
              <h3 className="font-heading font-bold text-foreground">Warum ich inkludly baue</h3>
              <p className="text-xs text-muted-foreground">Alex – Gründer & Vater</p>
            </div>
          </div>
          <div className="space-y-3 text-sm text-muted-foreground leading-relaxed">
            <p className="font-bold text-foreground">
              „Ich bin Alex, Vater eines 4-jährigen-verbalen autistischen Sohnes. Ich wollte nie eine App bauen – ich wollte einen sorgenfreien Abend mit meiner Frau."
            </p>
            <p>
              Einen Babysitter für unseren Sohn zu finden, war unmöglich. Meine Mission: Echte Entlastung. Alles in einer App. Abrechnung mit der Pflegekasse inklusive.
            </p>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="px-4 py-8 text-center">
        <h2 className="font-heading text-xl font-extrabold text-foreground mb-3">
          Bereit für euren freien Abend?
        </h2>
        <p className="text-muted-foreground text-sm mb-6">
          Findet einen Sitter, dem ihr vertrauen könnt.
        </p>
        <Button size="lg" className="rounded-2xl w-full" asChild>
          <Link to="/registrieren">
            Jetzt Sitter finden <ArrowRight className="ml-2 w-4 h-4" />
          </Link>
        </Button>
      </section>

      {/* Legal links */}
      <section className="px-4 py-6 text-center space-y-2 border-t border-border">
        <div className="flex justify-center gap-4 text-xs text-muted-foreground">
          <Link to="/impressum" className="hover:text-foreground">Impressum</Link>
          <Link to="/datenschutz" className="hover:text-foreground">Datenschutz</Link>
          <Link to="/agb" className="hover:text-foreground">AGB</Link>
        </div>
        <p className="text-[10px] text-muted-foreground/60">
          © {new Date().getFullYear()} inkludly. Alle Rechte vorbehalten.
        </p>
      </section>
      <Footer />
    </AppShell>
  );
};

export default Index;
