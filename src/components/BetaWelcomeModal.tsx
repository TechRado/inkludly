import { useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { ShieldCheck, FlaskConical, Sparkles, Lock } from "lucide-react";
import { motion } from "framer-motion";

const STORAGE_KEY = "inkludly_beta_welcome_seen";

interface BetaWelcomeModalProps {
  userId?: string;
}

export default function BetaWelcomeModal({ userId }: BetaWelcomeModalProps) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!userId) return;
    const seen = localStorage.getItem(`${STORAGE_KEY}_${userId}`);
    if (!seen) {
      const timer = setTimeout(() => setOpen(true), 600);
      return () => clearTimeout(timer);
    }
  }, [userId]);

  const handleClose = () => {
    setOpen(false);
    if (userId) {
      localStorage.setItem(`${STORAGE_KEY}_${userId}`, new Date().toISOString());
    }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) handleClose(); }}>
      <DialogContent className="sm:max-w-md rounded-2xl border-2 border-primary/10 bg-surface-raised p-0 overflow-hidden gap-0">
        {/* Hero strip */}
        <div className="relative bg-gradient-to-br from-rose-300 to-amber-200 px-6 pt-8 pb-6 text-center">
          <div className="absolute top-2 right-3">
            <Sparkles className="w-5 h-5 text-rose-600 opacity-60" />
          </div>
          <motion.div
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ delay: 0.1, type: "spring" }}
            className="mx-auto w-14 h-14 rounded-full bg-white/90 flex items-center justify-center shadow-lg mb-3"
          >
            <FlaskConical className="w-7 h-7 text-primary" />
          </motion.div>
          <h2 className="text-xl font-bold text-slate-800 tracking-tight">
            Willkommen in der Beta!
          </h2>
          <p className="text-sm text-slate-700/80 font-medium mt-1">
            Du bist einer der ersten Tester auf inkludly.
          </p>
        </div>

        {/* Body */}
        <div className="px-6 py-5 space-y-4">
          <DialogHeader className="sr-only">
            <DialogTitle>Beta-Willkommen</DialogTitle>
            <DialogDescription>Onboarding für Beta-Tester</DialogDescription>
          </DialogHeader>

          <div className="space-y-3">
            <div className="flex items-start gap-3 p-3 rounded-xl bg-info-muted border border-info/10">
              <Lock className="w-4 h-4 text-info shrink-0 mt-0.5" />
              <div>
                <p className="text-xs font-bold text-info-foreground">Datenschutz</p>
                <p className="text-xs text-muted-foreground leading-relaxed mt-0.5">
                  Deine Daten werden während der Testphase sicher gespeichert. Wir behandeln alle Angaben vertraulich — gemäß unserer Datenschutzerklärung.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3 p-3 rounded-xl bg-warning-muted border border-warning/10">
              <ShieldCheck className="w-4 h-4 text-warning shrink-0 mt-0.5" />
              <div>
                <p className="text-xs font-bold text-warning-foreground">Testphase</p>
                <p className="text-xs text-muted-foreground leading-relaxed mt-0.5">
                  inkludly befindet sich noch in der Entwicklung. Funktionen und Design können sich ändern. Wir freuen uns über dein Feedback!
                </p>
              </div>
            </div>
          </div>

          <Button
            onClick={handleClose}
            className="w-full rounded-xl font-bold bg-primary hover:bg-primary/90 text-primary-foreground"
          >
            Los geht&apos;s
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
