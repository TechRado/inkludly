import { useEffect, useState, type ReactNode } from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

interface FounderNoteProps {
  /** Wenn gesetzt, wird ein Schließen-Button angezeigt und der Zustand in localStorage gemerkt. */
  storageKey?: string;
  /** Optionaler Slot unter dem Pionier-Badge (z. B. Feedback-Button). */
  footer?: ReactNode;
  className?: string;
}

/**
 * Persönliche Founder-Note von Alex.
 * Erscheint auf Landing-Page und in den Dashboards (Eltern + Sitter).
 */
export const FounderNote = ({ storageKey, footer, className }: FounderNoteProps) => {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    if (!storageKey) return;
    if (typeof window === "undefined") return;
    if (localStorage.getItem(storageKey) === "true") setVisible(false);
  }, [storageKey]);

  const handleDismiss = () => {
    setVisible(false);
    if (storageKey) localStorage.setItem(storageKey, "true");
  };

  if (!visible) return null;

  return (
    <div className={cn("relative w-full rounded-lg border border-border bg-card", className)}>
      {storageKey && (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={handleDismiss}
          aria-label="Hinweis schließen"
          className="absolute right-2 top-2"
        >
          <X aria-hidden="true" />
        </Button>
      )}

      <div className="p-5 md:p-6">
        <p className="text-label text-muted-foreground">Hi, ich bin Alex</p>
        <h3 className="mt-1 font-sans text-h3 text-foreground">Von mir für euch</h3>
        <div className="mt-4 max-w-measure space-y-3 text-body text-foreground">
          <p>
            Ich bin kein professioneller Entwickler. Ich bin einfach ein Papa, der für sein
            Kind eine Lösung gesucht hat, die es so noch nicht gab. Deshalb habe ich
            inkludly gebaut.
          </p>
          <p>
            Wir stehen ganz am Anfang. Die Plattform wächst noch, und ich brauche eure Hilfe
            und Geduld, um diesen Ort für unsere Community wirklich wertvoll zu machen.
          </p>
        </div>
        {footer && <div className="mt-5">{footer}</div>}
        <p className="mt-6 font-display text-h3 text-foreground">Alex</p>
      </div>
    </div>
  );
};

export default FounderNote;
