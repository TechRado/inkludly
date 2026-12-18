import { useCallback, useEffect, useState } from "react";
import KennenlernenKarte from "@/components/KennenlernenKarte";
import { kennenlernenSchritt, ladeMeineKennenlernen, type Kennenlernen } from "@/lib/kennenlernen";

/**
 * #81: Sitter sehen hier alle offenen Kennenlernen (Anfrage, Termin, "Passt es?").
 * Abgeschlossene (passt, passt nicht) und abgesagte werden nicht mehr gezeigt.
 */
export default function KennenlernenListe() {
  const [eintraege, setEintraege] = useState<Kennenlernen[]>([]);

  const laden = useCallback(async () => {
    try {
      const alle = await ladeMeineKennenlernen();
      setEintraege(
        alle.filter(
          (k) =>
            k.meine_seite === "sitter" &&
            !["anfragen", "passt", "passt_nicht"].includes(kennenlernenSchritt(k)),
        ),
      );
    } catch (err) {
      // Vor dem Einspielen der Migration gibt es die Funktion noch nicht: dann nichts zeigen.
      console.error("[Kennenlernen] laden", (err as { code?: string })?.code ?? "unknown");
      setEintraege([]);
    }
  }, []);

  useEffect(() => {
    laden();
  }, [laden]);

  if (eintraege.length === 0) return null;

  return (
    <div className="space-y-2" data-testid="kennenlernen-liste">
      {eintraege.map((k) => (
        <KennenlernenKarte key={k.id} eintrag={k} onChanged={laden} />
      ))}
    </div>
  );
}
