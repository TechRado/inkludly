import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import {
  Heart,
  Search,
  Users,
  Star,
  ArrowRight,
  Sparkles,
  ShieldCheck,
  FileText,
  Video,
  MessageSquare,
  CalendarCheck,
  Receipt,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import FeatureCard from "@/components/FeatureCard";
import TrustScore from "@/components/TrustScore";
import SpecializationBadge from "@/components/SpecializationBadge";
import InclusionDeco from "@/components/InclusionDeco";
import heroImage from "@/assets/hero-illustration.jpg";

const fadeUp = {
  hidden: { opacity: 0, y: 24 },
  visible: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: { delay: i * 0.12, duration: 0.6, ease: "easeOut" as const },
  }),
};

const PASTEL_GRADIENTS = [
  { bg: "from-rose-200 to-pink-300", text: "text-rose-500" },
  { bg: "from-amber-100 to-orange-200", text: "text-amber-600" },
  { bg: "from-emerald-100 to-green-200", text: "text-emerald-600" },
  { bg: "from-sky-100 to-blue-200", text: "text-sky-600" },
  { bg: "from-violet-100 to-purple-200", text: "text-violet-600" },
  { bg: "from-fuchsia-100 to-pink-200", text: "text-fuchsia-600" },
];

const Index = () => {
  return (
    <div className="min-h-screen bg-slate-50/30">
      <Navbar />

      {/* Hero */}
      <section className="pt-24 pb-16 md:pt-32 md:pb-24 relative overflow-hidden">
        <div className="absolute top-8 left-1/2 -translate-x-1/2 opacity-[0.12] pointer-events-none">
          <InclusionDeco type="rainbow-arc" size={320} />
        </div>
        <div className="container mx-auto px-4 relative">
          <div className="grid md:grid-cols-2 gap-12 items-center">
            <motion.div initial="hidden" animate="visible" className="space-y-6">
              <motion.div custom={0} variants={fadeUp}>
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-rose-100/80 text-rose-600 text-sm font-semibold shadow-sm">
                  <Heart className="w-4 h-4 fill-rose-200" />
                  Von einem Vater für Eltern
                </span>
              </motion.div>
              <motion.h1
                custom={1}
                variants={fadeUp}
                className="font-heading text-4xl md:text-5xl lg:text-6xl font-extrabold text-slate-800 leading-tight tracking-tight"
              >
                <span className="block text-2xl md:text-3xl text-slate-400 mb-2 font-semibold tracking-normal">
                  Willkommen bei inkludly.
                </span>
                Damit ihr wieder{" "}
                <span className="relative inline-block">
                  <span className="relative z-10 text-slate-900">Zeit füreinander</span>
                  <span className="absolute bottom-1 left-0 w-full h-3 bg-rose-200/60 -z-10 rounded-sm"></span>
                </span>{" "}
                habt.
              </motion.h1>
              <motion.p custom={2} variants={fadeUp} className="text-lg text-slate-500 max-w-lg leading-relaxed">
                Sitter, denen ihr vertrauen könnt. Keine Extra-Bürokratie. Abrechnung mit der Pflegekasse? Erledigt die
                App für euch.
              </motion.p>
              <motion.div custom={3} variants={fadeUp} className="flex flex-col sm:flex-row gap-3">
                <Button
                  size="lg"
                  className="rounded-2xl bg-slate-900 hover:bg-slate-800 text-white shadow-md border-0"
                  asChild
                >
                  <Link to="/registrieren">
                    Sitter finden
                    <ArrowRight className="ml-2 w-4 h-4 opacity-80" />
                  </Link>
                </Button>
                <Button
                  size="lg"
                  variant="outline"
                  className="rounded-2xl border-slate-200 text-slate-700 hover:bg-slate-100"
                  asChild
                >
                  <Link to="/sitter">Ich bin Sitter</Link>
                </Button>
              </motion.div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.7, delay: 0.3 }}
              className="relative"
            >
              <div className="rounded-[2rem] overflow-hidden shadow-[0_20px_50px_rgb(0,0,0,0.08)] border border-slate-100">
                <img src={heroImage} alt="Sitter betreut Kind in sicherer Umgebung" className="w-full h-auto" />
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Social Proof */}
      <section className="py-12 bg-white">
        <div className="bg-gradient-to-r from-rose-100 via-amber-100 to-sky-100 h-[1px] w-full" />
        <div className="container mx-auto px-4 py-10">
          <div className="flex flex-wrap items-center justify-center gap-8 md:gap-16">
            {[
              { icon: Users, value: "250+", label: "Sitter mit Herz", gradient: PASTEL_GRADIENTS[0] },
              { icon: Heart, value: "1.200+", label: "Familien vertrauen uns", gradient: PASTEL_GRADIENTS[1] },
              { icon: Star, value: "4.9", label: "Bewertung", gradient: PASTEL_GRADIENTS[2], stars: true },
              { icon: Sparkles, value: "15+", label: "Förderbereiche", gradient: PASTEL_GRADIENTS[4] },
            ].map((stat) => (
              <div key={stat.label} className="text-center flex flex-col items-center">
                <div
                  className={`w-14 h-14 rounded-[1.2rem] bg-gradient-to-br ${stat.gradient.bg} flex items-center justify-center mb-3 shadow-sm`}
                >
                  <stat.icon className={`w-6 h-6 ${stat.gradient.text}`} />
                </div>
                <p className="font-heading text-3xl font-extrabold text-slate-800">{stat.value}</p>
                {stat.stars && (
                  <div className="flex items-center justify-center gap-1 my-1">
                    {[...Array(5)].map((_, i) => (
                      <Star key={i} className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                    ))}
                  </div>
                )}
                <p className="text-sm text-slate-500 font-medium">{stat.label}</p>
              </div>
            ))}
          </div>
        </div>
        <div className="bg-gradient-to-r from-rose-100 via-amber-100 to-sky-100 h-[1px] w-full" />
      </section>

      {/* Features */}
      <section className="py-20">
        <div className="container mx-auto px-4">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center mb-14"
          >
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-amber-100 text-amber-700 text-sm font-semibold shadow-sm mb-4">
              <Heart className="w-3.5 h-3.5" />
              Was wir anders machen
            </span>
            <h2 className="font-heading text-3xl md:text-4xl font-extrabold text-slate-800 mt-3 tracking-tight">
              Mehr als nur ein Sitter-Portal
            </h2>
            <p className="text-slate-500 mt-5 max-w-2xl mx-auto text-lg leading-relaxed">
              Gebaut für Familien, die besondere Betreuung brauchen – und endlich mal durchatmen wollen.
            </p>
          </motion.div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            <FeatureCard
              index={0}
              icon={Search}
              gradient={PASTEL_GRADIENTS[0]}
              title="Sitter, die dein Kind verstehen"
              description="Filter nach Autismus, ADHS, Down-Syndrom und mehr. Finde jemanden, der wirklich zu euch passt."
            />
            <FeatureCard
              index={1}
              icon={Heart}
              gradient={PASTEL_GRADIENTS[1]}
              title="Vertrauen von Anfang an"
              description="Alle Sitter können Qualifikationen prüfen lassen. Das Geprüft-Siegel gibt euch extra Sicherheit."
            />
            <FeatureCard
              index={2}
              icon={Video}
              gradient={PASTEL_GRADIENTS[2]}
              title="Erstmal kennenlernen"
              description="Video-Gespräch direkt in der App. Kein Austausch privater Nummern vorab nötig."
            />
          </div>
        </div>
      </section>

      {/* Founder Story */}
      <section className="py-20 relative overflow-hidden bg-white">
        <div className="absolute inset-0 pointer-events-none overflow-hidden -z-10">
          <div className="absolute -top-40 -right-40 w-80 h-80 rounded-full bg-rose-50 blur-3xl" />
          <div className="absolute -bottom-40 -left-40 w-96 h-96 rounded-full bg-amber-50 blur-3xl" />
        </div>
        <div className="container mx-auto px-4">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="max-w-3xl mx-auto"
          >
            <div className="bg-white rounded-[2rem] p-8 md:p-12 shadow-[0_8px_30px_rgb(0,0,0,0.06)] border border-slate-100 relative overflow-hidden">
              <div className="absolute top-0 right-0 w-32 h-32 bg-gradient-to-bl from-rose-100/50 to-transparent rounded-bl-full pointer-events-none" />

              <div className="flex items-center gap-4 mb-8">
                <div className="w-16 h-16 rounded-[1.2rem] bg-gradient-to-br from-rose-200 to-amber-200 flex items-center justify-center shadow-sm">
                  <Heart className="w-8 h-8 text-rose-500 fill-rose-100" strokeWidth={1.5} />
                </div>
                <div>
                  <h3 className="font-heading text-xl font-extrabold text-slate-800">Warum ich inkludly baue</h3>
                  <p className="text-sm font-medium text-slate-500">Alex – Gründer & Vater</p>
                </div>
              </div>
              <div className="space-y-5 text-slate-600 leading-relaxed text-[15px]">
                <p className="text-lg font-bold text-slate-800">
                  „Ich bin Alex, Vater eines 4-jährigen-verbalen autistischen Sohnes. Ich wollte nie eine App bauen –
                  ich wollte einen sorgenfreien Abend mit meiner Frau."
                </p>
                <p>
                  Einen Babysitter für unseren Sohn zu finden, war unmöglich. Non Verbal - Fütterungsstörung -
                  dauerhaftes Stimming - Ultra Frühchen. Das schafft niemand außer wir. Paarzeit? Nur wenn Oma mal Zeit
                  hat. Ich wollte eine App schaffen, bei dir wir einen Babysitter finden, denen man vertrauen kann, weil
                  sie wissen, was sie tun. Weil Sie Erfahrung haben mit besondern Kindern&Eltern.
                </p>
                <p>
                  Meine Mission: Nicht nur Inklusion für unsere Kinder – sondern dass wir Eltern wieder am Leben
                  teilnehmen können. Keine zusätzlichen To-Do-Listen, nicht nochmal alles prüfen. Echte Entlastung.
                  Alles in einer App. Abrechnung mit der Pflegekasse inklusive.
                </p>
                <p className="text-rose-600/80 font-medium italic pt-2">
                  Für die staatliche Anerkennung der Entlastungsleistungen brauchen wir noch Zeit. Aber wir fangen jetzt
                  an und machen die Welt ein bisschen leichter, weil wir nicht mehr warten wollen 💛
                </p>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* How it works for Sitters */}
      <section className="py-20 bg-slate-50 border-y border-slate-100">
        <div className="container mx-auto px-4">
          <div className="grid md:grid-cols-2 gap-12 items-center">
            <motion.div initial={{ opacity: 0, x: -20 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }}>
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-violet-100 text-violet-700 text-sm font-semibold shadow-sm mb-4">
                Für Sitter
              </span>
              <h2 className="font-heading text-3xl font-extrabold text-slate-800 mt-3 mb-4 tracking-tight">
                Dein Profil – deine Sichtbarkeit.
              </h2>
              <p className="text-slate-500 mb-6 leading-relaxed text-lg">
                Profil erstellen, ohne versteckte Abos. Zeig den Familien, was du kannst, und unterstütze da, wo du
                wirklich gebraucht wirst.
              </p>
            </motion.div>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-24 bg-white">
        <div className="container mx-auto px-4 text-center">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="max-w-2xl mx-auto relative"
          >
            <div className="w-16 h-16 rounded-[1.2rem] bg-slate-900 flex items-center justify-center mx-auto mb-6 shadow-md">
              <Heart className="w-8 h-8 text-white" strokeWidth={1.5} />
            </div>
            <h2 className="font-heading text-3xl md:text-4xl font-extrabold text-slate-800 mb-4 tracking-tight">
              Bereit für euren freien Abend?
            </h2>
            <p className="text-slate-500 mb-8 text-lg max-w-lg mx-auto">
              Findet einen Sitter, dem ihr vertrauen könnt – und nehmt euch endlich wieder Zeit füreinander.
            </p>
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <Button
                size="lg"
                className="rounded-2xl bg-rose-500 hover:bg-rose-600 text-white shadow-md border-0"
                asChild
              >
                <Link to="/registrieren">
                  Jetzt Sitter finden
                  <ArrowRight className="ml-2 w-4 h-4" />
                </Link>
              </Button>
            </div>
          </motion.div>
        </div>
      </section>

      <Footer />
    </div>
  );
};

export default Index;
