import { useMemo, useState } from "react";
import { FileText, Plus, Trash2, Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  BELEGE_CHECKLISTE,
  BELEGE_CHECKLISTE_TITEL,
  BELEGE_EINLEITUNG,
  BELEGE_HINWEIS_UNVERBINDLICH,
  BELEGE_KNOPF,
} from "@/content/pflegekasseBelege";
import {
  belegIstVollstaendig,
  berechneSumme,
  einsatzAusBuchung,
  formatEuro,
  gleicheUhrzeit,
  kilometerSatzFehlt,
  formatStunden,
  type BelegEinsatz,
  type BuchungFuerBeleg,
} from "@/lib/pflegekasseBelege";
import type { BelegDaten } from "@/lib/pflegekasseBelegePdf";
import { toast } from "sonner";

interface Props {
  buchung: BuchungFuerBeleg;
  sitterName: string;
  childName: string | null;
}

/** "12,50" und "12.50" werden zu 12.5. Leer oder ungültig: 0. */
function parseZahl(text: string): number {
  const n = Number(text.replace(",", ".").trim());
  return Number.isFinite(n) && n > 0 ? n : 0;
}

/**
 * Knopf und Formular für Stundennachweis und Quittung (Issue #108).
 * Kein Supabase-Zugriff: Eingaben leben nur im Zustand dieser Komponente.
 * Die PDFs entstehen im Browser und werden nur lokal heruntergeladen.
 */
const PflegekasseBelegeDialog = ({ buchung, sitterName, childName }: Props) => {
  const [offen, setOffen] = useState(false);
  const [einsaetze, setEinsaetze] = useState<BelegEinsatz[]>(() => [einsatzAusBuchung(buchung)]);
  const [satzTexte, setSatzTexte] = useState<string[]>(() => [
    buchung.hourly_rate_at_booking != null ? String(buchung.hourly_rate_at_booking).replace(".", ",") : "",
  ]);
  const [kmTexte, setKmTexte] = useState<string[]>([""]);
  const [kmSatzText, setKmSatzText] = useState("");
  const [sitter, setSitter] = useState(sitterName === "Unbekannt" ? "" : sitterName);
  const [eltern, setEltern] = useState("");
  const [betreut, setBetreut] = useState(childName ?? "");
  const [bemerkung, setBemerkung] = useState("");

  const kilometerSatz = parseZahl(kmSatzText);
  const summe = useMemo(() => berechneSumme(einsaetze, kilometerSatz), [einsaetze, kilometerSatz]);
  const vollstaendig = belegIstVollstaendig(einsaetze, kilometerSatz);
  const kmSatzFehlt = kilometerSatzFehlt(einsaetze, kilometerSatz);
  const zeitGleich = einsaetze.some((e) => gleicheUhrzeit(e.von, e.bis));

  const aendere = (i: number, teil: Partial<BelegEinsatz>) =>
    setEinsaetze((prev) => prev.map((e, j) => (j === i ? { ...e, ...teil } : e)));

  const hinzufuegen = () => {
    const letzter = einsaetze[einsaetze.length - 1];
    setEinsaetze((prev) => [...prev, { ...letzter, datum: "", kilometer: null }]);
    setSatzTexte((prev) => [...prev, prev[prev.length - 1] ?? ""]);
    setKmTexte((prev) => [...prev, ""]);
  };

  const entfernen = (i: number) => {
    setEinsaetze((prev) => prev.filter((_, j) => j !== i));
    setSatzTexte((prev) => prev.filter((_, j) => j !== i));
    setKmTexte((prev) => prev.filter((_, j) => j !== i));
  };

  const daten = (): BelegDaten => ({
    einsaetze,
    kilometerSatz,
    sitterName: sitter,
    elternName: eltern,
    betreutePerson: betreut,
    bemerkung,
  });

  const laden = async (art: "stundennachweis" | "quittung") => {
    try {
      // jsPDF erst laden, wenn jemand wirklich ein PDF will. Hält das Haupt-Bundle klein.
      const pdf = await import("@/lib/pflegekasseBelegePdf");
      const doc = art === "stundennachweis" ? pdf.erstelleStundennachweis(daten()) : pdf.erstelleQuittung(daten());
      pdf.pdfHerunterladen(doc, pdf.dateiname(art, einsaetze));
    } catch {
      // Bewusst ohne Details: keine Eingaben in Fehlermeldungen.
      toast.error("Das PDF konnte nicht erstellt werden. Bitte versucht es noch einmal.");
    }
  };

  return (
    <Dialog open={offen} onOpenChange={setOffen}>
      <DialogTrigger asChild>
        <Button type="button" variant="outline" size="sm">
          <FileText className="w-4 h-4 mr-1" />
          {BELEGE_KNOPF}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{BELEGE_KNOPF}</DialogTitle>
          <DialogDescription>{BELEGE_EINLEITUNG}</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1">
              <Label htmlFor="beleg-sitter">Betreuungsperson</Label>
              <Input id="beleg-sitter" value={sitter} onChange={(e) => setSitter(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="beleg-eltern">Euer Name</Label>
              <Input id="beleg-eltern" value={eltern} onChange={(e) => setEltern(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="beleg-betreut">Betreute Person</Label>
              <Input id="beleg-betreut" value={betreut} onChange={(e) => setBetreut(e.target.value)} />
            </div>
          </div>

          <fieldset className="space-y-3">
            <legend className="text-sm font-medium">Einsätze</legend>
            {einsaetze.map((e, i) => (
              <div key={i} className="grid grid-cols-2 gap-2 rounded-md border border-border p-3 sm:grid-cols-6">
                <div className="col-span-2 space-y-1">
                  <Label htmlFor={`beleg-datum-${i}`}>Datum</Label>
                  <Input
                    id={`beleg-datum-${i}`}
                    type="date"
                    value={e.datum}
                    onChange={(ev) => aendere(i, { datum: ev.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor={`beleg-von-${i}`}>von</Label>
                  <Input
                    id={`beleg-von-${i}`}
                    type="time"
                    value={e.von}
                    onChange={(ev) => aendere(i, { von: ev.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor={`beleg-bis-${i}`}>bis</Label>
                  <Input
                    id={`beleg-bis-${i}`}
                    type="time"
                    value={e.bis}
                    aria-invalid={gleicheUhrzeit(e.von, e.bis) || undefined}
                    aria-describedby={gleicheUhrzeit(e.von, e.bis) ? `beleg-zeit-hinweis-${i}` : undefined}
                    onChange={(ev) => aendere(i, { bis: ev.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor={`beleg-satz-${i}`}>€ pro Stunde</Label>
                  <Input
                    id={`beleg-satz-${i}`}
                    inputMode="decimal"
                    value={satzTexte[i] ?? ""}
                    onChange={(ev) => {
                      const t = ev.target.value;
                      setSatzTexte((prev) => prev.map((s, j) => (j === i ? t : s)));
                      aendere(i, { stundensatz: parseZahl(t) });
                    }}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor={`beleg-km-${i}`}>km (wahlweise)</Label>
                  <Input
                    id={`beleg-km-${i}`}
                    inputMode="decimal"
                    value={kmTexte[i] ?? ""}
                    onChange={(ev) => {
                      const t = ev.target.value;
                      setKmTexte((prev) => prev.map((s, j) => (j === i ? t : s)));
                      aendere(i, { kilometer: parseZahl(t) || null });
                    }}
                  />
                </div>
                {gleicheUhrzeit(e.von, e.bis) && (
                  <p
                    id={`beleg-zeit-hinweis-${i}`}
                    role="alert"
                    className="col-span-2 text-xs text-destructive sm:col-span-6"
                  >
                    „von“ und „bis“ sind gleich. Bitte prüft die Uhrzeiten.
                  </p>
                )}
                {einsaetze.length > 1 && (
                  <div className="col-span-2 sm:col-span-6">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      aria-label={`Einsatz ${i + 1} entfernen`}
                      onClick={() => entfernen(i)}
                    >
                      <Trash2 className="w-4 h-4 mr-1" />
                      Einsatz entfernen
                    </Button>
                  </div>
                )}
              </div>
            ))}
            <p className="text-xs text-muted-foreground">
              Endet ein Einsatz nach Mitternacht, tragt einfach die Uhrzeit ein. Wir rechnen den Folgetag mit.
            </p>
            <Button type="button" variant="outline" size="sm" onClick={hinzufuegen}>
              <Plus className="w-4 h-4 mr-1" />
              Weiteren Einsatz hinzufügen
            </Button>
          </fieldset>

          {summe.kilometer > 0 && (
            <div className="space-y-1 sm:w-1/3">
              <Label htmlFor="beleg-kmsatz">Vereinbart: € pro km</Label>
              <Input
                id="beleg-kmsatz"
                inputMode="decimal"
                value={kmSatzText}
                aria-invalid={kmSatzFehlt || undefined}
                aria-describedby={kmSatzFehlt ? "beleg-kmsatz-hinweis" : undefined}
                onChange={(e) => setKmSatzText(e.target.value)}
              />
              {kmSatzFehlt && (
                <p id="beleg-kmsatz-hinweis" className="text-xs text-destructive">
                  Bitte tragt den Satz pro km ein oder lasst die Kilometer leer.
                </p>
              )}
            </div>
          )}

          <div className="space-y-1">
            <Label htmlFor="beleg-bemerkung">Bemerkung (wahlweise)</Label>
            <Textarea
              id="beleg-bemerkung"
              value={bemerkung}
              onChange={(e) => setBemerkung(e.target.value)}
              className="min-h-[60px] text-sm"
            />
            <p className="text-xs text-muted-foreground">
              Steht nur auf dem Beleg, wenn ihr etwas eintragt. Wird nicht gespeichert.
            </p>
          </div>

          <div className="rounded-md bg-muted p-3 text-sm" data-testid="beleg-summe">
            <div>Stunden: {formatStunden(summe.stunden)}</div>
            {summe.kilometer > 0 && <div>Fahrtkosten: {formatEuro(summe.betragKilometer)}</div>}
            <div className="font-semibold">Summe: {formatEuro(summe.summe)}</div>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row">
            <Button type="button" disabled={!vollstaendig} onClick={() => void laden("stundennachweis")}>
              Stundennachweis als PDF
            </Button>
            <Button type="button" disabled={!vollstaendig} onClick={() => void laden("quittung")}>
              Quittung als PDF
            </Button>
          </div>
          {!vollstaendig && (
            <p className="text-xs text-muted-foreground" data-testid="beleg-unvollstaendig">
              {zeitGleich
                ? "Bitte prüft die Uhrzeiten: „von“ und „bis“ dürfen nicht gleich sein."
                : kmSatzFehlt
                  ? "Bitte tragt den Satz pro km ein oder lasst die Kilometer leer."
                  : "Bitte Datum, Uhrzeiten und Stundensatz eintragen."}
            </p>
          )}

          <div className="space-y-2 border-t border-border pt-3" data-testid="beleg-checkliste">
            <h3 className="text-sm font-medium">{BELEGE_CHECKLISTE_TITEL}</h3>
            <ul className="list-disc space-y-1 pl-5 text-sm">
              {BELEGE_CHECKLISTE.map((punkt) => (
                <li key={punkt}>{punkt}</li>
              ))}
            </ul>
            <p className="flex items-start gap-2 text-xs text-muted-foreground">
              <Info className="mt-0.5 h-3 w-3 shrink-0" />
              {BELEGE_HINWEIS_UNVERBINDLICH}
            </p>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default PflegekasseBelegeDialog;
