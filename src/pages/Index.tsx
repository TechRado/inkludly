import { useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, ShieldCheck, MessageCircle, HandHeart } from "lucide-react";
import { Button } from "@/components/ui/button";
import AppShell from "@/components/AppShell";
import Footer from "@/components/Footer";
import { FounderNote } from "@/components/FounderNote";
import { Reveal } from "@/components/motion/Reveal";
import { useAuth } from "@/hooks/useAuth";

const points = [
  {
    icon: HandHeart,
    title: "Betreuer, die zuhören",
    desc: "Erfahrung mit Autismus, ADHS, Down-Syndrom, körperlichen Behinderungen und mehr. Kein Kind ist gleich – wir matchen passend.",
  },
  {
    icon: ShieldCheck,
    title: "Vertrauen von Anfang an",
    desc: "Betreuer:innen laden Nachweise hoch. Ihr könnt das erweiterte Führungszeugnis beim Kennenlernen einsehen. Ihr entscheidet, wem ihr euer Kind anvertraut.",
  },
  {
    icon: MessageCircle,
    title: "Erst kennenlernen",
    desc: "Schreibt euch in Ruhe in der App. Ohne Druck. Ohne Verpflichtung.",
  },
];

const Index = () => {
  const { user, loading } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!loading && user) {
      navigate("/dashboard", { replace: true });
    }
  }, [user, loading, navigate]);

  return (
    <AppShell>
      <section className="px-gutter pb-12 pt-6">
        <p className="text-label text-muted-foreground">Plattform im Aufbau, von einem Vater gebaut.</p>
        <div className="mt-6 space-y-6">
          <h1 className="font-display text-display text-foreground">
            <span className="mb-2 block font-sans text-body-s font-semibold tracking-normal text-muted-foreground">
              So schön, dass ihr hier seid.
            </span>
            Betreuung, die euer Kind wirklich versteht.
          </h1>
          <p className="max-w-measure text-body-l text-foreground">
            Die Betreuungsplattform für inklusive Kinderbetreuung. Für Familien
            mit Kindern mit Behinderung – damit Eltern wieder durchatmen können.
          </p>
          <div className="flex flex-col gap-3 pt-3">
            <Button size="lg" className="w-full" asChild>
              <Link to="/registrieren" aria-label="Betreuung finden – jetzt registrieren">
                Betreuung finden <ArrowRight aria-hidden="true" />
              </Link>
            </Button>
            <Button size="lg" variant="outline" className="w-full" asChild>
              <Link to="/registrieren" aria-label="Als Betreuer:in registrieren">
                Ich möchte betreuen
              </Link>
            </Button>
          </div>
          <p className="pt-1 text-center text-body-s text-muted-foreground">
            Kostenlos für Familien und Betreuer:innen.
          </p>
        </div>
      </section>

      <Reveal as="section" className="section-rule mx-gutter py-section">
        <p className="text-label text-muted-foreground">Alex · Gründer und Vater</p>
        <blockquote className="mt-4 max-w-measure font-display text-h2 text-foreground">
          „Ich bin Vater eines Kindes mit Behinderung. Eine Betreuung zu finden, der ich vertrauen kann – das war fast unmöglich.“
        </blockquote>
        <p className="mt-4 max-w-measure text-body text-muted-foreground">
          Wir wollten einfach mal wieder einen Abend zu zweit. Stattdessen: endlose Telefonate, Absagen, Unsicherheit. Deshalb baue ich inkludly. Damit keine Familie sich allein fühlt.
        </p>
      </Reveal>

      <Reveal as="section" className="section-rule mx-gutter py-section">
        <h2 className="font-display text-h2 text-foreground">Was uns wichtig ist</h2>
        <p className="mt-2 text-body-s text-muted-foreground">Drei Dinge, die wir besser machen.</p>
        <ul className="mt-6">
          {points.map((point, index) => (
            <Reveal key={point.title} as="li" index={index} className="list-row">
              <h3 className="text-h4 text-foreground">{point.title}</h3>
              <p className="text-body text-muted-foreground">{point.desc}</p>
            </Reveal>
          ))}
        </ul>
      </Reveal>

      <Reveal as="section" className="section-rule mx-gutter py-section">
        <FounderNote />
      </Reveal>

      <Reveal as="section" className="section-rule mx-gutter py-section">
        <h2 className="font-display text-h2 text-foreground">Bereit für einen ruhigen Abend?</h2>
        <p className="mt-2 text-body-s text-muted-foreground">Erstellt euer Profil in wenigen Minuten.</p>
        <Button size="lg" className="mt-6 w-full sm:w-auto" asChild>
          <Link to="/registrieren" aria-label="Jetzt starten – kostenlos registrieren">
            Jetzt starten <ArrowRight aria-hidden="true" />
          </Link>
        </Button>
      </Reveal>

      <section className="space-y-2 border-t border-border px-4 py-6 text-center">
        <div className="flex justify-center gap-4 text-caption text-muted-foreground">
          <Link to="/impressum" className="link">Impressum</Link>
          <Link to="/datenschutz" className="link">Datenschutz</Link>
          <Link to="/agb" className="link">AGB</Link>
        </div>
        <p className="text-caption text-muted-foreground">
          © {new Date().getFullYear()} inkludly. Alle Rechte vorbehalten.
        </p>
      </section>
      <Footer />
    </AppShell>
  );
};

export default Index;
