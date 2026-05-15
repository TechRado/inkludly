import { useEffect } from "react";
import { motion } from "framer-motion";
import { Link, useNavigate } from "react-router-dom";
import {
  Heart,
  ArrowRight,
  Sparkles,
  ShieldCheck,
  MessageCircle,
  HandHeart,
  Quote,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import AppShell from "@/components/AppShell";
import Footer from "@/components/Footer";
import { FounderNote } from "@/components/FounderNote";
import { useAuth } from "@/hooks/useAuth";

const fadeUp = {
  hidden: { opacity: 0, y: 20 },
  visible: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: { delay: i * 0.1, duration: 0.6, ease: "easeOut" as const },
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
      {/* Top banner – transparently upfront */}
      <div className="px-5 pt-4 pb-2 flex justify-center">
        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 text-amber-700 dark:text-amber-300 text-[10px] sm:text-xs font-semibold shadow-sm whitespace-nowrap">
          <Sparkles className="w-3.5 h-3.5" />
          <span className="sm:hidden">Im Aufbau · von Alex</span>
          <span className="hidden sm:inline">Plattform im Aufbau · von einem Vater gebaut</span>
        </span>
      </div>

      {/* Hero – warm, emotional */}
      <section className="relative px-5 pt-4 pb-12 overflow-hidden">
        {/* soft warm glow */}
        <div className="absolute inset-0 -z-10">
          <div className="absolute top-0 -left-20 w-72 h-72 rounded-full bg-rose-200/40 blur-3xl" />
          <div className="absolute top-32 -right-16 w-72 h-72 rounded-full bg-amber-200/40 blur-3xl" />
        </div>

        <motion.div initial="hidden" animate="visible" className="space-y-6">
          <motion.h1
            custom={1}
            variants={fadeUp}
            className="font-heading text-4xl font-extrabold text-foreground leading-[1.1] tracking-tight"
          >
            <span className="block text-base text-muted-foreground mb-2 font-semibold tracking-normal">
              Willkommen bei inkludly.
            </span>
            Betreuung,{" "}
            <span className="relative inline-block">
              <span className="relative z-10">die euer Kind</span>
              <span className="absolute bottom-1 left-0 w-full h-3 bg-amber-200/70 -z-10 rounded-sm" />
            </span>{" "}
            wirklich versteht.
          </motion.h1>

          <motion.p
            custom={2}
            variants={fadeUp}
            className="text-foreground/80 text-base leading-relaxed"
          >
            Die Betreuungsplattform für inklusive Kinderbetreuung. Für Familien
            mit Kindern mit Behinderung – damit Eltern wieder durchatmen können.
          </motion.p>

          <motion.div custom={3} variants={fadeUp} className="flex flex-col gap-3 pt-2">
            <Button
              size="lg"
              className="rounded-2xl h-14 bg-gradient-to-r from-rose-500 to-amber-500 hover:from-rose-600 hover:to-amber-600 text-white font-bold shadow-lg shadow-rose-500/20"
              asChild
            >
              <Link to="/registrieren">
                Betreuung finden <ArrowRight className="ml-2 w-4 h-4" />
              </Link>
            </Button>
            <Button
              size="lg"
              variant="outline"
              className="rounded-2xl h-14 border-2 font-semibold"
              asChild
            >
              <Link to="/registrieren">Ich möchte betreuen</Link>
            </Button>
          </motion.div>

          <motion.p
            custom={4}
            variants={fadeUp}
            className="text-xs text-muted-foreground text-center pt-1"
          >
            Kostenlos für die ersten Familien · Keine versteckten Kosten
          </motion.p>
        </motion.div>
      </section>

      {/* Founder story – emotional core */}
      <section className="px-5 py-10">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-80px" }}
          transition={{ duration: 0.6 }}
          className="relative bg-gradient-to-br from-rose-50 via-amber-50 to-white rounded-3xl border border-rose-100 p-6 shadow-sm"
        >
          <Quote className="absolute top-4 right-4 w-10 h-10 text-rose-200" />
          <div className="flex items-center gap-3 mb-4">
            <div className="w-14 h-14 rounded-full bg-gradient-to-br from-rose-300 to-amber-200 flex items-center justify-center shadow-md">
              <Heart className="w-7 h-7 text-rose-600 fill-rose-100" strokeWidth={1.5} />
            </div>
            <div>
              <p className="font-heading font-bold text-foreground">Alex</p>
              <p className="text-xs text-muted-foreground">Gründer & Vater</p>
            </div>
          </div>
          <p className="font-heading text-lg font-bold text-foreground leading-snug mb-3">
            „Ich bin Vater eines Kindes mit Behinderung. Eine Betreuung zu
            finden, der ich vertrauen kann – das war fast unmöglich."
          </p>
          <p className="text-sm text-foreground/75 leading-relaxed">
            Wir wollten einfach mal wieder einen Abend zu zweit. Stattdessen:
            endlose Telefonate, Absagen, Unsicherheit. Deshalb baue ich
            inkludly. Damit keine Familie sich allein fühlt.
          </p>
        </motion.div>
      </section>

      {/* What makes us different */}
      <section className="px-5 py-10 space-y-5">
        <div className="text-center space-y-2">
          <h2 className="font-heading text-2xl font-extrabold text-foreground">
            Was uns wichtig ist
          </h2>
          <p className="text-sm text-muted-foreground">
            Drei Dinge, die wir besser machen.
          </p>
        </div>

        <div className="space-y-3">
          {[
            {
              icon: HandHeart,
              title: "Betreuer, die zuhören",
              desc: "Erfahrung mit Autismus, ADHS, Down-Syndrom, körperlichen Behinderungen und mehr. Kein Kind ist gleich – wir matchen passend.",
              gradient: "from-rose-100 to-rose-50",
              iconColor: "text-rose-600",
            },
            {
              icon: ShieldCheck,
              title: "Vertrauen von Anfang an",
              desc: "Qualifikationen werden geprüft. Erweiterte Führungszeugnisse möglich. Ihr entscheidet, wem ihr euer Kind anvertraut.",
              gradient: "from-amber-100 to-amber-50",
              iconColor: "text-amber-700",
            },
            {
              icon: MessageCircle,
              title: "Erst kennenlernen",
              desc: "Schreibt euch in Ruhe in der App. Ohne Druck. Ohne Verpflichtung.",
              gradient: "from-emerald-100 to-emerald-50",
              iconColor: "text-emerald-700",
            },
          ].map((f, i) => (
            <motion.div
              key={f.title}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-60px" }}
              transition={{ duration: 0.5, delay: i * 0.1 }}
              className={`bg-gradient-to-br ${f.gradient} rounded-2xl border border-white p-5 shadow-sm`}
            >
              <div className="w-12 h-12 rounded-2xl bg-white/80 backdrop-blur flex items-center justify-center mb-3 shadow-sm">
                <f.icon className={`w-6 h-6 ${f.iconColor}`} strokeWidth={2} />
              </div>
              <h3 className="font-heading font-bold text-foreground text-base mb-1">
                {f.title}
              </h3>
              <p className="text-sm text-foreground/70 leading-relaxed">{f.desc}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Honest, founding-member message instead of fake stats */}
      <section className="px-5 py-10">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="bg-foreground text-background rounded-3xl p-7 text-center"
        >
          <Sparkles className="w-8 h-8 mx-auto mb-3 text-amber-400 dark:text-amber-600" />
          <h3 className="font-heading text-xl font-extrabold mb-3">
            Wir starten gerade
          </h3>
          <p className="text-sm text-background/80 leading-relaxed mb-4">
            inkludly ist frisch live. Jede Familie und jede Betreuungsperson,
            die jetzt mitmacht, gestaltet diese Plattform mit.
          </p>
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-amber-400/20 dark:bg-amber-600/20 border border-amber-400/40 dark:border-amber-600/40">
            <Heart className="w-4 h-4 text-amber-400 dark:text-amber-600 fill-amber-400/40 dark:fill-amber-600/40" />
            <span className="text-xs font-bold text-amber-200 dark:text-amber-800 tracking-wide">
              Pionier-Familien kostenlos
            </span>
          </div>
        </motion.div>
      </section>

      {/* CTA */}
      <section className="px-5 py-10 text-center space-y-4">
        <h2 className="font-heading text-2xl font-extrabold text-foreground leading-tight">
          Bereit für einen ruhigen Abend?
        </h2>
        <p className="text-muted-foreground text-sm">
          Erstellt euer Profil in wenigen Minuten.
        </p>
        <Button
          size="lg"
          className="rounded-2xl w-full h-14 bg-gradient-to-r from-rose-500 to-amber-500 hover:from-rose-600 hover:to-amber-600 text-white font-bold shadow-lg shadow-rose-500/20"
          asChild
        >
          <Link to="/registrieren">
            Jetzt starten <ArrowRight className="ml-2 w-4 h-4" />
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
