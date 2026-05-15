import { useEffect, useState, type ReactNode } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Heart, X } from "lucide-react";
import { cn } from "@/lib/utils";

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

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, height: 0 }}
          transition={{ duration: 0.4 }}
          className={cn(
            "relative w-full bg-white rounded-3xl shadow-lg shadow-amber-900/5 border border-rose-100 overflow-hidden",
            className,
          )}
        >
          {/* Akzent-Header */}
          <div className="h-2 bg-gradient-to-r from-amber-200 via-rose-300 to-amber-200" />

          {storageKey && (
            <button
              onClick={handleDismiss}
              aria-label="Hinweis schließen"
              className="absolute top-5 right-4 w-7 h-7 rounded-full bg-white/80 hover:bg-rose-50 flex items-center justify-center transition-colors z-10"
            >
              <X className="w-3.5 h-3.5 text-slate-400" />
            </button>
          )}

          <div className="p-6 md:p-7">
            {/* Founder Intro */}
            <div className="flex items-center gap-3 mb-5">
              <div className="w-11 h-11 rounded-full bg-rose-100 flex items-center justify-center shrink-0">
                <Heart className="w-5 h-5 text-rose-500" strokeWidth={1.75} />
              </div>
              <div>
                <h3 className="font-heading text-base md:text-lg font-bold text-slate-900 leading-tight">
                  Von mir für euch
                </h3>
                <p className="text-rose-500 text-xs md:text-sm font-semibold">
                  Hi, ich bin Alex
                </p>
              </div>
            </div>

            {/* Botschaft */}
            <div className="space-y-3 text-sm text-slate-600 leading-relaxed">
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

            {/* Pionier-Badge */}
            <div className="mt-5 p-4 bg-amber-50 rounded-2xl border border-amber-100 flex items-start gap-3">
              <div className="mt-1.5 shrink-0">
                <div className="w-2.5 h-2.5 rounded-full bg-amber-400 animate-pulse" />
              </div>
              <div>
                <p className="text-amber-900 font-bold text-sm">Pionier-Familien kostenlos</p>
                <p className="text-amber-800/80 text-xs mt-0.5 leading-relaxed">
                  Danke, dass ihr von Anfang an dabei seid. Für euch bleibt die Nutzung
                  dauerhaft kostenfrei.
                </p>
              </div>
            </div>

            {footer && <div className="mt-5">{footer}</div>}

            {/* Handschriftliche Signatur */}
            <div className="mt-6 flex flex-col items-start">
              <p className="text-slate-400 text-[10px] uppercase tracking-widest font-semibold mb-0.5">
                Danke für dein Vertrauen
              </p>
              <p
                className="text-3xl text-rose-500/90 leading-none"
                style={{ fontFamily: "'Caveat', cursive" }}
              >
                Alex
              </p>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default FounderNote;
