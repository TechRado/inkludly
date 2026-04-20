import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Brain, BookOpen, Accessibility, Stethoscope, Eye, ShieldCheck } from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

export type CareNeedType =
  | "autismus_spektrum" | "adhs_ads" | "sozial_emotionale_stoerungen"
  | "fasd" | "tourette" | "bindungsstoerung"
  | "trisomie_21" | "geistige_behinderung" | "globale_entwicklungsverzoegerung" | "lernbehinderungen"
  | "cerebralparese" | "rollstuhl_nutzer" | "spina_bifida" | "fehlbildungen_dysmelien" | "muskelerkrankungen"
  | "epilepsie" | "diabetes_typ1" | "chronische_erkrankungen" | "schwere_allergien"
  | "hoerschaedigung_gehoerlosigkeit" | "sehbehinderung_blindheit" | "unterstuetzte_kommunikation";

export type CareNeedCategory =
  | "neurodivergenz" | "kognition_entwicklung" | "koerper_mobilitaet"
  | "medizinische_begleitung" | "sinne_kommunikation";

export interface CareNeedItem {
  need_type: CareNeedType;
  label: string;
  category: CareNeedCategory;
}

const CATEGORY_META: { key: CareNeedCategory; label: string; icon: typeof Brain }[] = [
  { key: "neurodivergenz", label: "Neurodivergenz", icon: Brain },
  { key: "kognition_entwicklung", label: "Kognition & Entwicklung", icon: BookOpen },
  { key: "koerper_mobilitaet", label: "Körper & Mobilität", icon: Accessibility },
  { key: "medizinische_begleitung", label: "Medizinische Begleitung", icon: Stethoscope },
  { key: "sinne_kommunikation", label: "Sinne & Kommunikation", icon: Eye },
];

export const CARE_NEEDS_CATALOG: CareNeedItem[] = [
  { category: "neurodivergenz", need_type: "autismus_spektrum", label: "Autismus-Spektrum (ASS)" },
  { category: "neurodivergenz", need_type: "adhs_ads", label: "ADHS / ADS" },
  { category: "neurodivergenz", need_type: "sozial_emotionale_stoerungen", label: "Sozial-emotionale Entwicklungsstörungen" },
  { category: "neurodivergenz", need_type: "fasd", label: "FASD (Fetales Alkoholsyndrom)" },
  { category: "neurodivergenz", need_type: "tourette", label: "Tourette-Syndrom" },
  { category: "neurodivergenz", need_type: "bindungsstoerung", label: "Bindungsstörung" },
  { category: "kognition_entwicklung", need_type: "trisomie_21", label: "Trisomie 21 (Down-Syndrom)" },
  { category: "kognition_entwicklung", need_type: "geistige_behinderung", label: "Geistige Behinderung" },
  { category: "kognition_entwicklung", need_type: "globale_entwicklungsverzoegerung", label: "Globale Entwicklungsverzögerung" },
  { category: "kognition_entwicklung", need_type: "lernbehinderungen", label: "Lernbehinderungen" },
  { category: "koerper_mobilitaet", need_type: "cerebralparese", label: "Cerebralparese (CP)" },
  { category: "koerper_mobilitaet", need_type: "rollstuhl_nutzer", label: "Rollstuhl-Nutzer" },
  { category: "koerper_mobilitaet", need_type: "spina_bifida", label: "Spina Bifida" },
  { category: "koerper_mobilitaet", need_type: "fehlbildungen_dysmelien", label: "Fehlbildungen / Dysmelien" },
  { category: "koerper_mobilitaet", need_type: "muskelerkrankungen", label: "Muskelerkrankungen" },
  { category: "medizinische_begleitung", need_type: "epilepsie", label: "Epilepsie (Notfallmedikation)" },
  { category: "medizinische_begleitung", need_type: "diabetes_typ1", label: "Diabetes Typ 1" },
  { category: "medizinische_begleitung", need_type: "chronische_erkrankungen", label: "Chronische Erkrankungen (Herz, Lunge/Asthma)" },
  { category: "medizinische_begleitung", need_type: "schwere_allergien", label: "Schwere Allergien (Anaphylaxie-Vorsorge)" },
  { category: "sinne_kommunikation", need_type: "hoerschaedigung_gehoerlosigkeit", label: "Hörschädigung / Gehörlosigkeit" },
  { category: "sinne_kommunikation", need_type: "sehbehinderung_blindheit", label: "Sehbehinderung / Blindheit" },
  { category: "sinne_kommunikation", need_type: "unterstuetzte_kommunikation", label: "Unterstützte Kommunikation (UK/Talker/Gebärden)" },
];

interface CareNeedsSelectorProps {
  selected: CareNeedType[];
  onChange: (selected: CareNeedType[]) => void;
  title?: string;
  verifiedSkills?: Set<string>;
}

const CareNeedsSelector = ({ selected, onChange, title, verifiedSkills }: CareNeedsSelectorProps) => {
  const toggle = (need: CareNeedType) => {
    onChange(
      selected.includes(need) ? selected.filter((n) => n !== need) : [...selected, need]
    );
  };

  return (
    <TooltipProvider delayDuration={200}>
      <div className="space-y-5">
        {title && <Label className="text-base font-semibold text-foreground block">{title}</Label>}
        {CATEGORY_META.map(({ key, label, icon: Icon }) => {
          const items = CARE_NEEDS_CATALOG.filter((c) => c.category === key);
          return (
            <div key={key}>
              <Label className="text-sm font-medium text-foreground mb-2 flex items-center gap-2">
                <Icon className="w-4 h-4 text-primary" />
                {label}
              </Label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-2">
                {items.map((item) => {
                  const isVerified = verifiedSkills?.has(item.need_type);
                  return (
                    <label
                      key={item.need_type}
                      className={`flex items-center gap-2 p-2.5 rounded-lg border cursor-pointer text-sm transition-colors ${
                        selected.includes(item.need_type)
                          ? "border-primary bg-primary/5 text-foreground"
                          : "border-border hover:border-primary/30 text-muted-foreground"
                      }`}
                    >
                      <Checkbox
                        checked={selected.includes(item.need_type)}
                        onCheckedChange={() => toggle(item.need_type)}
                      />
                      {item.label}
                      {isVerified && selected.includes(item.need_type) && (
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 ml-auto flex-shrink-0" />
                          </TooltipTrigger>
                          <TooltipContent side="top">
                            <p className="text-xs">Durch KI-Dokumentenanalyse bestätigt</p>
                          </TooltipContent>
                        </Tooltip>
                      )}
                    </label>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </TooltipProvider>
  );
};

export default CareNeedsSelector;
export { CATEGORY_META };
