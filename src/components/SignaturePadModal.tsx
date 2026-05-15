import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import SignaturePad from "@/components/SignaturePad";

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  initialValue?: string | null;
  onSave: (base64: string) => void | Promise<void>;
}

/** Modal-Wrapper um den existierenden SignaturePad. */
export default function SignaturePadModal({ open, onOpenChange, initialValue, onSave }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="font-heading text-xl">✍️ Unterschrift zeichnen</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <p className="text-sm text-slate-600 leading-relaxed">
            Zeichne deine Unterschrift mit Maus oder Touch. Sie wird AES-256 verschlüsselt
            gespeichert und automatisch in jede Pflegekassen-Abrechnung eingefügt.
          </p>
          <SignaturePad
            initialValue={initialValue}
            onSave={async (b64) => {
              await onSave(b64);
              onOpenChange(false);
            }}
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}
