import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import {
  Shield, ShieldCheck, FileText, Video, Heart, Search,
  CheckCircle2, Users, Star, ArrowRight, Sparkles, AlertTriangle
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

const RAINBOW_COLORS = [
  "hsl(0 78% 62%)",
  "hsl(28 90% 58%)",
  "hsl(48 96% 53%)",
  "hsl(142 60% 45%)",
  "hsl(211 55% 52%)",
  "hsl(270 60% 58%)",
];

const Index = () => {
  return (
    <div className="min-h-screen bg-background">
      <Navbar />

      {/* Hero */}
      <section className="pt-24 pb-16 md:pt-32 md:pb-24 relative overflow-hidden">
        {/* Subtle rainbow arc in background */}
        <div className="absolute top-8 left-1/2 -translate-x-1/2 opacity-[0.12] pointer-events-none">
          <InclusionDeco type="rainbow-arc" size={320} />
        </div>
        <div className="container mx-auto px-4 relative">
          <div className="grid md:grid-cols-2 gap-12 items-center">
            <motion.div initial="hidden" animate="visible" className="space-y-6">
              <motion.div custom={0} variants={fadeUp}>
                <span className="badge-sage">
                  <Search className="w-3.5 h-3.5" />
                  Kostenlos für Eltern
                </span>
              </motion.div>
              <motion.h1
                custom={1}
                variants={fadeUp}
                className="font-heading text-4xl md:text-5xl lg:text-6xl font-bold text-foreground leading-tight"
              >
                Finde die passende{" "}
                <span className="text-primary">Fachkraft für dein Kind.</span>
              </motion.h1>
              <motion.p
                custom={2}
                variants={fadeUp}
                className="text-lg text-muted-foreground max-w-lg leading-relaxed"
              >
                SpezialSitter ist das digitale Schwarze Brett für Inklusions-Betreuung.
                Eltern suchen kostenlos – Fachkräfte präsentieren ihre Expertise.
              </motion.p>
              <motion.div custom={3} variants={fadeUp} className="flex flex-col sm:flex-row gap-3">
                <Button size="lg" asChild>
                  <Link to="/registrieren">
                    Jetzt Fachkraft finden
                    <ArrowRight className="ml-2 w-4 h-4" />
                  </Link>
                </Button>
                <Button size="lg" variant="outline" asChild>
                  <Link to="/sitter">Als Fachkraft registrieren</Link>
                </Button>
              </motion.div>
              <motion.div custom={4} variants={fadeUp} className="flex items-center gap-6 pt-2">
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <CheckCircle2 className="w-4 h-4 text-sage" />
                  100% kostenlos für Eltern
                </div>
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <CheckCircle2 className="w-4 h-4 text-sage" />
                  DSGVO-konform
                </div>
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <CheckCircle2 className="w-4 h-4 text-sage" />
                  Kein Abo
                </div>
              </motion.div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.7, delay: 0.3 }}
              className="relative"
            >
              <div className="rounded-2xl overflow-hidden card-elevated">
                <img src={heroImage} alt="Fachkraft betreut Kind in sicherer Umgebung" className="w-full h-auto" />
              </div>
              <motion.div
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.8, duration: 0.5 }}
                className="absolute -bottom-6 -left-4 bg-card rounded-xl p-4 card-elevated border border-border hidden md:flex items-center gap-3"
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

      {/* Social Proof — rainbow gradient borders */}
      <section className="py-12 bg-card/50">
        <div className="rainbow-gradient h-[2px] w-full" />
        <div className="container mx-auto px-4 py-10">
          <div className="flex flex-wrap items-center justify-center gap-8 md:gap-16">
            <div className="text-center">
              <p className="font-heading text-3xl font-bold text-foreground">250+</p>
              <p className="text-sm text-muted-foreground">Registrierte Fachkräfte</p>
            </div>
            <div className="text-center">
              <p className="font-heading text-3xl font-bold text-foreground">1.200+</p>
              <p className="text-sm text-muted-foreground">Suchende Familien</p>
            </div>
            <div className="text-center">
              <p className="font-heading text-3xl font-bold text-foreground">4.9</p>
              <div className="flex items-center justify-center gap-1">
                {[...Array(5)].map((_, i) => (
                  <Star key={i} className="w-3.5 h-3.5 fill-warm text-warm" />
                ))}
              </div>
              <p className="text-sm text-muted-foreground">Bewertung</p>
            </div>
            <div className="text-center">
              <p className="font-heading text-3xl font-bold text-foreground">15+</p>
              <p className="text-sm text-muted-foreground">Diagnose-Kategorien</p>
            </div>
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
            <span className="badge-trust mb-4 inline-flex">
              <Shield className="w-3.5 h-3.5" />
              Unsere Plattform
            </span>
            <h2 className="font-heading text-3xl md:text-4xl font-bold text-foreground mt-3">
              <span className="rainbow-underline">Mehr als ein Babysitter-Portal</span>
            </h2>
            <p className="text-muted-foreground mt-5 max-w-2xl mx-auto">
              SpezialSitter wurde speziell für Familien mit besonderen Betreuungsbedarfen entwickelt –
              als reiner Vermittler ohne Haftungsrisiko.
            </p>
          </motion.div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            <FeatureCard index={0} icon={Search} accentColor={RAINBOW_COLORS[0]}
              title="Kostenlose Suche für Eltern"
              description="Eltern suchen, chatten und kontaktieren Fachkräfte komplett kostenlos. Keine versteckten Gebühren."
            />
            <FeatureCard index={1} icon={Heart} accentColor={RAINBOW_COLORS[1]}
              title="Diagnose-Matching"
              description="Filter für Autismus, ADHS, Down-Syndrom und mehr. Finde Fachkräfte, die dein Kind wirklich verstehen."
            />
            <FeatureCard index={2} icon={Video} accentColor={RAINBOW_COLORS[2]}
              title="Video-Kennenlernen"
              description="15-minütiges Video-Gespräch direkt in der App. Kein Austausch privater Daten vor dem Kennenlernen."
            />
            <FeatureCard index={3} icon={Sparkles} accentColor={RAINBOW_COLORS[3]}
              title="Top-Sitter Highlight"
              description="Fachkräfte können ihr Profil hervorheben und ganz oben in den Suchergebnissen erscheinen – für 30 Tage."
            />
            <FeatureCard index={4} icon={ShieldCheck} accentColor={RAINBOW_COLORS[4]}
              title="Validierungs-Service"
              description={'Sitter können ihre Dokumente (HEP-Urkunde etc.) vom Admin prüfen lassen und erhalten ein „Geprüft"-Siegel.'}
            />
            <FeatureCard index={5} icon={FileText} accentColor={RAINBOW_COLORS[5]}
              title="PDF-Abrechnungstool"
              description="Kostenloser Service für Eltern: Antrag auf Verhinderungspflege (§ 39 SGB XI) automatisch als PDF generieren."
            />
          </div>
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
                Erstelle kostenlos ein Basis-Profil. Mit Premium-Features hebst du dich ab
                und erreichst mehr Familien.
              </p>
              <div className="space-y-3">
                {[
                  { label: "Basis-Profil erstellen", info: "Kostenlos" },
                  { label: "Dokumente validieren lassen", info: "Geprüft-Siegel" },
                  { label: "Top-Sitter Highlight buchen", info: "30 Tage Sichtbarkeit" },
                  { label: "Von Familien gefunden werden", info: "Direkter Kontakt" },
                ].map((item) => (
                  <div key={item.label} className="flex items-center justify-between bg-background rounded-lg px-4 py-3 border border-border">
                    <div className="flex items-center gap-3">
                      <CheckCircle2 className="w-4 h-4 text-sage" />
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
              <div className="bg-card rounded-2xl p-8 card-elevated border border-border max-w-sm w-full">
                <div className="flex items-center gap-4 mb-5">
                  <div className="w-14 h-14 rounded-full bg-accent flex items-center justify-center">
                    <Users className="w-7 h-7 text-accent-foreground" />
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

      {/* Disclaimer / Legal */}
      <section className="py-16">
        <div className="container mx-auto px-4">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="bg-primary/5 border border-primary/10 rounded-2xl p-8 md:p-12 text-center max-w-3xl mx-auto"
          >
            <AlertTriangle className="w-10 h-10 text-warm mx-auto mb-4" />
            <h3 className="font-heading text-xl md:text-2xl font-bold text-foreground mb-3">
              Reiner Vermittler – keine Haftung
            </h3>
            <p className="text-muted-foreground leading-relaxed">
              SpezialSitter ist ein digitales Schwarzes Brett. Verträge und Haftung liegen zu 100 % bei Eltern und Fachkräften.
              Hochgeladene Dokumente müssen beim persönlichen Kennenlernen im Original geprüft werden.
              SpezialSitter übernimmt keine Haftung für die Betreuungsqualität oder die Richtigkeit der Angaben.
            </p>
          </motion.div>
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
            {/* Sunflower decorations */}
            <div className="absolute -left-12 top-0 hidden lg:block opacity-60">
              <InclusionDeco type="sunflower" size={44} />
            </div>
            <div className="absolute -right-12 top-2 hidden lg:block opacity-60">
              <InclusionDeco type="sunflower" size={36} />
            </div>
            <h2 className="font-heading text-3xl md:text-4xl font-bold text-foreground mb-4">
              Bereit loszulegen?
            </h2>
            <p className="text-muted-foreground mb-8 text-lg">
              Eltern suchen kostenlos. Fachkräfte erstellen ihr Profil in wenigen Minuten.
            </p>
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <Button size="lg" asChild>
                <Link to="/registrieren">
                  Kostenlos registrieren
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
