import { useState } from "react";
import {
  Landmark,
  ExternalLink,
  CheckCircle2,
  Mail,
  ShieldCheck,
  ArrowRight,
  ChevronDown,
} from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { cn } from "@/lib/utils";

const DRV_PORTAL_V0060_URL =
  "https://www.eservice-drv.de/eantrag/hinweis-ohne-karte-direkt.seam?formular=v0060";
const DRV_ZUGANG_URL = "https://www.deutsche-rentenversicherung.de/online-dienste";
const DRV_POSTANSCHRIFT_URL =
  "https://www.deutsche-rentenversicherung.de/DRV/DE/Beratung-und-Kontakt/Adressen/adressen_node.html";

const CHECKLIST: { id: number; label: string }[] = [
  { id: 1, label: "V0060-PDF heruntergeladen und auf Richtigkeit geprüft" },
  { id: 2, label: "Anschreiben an Pflegekasse separat verschickt oder vorbereitet" },
  {
    id: 3,
    label: "Online-Ausweisfunktion (eID), ELSTER-Zertifikat ODER DRV-Zugangsdaten bereit",
  },
  { id: 4, label: "AusweisApp geöffnet (falls eID) – Smartphone mit NFC oder Kartenlesegerät" },
  { id: 5, label: "Pflegegrad-Bescheid der Pflegekasse griffbereit" },
];

const STEPS: { title: string; body: React.ReactNode }[] = [
  {
    title: "Portal öffnen",
    body: (
      <a
        href={DRV_PORTAL_V0060_URL}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="DRV-Online-Portal öffnen (öffnet in neuem Tab)"
        className="inline-flex items-center gap-1.5 px-3 py-1.5 mt-1.5
          rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black
          transition-colors"
      >
        DRV-Online-Portal öffnen
        <ExternalLink className="w-3 h-3" strokeWidth={2.5} />
      </a>
    ),
  },
  {
    title: "Login wählen",
    body: (
      <p className="text-[11px] text-slate-500 leading-snug mt-1">
        eID (Personalausweis), ELSTER-Zertifikat oder DRV-Zugangsdaten.{" "}
        <a
          href={DRV_ZUGANG_URL}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="DRV-Zugangsdaten beantragen (öffnet in neuem Tab)"
          className="font-black text-emerald-700 underline"
        >
          Noch keine Zugangsdaten? →
        </a>
      </p>
    ),
  },
  {
    title: "Formular V0060 auswählen",
    body: (
      <p className="text-[11px] text-slate-500 leading-snug mt-1">
        „Antrag auf Beiträge zur Rentenversicherung für Pflegepersonen"
      </p>
    ),
  },
  {
    title: "Daten aus dem PDF übertragen",
    body: (
      <p className="text-[11px] text-slate-500 leading-snug mt-1">
        Felder identisch zum vorausgefüllten PDF übernehmen — vor allem{" "}
        <strong>RV-Nummer</strong>, <strong>Pflegegrad</strong> und{" "}
        <strong>Pflegebeginn</strong>.
      </p>
    ),
  },
  {
    title: "Absenden & Eingangsbestätigung speichern",
    body: (
      <p className="text-[11px] text-slate-500 leading-snug mt-1">
        PDF-Quittung herunterladen und sicher ablegen. Bearbeitungszeit der DRV: 4–8 Wochen.
      </p>
    ),
  },
];

interface Props {
  defaultOpen?: boolean;
  highlight?: boolean;
}

export default function DrvPortalGuide({ defaultOpen = false, highlight = false }: Props) {
  const [open, setOpen] = useState(defaultOpen);
  const [checked, setChecked] = useState<Record<number, boolean>>({});

  const toggleCheck = (id: number) =>
    setChecked((prev) => ({ ...prev, [id]: !prev[id] }));

  const checkedCount = Object.values(checked).filter(Boolean).length;
  const allChecked = checkedCount === CHECKLIST.length;

  return (
    <div
      className={cn(
        "rounded-[2rem] border-2 bg-white transition-all",
        highlight ? "border-emerald-300 shadow-md shadow-emerald-100" : "border-slate-100",
      )}
    >
      <Collapsible open={open} onOpenChange={setOpen}>
        <CollapsibleTrigger
          className="w-full p-5 flex items-center gap-3 text-left"
          aria-label="Schritt-für-Schritt-Leitfaden für die Online-Einreichung"
        >
          <div
            className="w-11 h-11 rounded-2xl bg-emerald-50 flex items-center
              justify-center shrink-0"
          >
            <Landmark className="w-5 h-5 text-emerald-600" strokeWidth={2.5} />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-black text-slate-800 leading-tight">
              So reichst du das V0060 online ein
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">
              3 Minuten, komplett digital · 5 Schritte
            </p>
          </div>
          <ChevronDown
            className={cn(
              "w-5 h-5 text-slate-400 shrink-0 transition-transform",
              open && "rotate-180",
            )}
            strokeWidth={2.5}
          />
        </CollapsibleTrigger>

        <CollapsibleContent className="overflow-hidden data-[state=open]:animate-collapsible-down data-[state=closed]:animate-collapsible-up">
          <div className="px-5 pb-5 space-y-5">
            {/* Vorbereitungs-Checkliste */}
            <div className="rounded-2xl bg-slate-50 border border-slate-100 p-4">
              <div className="flex items-center justify-between mb-3">
                <p className="text-[10px] font-black uppercase text-slate-500 tracking-widest">
                  Vorbereitung
                </p>
                <span
                  className={cn(
                    "text-[10px] font-black px-2 py-0.5 rounded-full",
                    allChecked
                      ? "bg-emerald-100 text-emerald-700"
                      : "bg-white text-slate-500",
                  )}
                >
                  {checkedCount} / {CHECKLIST.length}
                </span>
              </div>
              <ul className="space-y-2.5">
                {CHECKLIST.map((item) => {
                  const id = `drv-check-${item.id}`;
                  const isChecked = !!checked[item.id];
                  return (
                    <li key={item.id} className="flex items-start gap-2.5">
                      <Checkbox
                        id={id}
                        checked={isChecked}
                        onCheckedChange={() => toggleCheck(item.id)}
                        className="mt-0.5"
                      />
                      <label
                        htmlFor={id}
                        className={cn(
                          "text-[12px] leading-snug cursor-pointer flex-1",
                          isChecked ? "text-slate-400 line-through" : "text-slate-700",
                        )}
                      >
                        {item.label}
                      </label>
                    </li>
                  );
                })}
              </ul>
            </div>

            {/* Schritt-für-Schritt */}
            <div>
              <p className="text-[10px] font-black uppercase text-slate-500 tracking-widest mb-3">
                Schritt für Schritt
              </p>
              <ol className="space-y-3">
                {STEPS.map((step, idx) => (
                  <li key={idx} className="flex gap-3">
                    <div className="flex flex-col items-center shrink-0">
                      <div
                        className="w-7 h-7 rounded-xl bg-emerald-100 text-emerald-700
                          flex items-center justify-center text-xs font-black"
                      >
                        {idx + 1}
                      </div>
                      {idx < STEPS.length - 1 && (
                        <div className="w-0.5 flex-1 bg-slate-100 mt-1" aria-hidden />
                      )}
                    </div>
                    <div className="flex-1 min-w-0 pb-2">
                      <p className="text-sm font-black text-slate-800 leading-tight">
                        {step.title}
                      </p>
                      {step.body}
                    </div>
                  </li>
                ))}
              </ol>
            </div>

            {/* Alternative: Post */}
            <div className="rounded-2xl bg-amber-50 border border-amber-100 p-4 flex items-start gap-3">
              <Mail className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" strokeWidth={2.5} />
              <div className="min-w-0">
                <p className="text-xs font-black text-amber-900 leading-tight">
                  Lieber per Post?
                </p>
                <p className="text-[11px] text-amber-800 leading-snug mt-1">
                  V0060 ausdrucken, unterschreiben und an die zuständige
                  DRV-Regionalstelle schicken.{" "}
                  <a
                    href={DRV_POSTANSCHRIFT_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="DRV-Postanschriften finden (öffnet in neuem Tab)"
                    className="font-black underline inline-flex items-center gap-0.5"
                  >
                    Postanschrift finden
                    <ArrowRight className="w-3 h-3" strokeWidth={2.5} />
                  </a>
                </p>
              </div>
            </div>

            {/* Trust-Hinweis */}
            <div className="flex items-start gap-2 px-1">
              <ShieldCheck className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" strokeWidth={2.5} />
              <p className="text-[10px] text-slate-400 leading-snug">
                inkludly speichert deinen Online-Login nicht — du authentifizierst
                dich direkt bei der DRV.
              </p>
            </div>
          </div>
        </CollapsibleContent>
      </Collapsible>

      {/* Kompakter Hinweis wenn collapsed */}
      {!open && (
        <button
          onClick={() => setOpen(true)}
          className="w-full px-5 pb-4 -mt-2 flex items-center gap-1.5 text-[11px]
            font-black text-emerald-700 hover:text-emerald-800 transition-colors"
        >
          <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={2.5} />
          Leitfaden anzeigen
          <ArrowRight className="w-3 h-3" strokeWidth={2.5} />
        </button>
      )}
    </div>
  );
}
