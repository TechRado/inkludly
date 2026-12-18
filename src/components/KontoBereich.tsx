import { useState } from "react";
import { Download, Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { exportDateiname, sammleEigeneDaten } from "@/lib/datenExport";

const WORT = "LÖSCHEN";

/** F7: eigene Daten herunterladen und Konto selbst löschen. */
const KontoBereich = () => {
  const { user, signOut } = useAuth();
  const [exportLaeuft, setExportLaeuft] = useState(false);
  const [dialog, setDialog] = useState(false);
  const [eingabe, setEingabe] = useState("");
  const [loeschtGerade, setLoeschtGerade] = useState(false);

  if (!user) return null;

  const herunterladen = async () => {
    setExportLaeuft(true);
    try {
      const exportDaten = await sammleEigeneDaten(supabase, user.id);
      const blob = new Blob([JSON.stringify(exportDaten, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = exportDateiname();
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      toast.error("Der Export hat nicht geklappt. Bitte versuche es noch einmal.");
    } finally {
      setExportLaeuft(false);
    }
  };

  const loeschen = async () => {
    setLoeschtGerade(true);
    const { error } = await supabase.functions.invoke("delete-own-account", { body: { bestaetigung: eingabe } });
    if (error) {
      setLoeschtGerade(false);
      toast.error("Das Konto konnte nicht gelöscht werden. Bitte schreib uns an datenschutz@inkludly.de.");
      return;
    }
    toast.success("Dein Konto und deine Daten sind gelöscht.");
    await signOut();
    window.location.assign("/");
  };

  return (
    <div className="rounded-card border border-border bg-card p-4 space-y-3">
      <h2 className="font-bold text-sm text-foreground">Deine Daten und dein Konto</h2>
      <Button variant="outline" className="w-full rounded-2xl" onClick={herunterladen} disabled={exportLaeuft}>
        {exportLaeuft ? (
          <Loader2 className="w-4 h-4 mr-2 animate-spin" aria-hidden="true" />
        ) : (
          <Download className="w-4 h-4 mr-2" aria-hidden="true" />
        )}
        Meine Daten herunterladen
      </Button>
      <Button
        variant="ghost"
        className="w-full rounded-2xl text-rose-600 hover:text-rose-700 hover:bg-rose-50"
        onClick={() => setDialog(true)}
      >
        <Trash2 className="w-4 h-4 mr-2" aria-hidden="true" />
        Konto löschen
      </Button>
      <AlertDialog open={dialog} onOpenChange={(o) => { setDialog(o); if (!o) setEingabe(""); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Konto endgültig löschen?</AlertDialogTitle>
            <AlertDialogDescription>
              Wir löschen dein Profil, Kinderprofile, Buchungen, Gespräche, Nachweise und hochgeladene Dateien. Das
              lässt sich nicht rückgängig machen. Lade vorher deine Daten herunter, wenn du sie behalten willst.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <label className="text-sm font-medium" htmlFor="konto-loeschen-wort">
            Tippe {WORT} zur Bestätigung
          </label>
          <Input
            id="konto-loeschen-wort"
            value={eingabe}
            onChange={(e) => setEingabe(e.target.value)}
            autoComplete="off"
          />
          <AlertDialogFooter>
            <AlertDialogCancel disabled={loeschtGerade}>Abbrechen</AlertDialogCancel>
            <Button
              onClick={loeschen}
              disabled={eingabe.trim().toLocaleUpperCase("de-DE") !== WORT || loeschtGerade}
              className="bg-rose-600 hover:bg-rose-700"
            >
              {loeschtGerade && <Loader2 className="w-4 h-4 mr-2 animate-spin" aria-hidden="true" />}
              Endgültig löschen
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default KontoBereich;
