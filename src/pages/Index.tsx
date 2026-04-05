import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import {
  Heart, Search, Users, Star, ArrowRight, Sparkles,
  ShieldCheck, FileText, Video, MessageSquare, CalendarCheck, Receipt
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
    opacity: 1, y: 0,
    transition: { delay: i * 0.12, duration: 0.6, ease: "easeOut" as const },
  }),
};

const PASTEL_GRADIENTS = [
  { bg: "from-rose-200 to-pink-200", text: "text-rose-500" },
  { bg: "from-amber-200 to-orange-200", text: "text-amber-600" },
  { bg: "from-emerald-200 to-green-200", text: "text-emerald-600" },
  { bg: "from-sky-200 to-blue-200", text: "text-sky-600" },
  { bg: "from-violet-200 to-purple-200", text: "text-violet-600" },
  { bg: "from-fuchsia-200 to-pink-200", text: "text-fuchsia-600" },
];

const Index = () => {
  return (
    <div className="min-h-screen bg-background">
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
                <span className="badge-warm">
                  <Heart className="w-3.5 h-3.5" />
                  Von einem Vater gegründet
                </span>
              </motion.div>
              <motion.h1
                custom={1}
                variants={fadeUp}
                className="font-heading text-4xl md:text-5xl lg:text-6xl font-bold text-foreground leading-tight"
              >
                Damit ihr wieder{" "}
                <span className="rainbow-underline text-primary">Zeit füreinander</span>{" "}
                habt.
              </motion.h1>
              <motion.p
                custom={2}
                variants={fadeUp}
                className="text-lg text-muted-foreground max-w-lg leading-relaxed"
              >
                Fachkräfte, denen ihr vertrauen könnt. Keine Extra-Bürokratie. 
                Abrechnung mit der Pflegekasse? Erledigt die App.
              </motion.p>
              <motion.div custom={3} variants={fadeUp} className="flex flex-col sm:flex-row gap-3">
                <Button size="lg" asChild>
                  <Link to="/registrieren">
                    Fachkraft finden
                    <ArrowRight className="ml-2 w-4 h-4" />
                  </Link>
                </Button>
                <Button size="lg" variant="outline" asChild>
                  <Link to="/sitter">Ich bin Fachkraft</Link>
                </Button>
              </motion.div>
              <motion.div custom={4} variants={fadeUp} className="flex flex-wrap items-center gap-4 pt-2">
                {[
                  { icon: Search, label: "Suche kostenlos" },
                  { icon: ShieldCheck, label: "Geprüfte Fachkräfte" },
                  { icon: Heart, label: "Keine Grundgebühr" },
                ].map((item) => (
                  <div key={item.label} className="flex items-center gap-2 text-sm text-muted-foreground">
                    <div className="w-7 h-7 rounded-full bg-gradient-to-br from-emerald-200 to-green-200 flex items-center justify-center">
                      <item.icon className="w-3.5 h-3.5 text-emerald-600" />
                    </div>
                    {item.label}
                  </div>
                ))}
              </motion.div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.7, delay: 0.3 }}
              className="relative"
            >
              <div className="rounded-3xl overflow-hidden card-elevated">
                <img src={heroImage} alt="Fachkraft betreut Kind in sicherer Umgebung" className="w-full h-auto" />
              </div>
              <motion.div
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.8, duration: 0.5 }}
                className="absolute -bottom-6 -left-4 bg-card rounded-3xl p-4 card-elevated border border-border hidden md:flex items-center gap-3"
              >
                <TrustScore score={92} size="sm" />
                <div>
                  <p className="text-sm font-heading font-semibold text-foreground">Geprüft ✓</p>
                  <p className="text-xs text-muted-foreground">Dokumente validiert</p>
                </div>
              </motion.div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Social Proof */}
      <section className="py-12 bg-card/50">
        <div className="rainbow-gradient h-[2px] w-full" />
        <div className="container mx-auto px-4 py-10">
          <div className="flex flex-wrap items-center justify-center gap-8 md:gap-16">
            {[
              { icon: Users, value: "250+", label: "Fachkräfte mit Herz", gradient: PASTEL_GRADIENTS[0] },
              { icon: Heart, value: "1.200+", label: "Familien vertrauen uns", gradient: PASTEL_GRADIENTS[1] },
              { icon: Star, value: "4.9", label: "Bewertung", gradient: PASTEL_GRADIENTS[2], stars: true },
              { icon: Sparkles, value: "15+", label: "Förderbereiche", gradient: PASTEL_GRADIENTS[4] },
            ].map((stat) => (
              <div key={stat.label} className="text-center flex flex-col items-center">
                <div className={`w-14 h-14 rounded-full bg-gradient-to-br ${stat.gradient.bg} flex items-center justify-center mb-2 shadow-sm`}>
                  <stat.icon className={`w-6 h-6 ${stat.gradient.text}`} />
                </div>
                <p className="font-heading text-3xl font-bold text-foreground">{stat.value}</p>
                {stat.stars && (
                  <div className="flex items-center justify-center gap-1 my-1">
                    {[...Array(5)].map((_, i) => (
                      <Star key={i} className="w-3.5 h-3.5 fill-warm text-warm" />
                    ))}
                  </div>
                )}
                <p className="text-sm text-muted-foreground">{stat.label}</p>
              </div>
            ))}
          </div>
        </div>
        <div className="rainbow-gradient h-[2px] w-full" />
      </section>

      {/* Deco separator */}
      <div className="flex justify-center py-6">
        <InclusionDeco type="hearts" size={48} className="opacity-60" />
      </div>

      {/* Features */}
      <section className="py-20">
        <div className="container mx-auto px-4">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center mb-14"
          >
            <span className="badge-warm mb-4 inline-flex">
              <Heart className="w-3.5 h-3.5" />
              Was wir anders machen
            </span>
            <h2 className="font-heading text-3xl md:text-4xl font-bold text-foreground mt-3">
              <span className="rainbow-underline">Mehr als nur ein Babysitter-Portal</span>
            </h2>
            <p className="text-muted-foreground mt-5 max-w-2xl mx-auto">
              Gebaut für Familien, die besondere Betreuung brauchen – und endlich mal durchatmen wollen.
            </p>
          </motion.div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            <FeatureCard index={0} icon={Search} gradient={PASTEL_GRADIENTS[0]}
              title="Fachkräfte, die dein Kind verstehen"
              description="Filter nach Autismus, ADHS, Down-Syndrom und mehr. Finde jemanden, der wirklich zu euch passt."
            />
            <FeatureCard index={1} icon={Heart} gradient={PASTEL_GRADIENTS[1]}
              title="Vertrauen von Anfang an"
              description="Alle Fachkräfte können Qualifikationen prüfen lassen. Geprüft-Siegel für extra Sicherheit."
            />
            <FeatureCard index={2} icon={Video} gradient={PASTEL_GRADIENTS[2]}
              title="Erstmal kennenlernen"
              description="15-minütiges Video-Gespräch direkt in der App. Kein Austausch privater Daten vorab nötig."
            />
            <FeatureCard index={3} icon={Receipt} gradient={PASTEL_GRADIENTS[3]}
              title="Bürokratie? Erledigt die App."
              description="Leistungsnachweis für die Pflegekasse als PDF – automatisch generiert. Kein Papierkram mehr."
            />
            <FeatureCard index={4} icon={CalendarCheck} gradient={PASTEL_GRADIENTS[4]}
              title="Termine & Budget im Blick"
              description="Dashboard mit Kalender, Budget-Wächter für das 1.612 € Jahresbudget und Nachrichten – alles an einem Ort."
            />
            <FeatureCard index={5} icon={Sparkles} gradient={PASTEL_GRADIENTS[5]}
              title="Sichtbar werden als Fachkraft"
              description="Profil erstellen, Qualifikationen zeigen und von Familien gefunden werden. Top-Sitter Highlight für 30 Tage."
            />
          </div>
        </div>
      </section>

      {/* Founder Story */}
      <section className="py-20 relative overflow-hidden">
        <div className="absolute inset-0 pointer-events-none overflow-hidden -z-10">
          <div className="absolute -top-40 -right-40 w-80 h-80 rounded-full bg-gradient-to-br from-rose-100/30 to-pink-100/20 blur-3xl" />
          <div className="absolute -bottom-40 -left-40 w-96 h-96 rounded-full bg-gradient-to-br from-amber-100/30 to-orange-100/20 blur-3xl" />
        </div>
        <div className="container mx-auto px-4">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="max-w-3xl mx-auto"
          >
            <div className="rounded-3xl p-[3px] rainbow-gradient">
              <div className="bg-card rounded-3xl p-8 md:p-12">
                <div className="flex items-center gap-4 mb-6">
                  <div className="w-16 h-16 rounded-full bg-gradient-to-br from-rose-200 to-amber-200 flex items-center justify-center shadow-sm">
                    <Heart className="w-8 h-8 text-rose-500" />
                  </div>
                  <div>
                    <h3 className="font-heading text-xl font-bold text-foreground">Warum ich das hier baue</h3>
                    <p className="text-sm text-muted-foreground">Jan – Gründer & Vater</p>
                  </div>
                </div>
                <div className="space-y-4 text-foreground/80 leading-relaxed">
                  <p className="text-lg font-medium text-foreground">
                    „Ich bin Jan, Vater eines non-verbalen autistischen Sohnes. 
                    Ich wollte nie eine App bauen – ich wollte einen freien Abend mit meiner Frau."
                  </p>
                  <p>
                    Babysitter für unseren Sohn zu finden, war unmöglich. Nicht weil es keine guten 
                    Leute gibt – sondern weil es keinen Ort gab, sie zu finden. Fachkräfte, denen man 
                    vertrauen kann, weil sie wissen, was sie tun.
                  </p>
                  <p>
                    Meine Mission: Nicht nur Inklusion für unsere Kinder – sondern dass wir Eltern 
                    wieder am Leben teilnehmen können. Keine zusätzlichen To-Do-Listen, keine Anträge 
                    zum Ausfüllen. Alles in einer App. Abrechnung mit der Pflegekasse inklusive.
                  </p>
                  <p className="text-muted-foreground italic">
                    Für die staatliche Anerkennung brauchen wir noch Zeit. Aber wir fangen jetzt an 
                    und machen die Welt ein bisschen besser. 💛
                  </p>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Deco separator */}
      <div className="flex justify-center py-4">
        <InclusionDeco type="stars" size={64} className="opacity-50" />
      </div>

      {/* How it works for Sitters */}
      <section className="py-20 bg-card/50 border-y border-border">
        <div className="container mx-auto px-4">
          <div className="grid md:grid-cols-2 gap-12 items-center">
            <motion.div
              initial={{ opacity: 0, x: -20 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
            >
              <span className="badge-sage mb-4 inline-flex">Für Fachkräfte</span>
              <h2 className="font-heading text-3xl font-bold text-foreground mt-3 mb-4">
                Dein Profil – deine Sichtbarkeit.
              </h2>
              <p className="text-muted-foreground mb-6 leading-relaxed">
                Profil ohne Grundgebühr erstellen. Mit Premium-Features hebst du dich ab
                und erreichst mehr Familien.
              </p>
              <div className="space-y-3">
                {[
                  { label: "Basis-Profil erstellen", info: "Ohne Grundgebühr", gradient: PASTEL_GRADIENTS[2] },
                  { label: "Dokumente validieren lassen", info: "Geprüft-Siegel", gradient: PASTEL_GRADIENTS[3] },
                  { label: "Top-Sitter Highlight buchen", info: "30 Tage Sichtbarkeit", gradient: PASTEL_GRADIENTS[4] },
                  { label: "Von Familien gefunden werden", info: "Direkter Kontakt", gradient: PASTEL_GRADIENTS[0] },
                ].map((item) => (
                  <div key={item.label} className="flex items-center justify-between bg-background rounded-3xl px-4 py-3 border border-border">
                    <div className="flex items-center gap-3">
                      <div className={`w-8 h-8 rounded-full bg-gradient-to-br ${item.gradient.bg} flex items-center justify-center`}>
                        <Heart className={`w-3.5 h-3.5 ${item.gradient.text}`} />
                      </div>
                      <span className="text-sm text-foreground">{item.label}</span>
                    </div>
                    <span className="text-xs font-medium text-primary">{item.info}</span>
                  </div>
                ))}
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, x: 20 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              className="flex justify-center"
            >
              <div className="bg-card rounded-3xl p-8 card-elevated border border-border max-w-sm w-full">
                <div className="flex items-center gap-4 mb-5">
                  <div className="w-14 h-14 rounded-full bg-gradient-to-br from-violet-200 to-purple-200 flex items-center justify-center">
                    <Users className="w-7 h-7 text-violet-600" />
                  </div>
                  <div>
                    <p className="font-heading font-semibold text-foreground">Maria K.</p>
                    <p className="text-sm text-muted-foreground">HEP, 6 Jahre Erfahrung</p>
                  </div>
                </div>
                <div className="flex justify-center mb-5">
                  <TrustScore score={85} size="lg" />
                </div>
                <p className="text-xs text-center text-muted-foreground mb-4">
                  Dokumente vom Admin geprüft ✓
                </p>
                <div className="flex flex-wrap gap-2 justify-center">
                  <SpecializationBadge type="autismus-buddy" variant="trust" />
                  <SpecializationBadge type="krisensicher" variant="sage" />
                  <SpecializationBadge type="uk-profi" variant="warm" />
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-20">
        <div className="container mx-auto px-4 text-center">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="max-w-2xl mx-auto relative"
          >
            <div className="absolute -left-12 top-0 hidden lg:block opacity-60">
              <InclusionDeco type="sunflower" size={44} />
            </div>
            <div className="absolute -right-12 top-2 hidden lg:block opacity-60">
              <InclusionDeco type="sunflower" size={36} />
            </div>
            <div className="w-16 h-16 rounded-full bg-gradient-to-br from-rose-200 to-amber-200 flex items-center justify-center mx-auto mb-6 shadow-sm">
              <Heart className="w-8 h-8 text-rose-500" />
            </div>
            <h2 className="font-heading text-3xl md:text-4xl font-bold text-foreground mb-4">
              Bereit für euren freien Abend?
            </h2>
            <p className="text-muted-foreground mb-8 text-lg">
              Findet eine Fachkraft, der ihr vertrauen könnt – und nehmt euch endlich wieder Zeit füreinander.
            </p>
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <Button size="lg" asChild>
                <Link to="/registrieren">
                  Jetzt Fachkraft finden
                  <ArrowRight className="ml-2 w-4 h-4" />
                </Link>
              </Button>
              <Button size="lg" variant="outline" asChild>
                <Link to="/wie-es-funktioniert">Mehr erfahren</Link>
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
