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
  /** "eltern": Alex' eigener Text für Familien (18.12.2026). Standard: allgemeine Fassung. */
  variant?: "allgemein" | "eltern";
}

/**
 * Persönliche Founder-Note von Alex.
 * Erscheint auf Landing-Page und in den Dashboards (Eltern + Sitter).
 */
export const FounderNote = ({ storageKey, footer, className, variant = "allgemein" }: FounderNoteProps) => {
  const isEltern = variant === "eltern";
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
              <X className="w-3.5 h-3.5 text-slate-500" />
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
                  {isEltern ? "Von mir für dich" : "Von mir für euch"}
                </h3>
                <p className="text-rose-500 text-xs md:text-sm font-semibold">
                  {isEltern ? "Pflegender Papa und Gründer" : "Hi, ich bin Alex"}
                </p>
              </div>
            </div>

            {/* Botschaft */}
            {isEltern ? (
              <div className="space-y-3 text-[15px] text-slate-700 leading-relaxed">
                <p>
                  Ich bin Alex, pflegender Papa eines wundervollen nonverbalen autistischen Kindes.
                </p>
                <p>
                  Wir Eltern tragen schon so viel. inkludly soll uns helfen, auch mal eine Pause zu
                  bekommen.
                </p>
                <p>
                  Hier findest du Menschen, die wirklich zu <em className="font-semibold not-italic text-slate-900">deinem</em> Kind
                  passen. Damit du deine Auszeit entspannt und sorgenfrei genießen kannst.
                </p>
              </div>
            ) : (
              <div className="space-y-3 text-sm text-slate-600 leading-relaxed">
                <p>
                  Ich bin kein professioneller Entwickler. Ich bin einfach ein Papa, der für sein
                  Kind lange nach passender Betreuung gesucht hat. Deshalb habe ich inkludly gebaut.
                </p>
                <p>
                  Wir stehen ganz am Anfang. Die Plattform wächst noch, und ich brauche eure Hilfe
                  und Geduld, um diesen Ort für unsere Community wirklich wertvoll zu machen.
                </p>
              </div>
            )}

            {footer && <div className="mt-5">{footer}</div>}

            {/* Handschriftliche Signatur */}

            <div className="mt-6 flex flex-col items-start">
              <p className="text-slate-500 text-xs uppercase tracking-widest font-semibold mb-1">
                Danke für dein Vertrauen
              </p>
              <p className="font-display text-[2.25rem] sm:text-[2.5rem] md:text-[2.75rem] leading-none text-rose-500/90 font-semibold -ml-0.5">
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
