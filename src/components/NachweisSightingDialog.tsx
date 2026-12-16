import { useEffect, useMemo, useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Constants } from "@/integrations/supabase/types";
import { CARE_NEED_LABELS } from "@/lib/careNeedLabels";
import { QUALIFICATION_OPTIONS } from "@/lib/matchingCatalog";
import {
  ABSCHLUSS_STATUS_OPTIONS,
  NACHWEIS_ART_OPTIONS,
  TAETIGKEIT_OPTIONS,
  type NachweisOutcome,
  type NachweisSightingInput,
  type SightingNachweisKind,
} from "@/lib/nachweisSighting";
import {
  AUSWEIS_DATA_HINT,
  AUSWEIS_NAME_QUESTION,
  NACHWEIS_CONFIRM_INSUFFICIENT,
  NACHWEIS_CONFIRM_SEEN,
  NACHWEIS_DIALOG_BODY,
  NACHWEIS_DIALOG_TITLE,
  NACHWEIS_KIND_LABELS,
  NACHWEIS_OPEN_FILE,
  NACHWEIS_REASON_LABEL,
} from "@/lib/verificationCopy";

export type NachweisDialogValues = Omit<
  NachweisSightingInput,
  "sitterProfileId" | "documentId" | "today" | "recordedBy"
>;

const CARE_NEED_OPTIONS = (Constants.public.Enums.care_need_type as readonly string[])
  .map((key) => ({ key, label: CARE_NEED_LABELS[key] ?? key }))
  .sort((a, b) => a.label.localeCompare(b.label, "de"));

const fieldClass = "mt-1 w-full px-3 py-2 text-sm border border-border rounded-lg bg-background";

/**
 * Admin: Ausweis, Praxis- oder Ausbildungsnachweis einsehen (#77).
 * Ein Mensch füllt die Felder aus. Danach löscht der Aufrufer die Datei.
 */
export default function NachweisSightingDialog(props: {
  open: boolean;
  kind: SightingNachweisKind | null;
  sitterName: string;
  today: string;
  submitting: boolean;
  onOpenFile: () => void;
  onCancel: () => void;
  onSave: (values: NachweisDialogValues) => void;
}) {
  const { open, kind, today } = props;
  const [viewedOn, setViewedOn] = useState(today);
  const [nameMatches, setNameMatches] = useState<boolean | null>(null);
  const [taetigkeit, setTaetigkeit] = useState("");
  const [careNeeds, setCareNeeds] = useState<string[]>([]);
  const [needFilter, setNeedFilter] = useState("");
  const [startedMonth, setStartedMonth] = useState("");
  const [endedMonth, setEndedMonth] = useState("");
  const [ongoing, setOngoing] = useState(false);
  const [nachweisArt, setNachweisArt] = useState("");
  const [abschluss, setAbschluss] = useState("");
  const [abschlussStatus, setAbschlussStatus] = useState("");
  const [reason, setReason] = useState("");

  useEffect(() => {
    if (!open) return;
    setViewedOn(today);
    setNameMatches(null);
    setTaetigkeit("");
    setCareNeeds([]);
    setNeedFilter("");
    setStartedMonth("");
    setEndedMonth("");
    setOngoing(false);
    setNachweisArt("");
    setAbschluss("");
    setAbschlussStatus("");
    setReason("");
  }, [open, kind, today]);

  const visibleNeeds = useMemo(() => {
    const q = needFilter.trim().toLowerCase();
    if (!q) return CARE_NEED_OPTIONS;
    return CARE_NEED_OPTIONS.filter((o) => o.label.toLowerCase().includes(q) || careNeeds.includes(o.key));
  }, [needFilter, careNeeds]);

  if (!kind) return null;

  const submit = (outcome: NachweisOutcome) => {
    props.onSave({
      kind,
      outcome,
      viewedOn,
      reason,
      nameMatches,
      taetigkeit,
      careNeeds,
      startedMonth,
      endedMonth,
      ongoing,
      nachweisArt,
      abschluss,
      abschlussStatus,
    });
  };

  const toggleNeed = (key: string) =>
    setCareNeeds((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next) props.onCancel(); }}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {NACHWEIS_DIALOG_TITLE}: {NACHWEIS_KIND_LABELS[kind]}
          </DialogTitle>
          <DialogDescription>
            {props.sitterName}. {NACHWEIS_DIALOG_BODY}
          </DialogDescription>
        </DialogHeader>

        <Button type="button" variant="outline" size="sm" onClick={props.onOpenFile}>
          {NACHWEIS_OPEN_FILE}
        </Button>

        <label className="block text-sm">
          Eingesehen am
          <input type="date" max={today} value={viewedOn} onChange={(e) => setViewedOn(e.target.value)} className={fieldClass} />
        </label>

        {kind === "ausweis" && (
          <fieldset className="space-y-2 text-sm">
            <legend className="font-medium">{AUSWEIS_NAME_QUESTION}</legend>
            <div className="flex gap-4">
              <label className="flex items-center gap-2">
                <input type="radio" name="name-matches" checked={nameMatches === true} onChange={() => setNameMatches(true)} />
                Ja
              </label>
              <label className="flex items-center gap-2">
                <input type="radio" name="name-matches" checked={nameMatches === false} onChange={() => setNameMatches(false)} />
                Nein
              </label>
            </div>
            <p className="text-xs text-muted-foreground">{AUSWEIS_DATA_HINT}</p>
          </fieldset>
        )}

        {kind === "praxis" && (
          <div className="space-y-3 text-sm">
            <label className="block">
              Tätigkeit
              <select value={taetigkeit} onChange={(e) => setTaetigkeit(e.target.value)} className={fieldClass}>
                <option value="">Bitte wählen</option>
                {TAETIGKEIT_OPTIONS.map((o) => <option key={o.key} value={o.key}>{o.label}</option>)}
              </select>
            </label>
            <fieldset>
              <legend className="font-medium">Bedarfe der betreuten Kinder ({careNeeds.length})</legend>
              <input
                type="search"
                placeholder="Bedarf suchen"
                value={needFilter}
                onChange={(e) => setNeedFilter(e.target.value)}
                className={fieldClass}
                aria-label="Bedarf suchen"
              />
              <div className="mt-2 max-h-40 overflow-y-auto rounded-lg border border-border p-2 space-y-1">
                {visibleNeeds.map((o) => (
                  <label key={o.key} className="flex items-center gap-2">
                    <input type="checkbox" checked={careNeeds.includes(o.key)} onChange={() => toggleNeed(o.key)} />
                    {o.label}
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                Von (Monat/Jahr)
                <input type="month" value={startedMonth} onChange={(e) => setStartedMonth(e.target.value)} className={fieldClass} />
              </label>
              <label className="block">
                Bis (Monat/Jahr)
                <input
                  type="month"
                  value={endedMonth}
                  disabled={ongoing}
                  onChange={(e) => setEndedMonth(e.target.value)}
                  className={fieldClass}
                />
              </label>
            </div>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={ongoing} onChange={(e) => setOngoing(e.target.checked)} />
              Laufend
            </label>
            <label className="block">
              Art des Nachweises
              <select value={nachweisArt} onChange={(e) => setNachweisArt(e.target.value)} className={fieldClass}>
                <option value="">Bitte wählen</option>
                {NACHWEIS_ART_OPTIONS.map((o) => <option key={o.key} value={o.key}>{o.label}</option>)}
              </select>
            </label>
          </div>
        )}

        {kind === "ausbildung" && (
          <div className="space-y-3 text-sm">
            <label className="block">
              Abschluss
              <select value={abschluss} onChange={(e) => setAbschluss(e.target.value)} className={fieldClass}>
                <option value="">Bitte wählen</option>
                {QUALIFICATION_OPTIONS.map((o) => <option key={o.key} value={o.key}>{o.label}</option>)}
              </select>
            </label>
            <label className="block">
              Stand
              <select value={abschlussStatus} onChange={(e) => setAbschlussStatus(e.target.value)} className={fieldClass}>
                <option value="">Bitte wählen</option>
                {ABSCHLUSS_STATUS_OPTIONS.map((o) => <option key={o.key} value={o.key}>{o.label}</option>)}
              </select>
            </label>
          </div>
        )}

        <label className="block text-sm">
          {NACHWEIS_REASON_LABEL}
          <Textarea
            value={reason}
            maxLength={500}
            rows={2}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Nur bei „Nicht ausreichend“"
          />
        </label>

        <DialogFooter className="gap-2 sm:gap-0">
          <Button variant="outline" onClick={props.onCancel}>Abbrechen</Button>
          <Button
            variant="outline"
            className="text-rose-700"
            disabled={props.submitting}
            onClick={() => submit("nicht_ausreichend")}
          >
            {NACHWEIS_CONFIRM_INSUFFICIENT}
          </Button>
          <Button disabled={props.submitting} onClick={() => submit("eingesehen")}>
            {props.submitting && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
            {NACHWEIS_CONFIRM_SEEN}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
