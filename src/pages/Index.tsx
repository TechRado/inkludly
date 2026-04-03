import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import {
  Shield, ShieldCheck, FileText, CreditCard, Video, Heart,
  CheckCircle2, Users, Star, ArrowRight
} from "lucide-react";
import { Button } from "@/components/ui/button";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import FeatureCard from "@/components/FeatureCard";
import TrustScore from "@/components/TrustScore";
import SpecializationBadge from "@/components/SpecializationBadge";
import heroImage from "@/assets/hero-illustration.jpg";

const fadeUp = {
  hidden: { opacity: 0, y: 24 },
  visible: (i: number) => ({
    opacity: 1, y: 0,
    transition: { delay: i * 0.12, duration: 0.6, ease: "easeOut" as const },
  }),
};

const Index = () => {
  return (
    <div className="min-h-screen bg-background">
      <Navbar />

      {/* Hero */}
      <section className="pt-24 pb-16 md:pt-32 md:pb-24">
        <div className="container mx-auto px-4">
          <div className="grid md:grid-cols-2 gap-12 items-center">
            <motion.div initial="hidden" animate="visible" className="space-y-6">
              <motion.div custom={0} variants={fadeUp}>
                <span className="badge-sage">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Validierte Fachkräfte
                </span>
              </motion.div>
              <motion.h1
                custom={1}
                variants={fadeUp}
                className="font-heading text-4xl md:text-5xl lg:text-6xl font-bold text-foreground leading-tight"
              >
                Betreuung, die Ihr Kind{" "}
                <span className="text-primary">wirklich versteht.</span>
              </motion.h1>
              <motion.p
                custom={2}
                variants={fadeUp}
                className="text-lg text-muted-foreground max-w-lg leading-relaxed"
              >
                SpezialSitter verbindet Eltern neurodivergenter und behinderter Kinder
                mit geprüften Fachkräften – sicher, versichert und mit automatischer
                Erstattung über die Pflegekasse.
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
                  Kein Abo nötig
                </div>
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <CheckCircle2 className="w-4 h-4 text-sage" />
                  DSGVO-konform
                </div>
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <CheckCircle2 className="w-4 h-4 text-sage" />
                  Versichert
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
              {/* Floating trust card */}
              <motion.div
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.8, duration: 0.5 }}
                className="absolute -bottom-6 -left-4 bg-card rounded-xl p-4 card-elevated border border-border hidden md:flex items-center gap-3"
              >
                <TrustScore score={92} size="sm" />
                <div>
                  <p className="text-sm font-heading font-semibold text-foreground">Trust Score</p>
                  <p className="text-xs text-muted-foreground">Validiert & verifiziert</p>
                </div>
              </motion.div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Social Proof */}
      <section className="py-12 border-y border-border bg-card/50">
        <div className="container mx-auto px-4">
          <div className="flex flex-wrap items-center justify-center gap-8 md:gap-16">
            <div className="text-center">
              <p className="font-heading text-3xl font-bold text-foreground">250+</p>
              <p className="text-sm text-muted-foreground">Validierte Fachkräfte</p>
            </div>
            <div className="text-center">
              <p className="font-heading text-3xl font-bold text-foreground">1.200+</p>
              <p className="text-sm text-muted-foreground">Betreute Familien</p>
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
              <p className="font-heading text-3xl font-bold text-foreground">98%</p>
              <p className="text-sm text-muted-foreground">Erstattungsquote</p>
            </div>
          </div>
        </div>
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
            <span className="badge-trust mb-4 inline-flex">
              <Shield className="w-3.5 h-3.5" />
              Unsere Lösung
            </span>
            <h2 className="font-heading text-3xl md:text-4xl font-bold text-foreground mt-3">
              Mehr als ein Babysitter-Portal
            </h2>
            <p className="text-muted-foreground mt-3 max-w-2xl mx-auto">
              SpezialSitter wurde speziell für Familien mit besonderen Betreuungsbedarfen entwickelt.
            </p>
          </motion.div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            <FeatureCard
              index={0}
              icon={ShieldCheck}
              title="Validierte Fachkräfte"
              description="Jeder Sitter wird manuell geprüft. Qualifikationsnachweise, Identitäts-Check und persönliches Kennlerngespräch."
            />
            <FeatureCard
              index={1}
              icon={Heart}
              title="Spezial-Diagnostik-Matching"
              description="Detaillierte Bedarfs-Matrix: Von Reizschutz über Meltdown-Begleitung bis zur Medikamentengabe – passgenaue Vermittlung."
            />
            <FeatureCard
              index={2}
              icon={Video}
              title="Video-Kennenlernen"
              description="15-minütiges Video-Gespräch direkt in der App. Kein Austausch privater Daten vor der Buchung."
            />
            <FeatureCard
              index={3}
              icon={CreditCard}
              title="Fair-Pay ohne Abo"
              description="Zahlen Sie nur bei tatsächlicher Buchung. Sichere Abwicklung über Stripe Connect mit transparenter Servicegebühr."
            />
            <FeatureCard
              index={4}
              icon={FileText}
              title="Abrechnungs-Assistent"
              description="Automatischer PDF-Export für die Pflegekasse (§ 39 SGB XI). Vorausgefüllter Antrag auf Verhinderungspflege."
            />
            <FeatureCard
              index={5}
              icon={Users}
              title="Trust-Score System"
              description="Transparenter Vertrauens-Score (0-100) basierend auf Identitäts-Check, Dokumentenvalidierung und Erfahrung."
            />
          </div>
        </div>
      </section>

      {/* Trust Engine Preview */}
      <section className="py-20 bg-card/50 border-y border-border">
        <div className="container mx-auto px-4">
          <div className="grid md:grid-cols-2 gap-12 items-center">
            <motion.div
              initial={{ opacity: 0, x: -20 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
            >
              <span className="badge-sage mb-4 inline-flex">Trust-Engine</span>
              <h2 className="font-heading text-3xl font-bold text-foreground mt-3 mb-4">
                Vertrauen ist nicht optional – es ist messbar.
              </h2>
              <p className="text-muted-foreground mb-6 leading-relaxed">
                Unser Trust-Score macht die Qualifikation jeder Fachkraft transparent.
                Je mehr Nachweise validiert werden, desto höher der Score.
              </p>
              <div className="space-y-3">
                {[
                  { label: "Identitäts-Check bestanden", points: "+50 Punkte" },
                  { label: "Dokumente vom Betreiber validiert", points: "+30 Punkte" },
                  { label: "Video-Kennlerngespräch absolviert", points: "+5 Punkte" },
                  { label: "Verifizierte Buchungsstunden", points: "+variabel" },
                ].map((item) => (
                  <div key={item.label} className="flex items-center justify-between bg-background rounded-lg px-4 py-3 border border-border">
                    <div className="flex items-center gap-3">
                      <CheckCircle2 className="w-4 h-4 text-sage" />
                      <span className="text-sm text-foreground">{item.label}</span>
                    </div>
                    <span className="text-xs font-medium text-primary">{item.points}</span>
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
                  Fachliche Dokumente vom Betreiber validiert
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

      {/* Insurance Anchor */}
      <section className="py-16">
        <div className="container mx-auto px-4">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="bg-primary/5 border border-primary/10 rounded-2xl p-8 md:p-12 text-center max-w-3xl mx-auto"
          >
            <Shield className="w-10 h-10 text-primary mx-auto mb-4" />
            <h3 className="font-heading text-xl md:text-2xl font-bold text-foreground mb-3">
              Versicherungsschutz inklusive
            </h3>
            <p className="text-muted-foreground leading-relaxed">
              Haftpflichtversicherungsschutz für diesen Einsatz nur bei aktiver Buchung über die App gewährleistet.
              So sind Ihr Kind und die Fachkraft optimal abgesichert.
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
            className="max-w-2xl mx-auto"
          >
            <h2 className="font-heading text-3xl md:text-4xl font-bold text-foreground mb-4">
              Bereit für Entlastung?
            </h2>
            <p className="text-muted-foreground mb-8 text-lg">
              Registrieren Sie sich kostenlos und finden Sie die passende Fachkraft für Ihr Kind.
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
