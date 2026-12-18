import { useState } from "react";
import { CalendarHeart, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import {
  KENNENLERNEN_FRAGE,
  KENNENLERNEN_HINWEIS,
  KENNENLERNEN_PASST_NICHT,
  KENNENLERNEN_PFLICHT_ELTERN,
  kennenlernenAnfragen,
  kennenlernenAntworten,
  kennenlernenPasst,
  kennenlernenSchritt,
  terminText,
  type Kennenlernen,
} from "@/lib/kennenlernen";

/**
 * #81: Eine Karte für alle Schritte des Kennenlernens. Eltern sehen sie auf der
 * Sitter-Seite, Sitter in ihrem Dashboard. Eltern lesen "ihr/euch", Sitter "du".
 */
interface Props {
  eintrag: Kennenlernen | null;
  /** Nur für Eltern ohne Eintrag: wen sie anfragen. */
  sitterProfileId?: string;
  /** Name der anderen Seite, falls der Eintrag noch fehlt. */
  name?: string;
  onChanged: () => void;
}

function zuIso(local: string): string | null {
  if (!local) return null;
  const d = new Date(local);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

export default function KennenlernenKarte({ eintrag, sitterProfileId, name, onChanged }: Props) {
  const [termin, setTermin] = useState("");
  const [busy, setBusy] = useState(false);
  const [gegenvorschlag, setGegenvorschlag] = useState(false);

  const schritt = kennenlernenSchritt(eintrag);
  const eltern = (eintrag?.meine_seite ?? "eltern") === "eltern";
  const wer = eintrag?.gegenueber_name || name || (eltern ? "Der Sitter" : "Die Familie");

  const ausfuehren = async (aktion: () => Promise<void>, ok: string) => {
    setBusy(true);
    try {
      await aktion();
      toast.success(ok);
      setTermin("");
      setGegenvorschlag(false);
      onChanged();
    } catch (err) {
      // Nur der Code, keine Inhalte.
      console.error("[Kennenlernen]", (err as { code?: string })?.code ?? "unknown");
      toast.error("Das hat nicht geklappt. Bitte versuch es noch einmal.");
    } finally {
      setBusy(false);
    }
  };

  const terminFeld = (id: string) => (
    <div className="space-y-1">
      <Label htmlFor={id} className="text-xs">
        Termin
      </Label>
      <Input
        id={id}
        type="datetime-local"
        value={termin}
        onChange={(e) => setTermin(e.target.value)}
        className="h-9"
      />
    </div>
  );

  const anfragen = () => {
    const iso = zuIso(termin);
    if (!iso || !sitterProfileId) return;
    ausfuehren(() => kennenlernenAnfragen(sitterProfileId, iso), "Kennenlernen angefragt.");
  };

  const andererTermin = () => {
    const iso = zuIso(termin);
    if (!iso || !eintrag) return;
    ausfuehren(() => kennenlernenAntworten(eintrag.id, "anderer_termin", iso), "Neuer Termin vorgeschlagen.");
  };

  let inhalt: JSX.Element | null = null;

  switch (schritt) {
    case "anfragen":
      inhalt = (
        <>
          <p className="text-sm">{KENNENLERNEN_PFLICHT_ELTERN}</p>
          {terminFeld("kennenlernen-termin")}
          <Button onClick={anfragen} disabled={busy || !termin || !sitterProfileId} className="w-full">
            {busy && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
            Kennenlernen anfragen
          </Button>
        </>
      );
      break;
    case "warten_auf_antwort":
      inhalt = (
        <>
          <p className="text-sm">
            {eltern ? "Euer Vorschlag" : "Dein Vorschlag"}: {terminText(eintrag!.termin)}. {wer} antwortet noch.
          </p>
          <Button
            variant="outline"
            size="sm"
            disabled={busy}
            onClick={() => ausfuehren(() => kennenlernenAntworten(eintrag!.id, "absagen"), "Abgesagt.")}
          >
            Absagen
          </Button>
        </>
      );
      break;
    case "antworten":
      inhalt = (
        <>
          <p className="text-sm">
            {wer} schlägt vor: {terminText(eintrag!.termin)}.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              disabled={busy}
              onClick={() => ausfuehren(() => kennenlernenAntworten(eintrag!.id, "annehmen"), "Termin steht.")}
            >
              Annehmen
            </Button>
            <Button size="sm" variant="outline" disabled={busy} onClick={() => setGegenvorschlag((v) => !v)}>
              Anderen Termin vorschlagen
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={busy}
              onClick={() => ausfuehren(() => kennenlernenAntworten(eintrag!.id, "absagen"), "Abgesagt.")}
            >
              Absagen
            </Button>
          </div>
          {gegenvorschlag && (
            <div className="space-y-2">
              {terminFeld("kennenlernen-gegenvorschlag")}
              <Button size="sm" onClick={andererTermin} disabled={busy || !termin}>
                Vorschlag senden
              </Button>
            </div>
          )}
        </>
      );
      break;
    case "termin_steht":
      inhalt = (
        <>
          <p className="text-sm">
            Termin steht: {terminText(eintrag!.termin)} mit {wer}.
          </p>
          <Button
            variant="outline"
            size="sm"
            disabled={busy}
            onClick={() => ausfuehren(() => kennenlernenAntworten(eintrag!.id, "absagen"), "Abgesagt.")}
          >
            Absagen
          </Button>
        </>
      );
      break;
    case "passt_es":
      inhalt = (
        <>
          <p className="text-sm font-semibold">{KENNENLERNEN_FRAGE}</p>
          <p className="text-xs text-muted-foreground">
            {eltern
              ? "Eure Antwort sieht die andere Seite nicht. Ein Nein braucht keine Begründung."
              : "Deine Antwort sieht die Familie nicht. Ein Nein braucht keine Begründung."}
          </p>
          <div className="flex gap-2">
            <Button
              size="sm"
              disabled={busy}
              onClick={() => ausfuehren(() => kennenlernenPasst(eintrag!.id, true), "Danke für die Antwort.")}
            >
              Ja
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={busy}
              onClick={() => ausfuehren(() => kennenlernenPasst(eintrag!.id, false), "Danke für die Antwort.")}
            >
              Nein
            </Button>
          </div>
        </>
      );
      break;
    case "warten_auf_andere":
      inhalt = <p className="text-sm">Danke. Die Antwort von {wer} fehlt noch.</p>;
      break;
    case "passt_nicht":
      inhalt = <p className="text-sm">{KENNENLERNEN_PASST_NICHT}</p>;
      break;
    case "passt":
      inhalt = (
        <p className="text-sm">
          {eltern ? "Ihr habt euch kennengelernt. Ihr könnt jetzt einen Einsatz anfragen." : "Ihr habt euch kennengelernt."}
        </p>
      );
      break;
  }

  return (
    <section
      className="bg-card rounded-card border border-border p-4 space-y-3"
      aria-label="Kennenlernen"
      data-testid="kennenlernen-karte"
    >
      <h2 className="font-bold text-sm flex items-center gap-2">
        <CalendarHeart className="w-4 h-4 text-primary" aria-hidden="true" /> Kennenlernen
      </h2>
      <p className="text-xs text-muted-foreground">{KENNENLERNEN_HINWEIS}</p>
      {inhalt}
    </section>
  );
}
