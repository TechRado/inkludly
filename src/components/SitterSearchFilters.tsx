import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { CigaretteOff, PawPrint, MapPin, Home, RotateCcw, Heart } from "lucide-react";
import { useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import {
  SITTER_GRUPPE_FILTER_DEFAULT,
  SITTER_GRUPPE_FILTER_HINT,
  SITTER_GRUPPE_FILTER_LABEL,
  SITTER_GRUPPE_FILTER_OPTIONS,
  type SitterGruppeFilter,
} from "@/lib/sitterGruppe";

// Grouped diagnosis competencies — matches CareNeedsSelector
const CARE_COMPETENCY_GROUPS = [
  {
    id: "neurodivergenz",
    label: "Neurodivergenz & Entwicklung",
    needs: [
      { value: "autismus_spektrum", label: "Autismus-Spektrum" },
      { value: "autismus_asperger", label: "Asperger" },
      { value: "autismus_non_speaking", label: "Non-speaking Autismus" },
      { value: "autismus_pda", label: "PDA" },
      { value: "adhs_ads", label: "ADHS / ADS" },
      { value: "trisomie_21", label: "Trisomie 21" },
      { value: "geistige_behinderung", label: "Geistige Behinderung" },
      { value: "globale_entwicklungsverzoegerung", label: "Entwicklungsverzögerung" },
      { value: "sozial_emotionale_stoerungen", label: "Sozial-emotional" },
      { value: "fasd", label: "FASD" },
      { value: "tourette", label: "Tourette" },
      { value: "bindungsstoerung", label: "Bindungsstörung" },
      { value: "rett_syndrom", label: "Rett-Syndrom" },
      { value: "angelman_syndrom", label: "Angelman-Syndrom" },
    ],
  },
  {
    id: "koerper",
    label: "Körper & Mobilität",
    needs: [
      { value: "cerebralparese", label: "Cerebralparese" },
      { value: "rollstuhl_nutzer", label: "Rollstuhl" },
      { value: "spina_bifida", label: "Spina Bifida" },
      { value: "muskelerkrankungen", label: "Muskelerkrankungen" },
      { value: "laehmung", label: "Lähmung" },
      { value: "prothesen_orthesen", label: "Prothesen / Orthesen" },
    ],
  },
  {
    id: "sinne",
    label: "Sinne & Kommunikation",
    needs: [
      { value: "hoerschaedigung_gehoerlosigkeit", label: "Hörschädigung" },
      { value: "sehbehinderung_blindheit", label: "Sehbehinderung" },
      { value: "unterstuetzte_kommunikation", label: "UK / Talker" },
      { value: "sprachstoerungen", label: "Sprachstörungen" },
    ],
  },
  {
    id: "medizin",
    label: "Medizinische Begleitung",
    needs: [
      { value: "chronische_erkrankungen", label: "Chronische Erkrankungen" },
      { value: "schwere_allergien", label: "Schwere Allergien" },
      { value: "epilepsie", label: "Epilepsie" },
      { value: "diabetes_typ1", label: "Diabetes Typ 1" },
      { value: "komplexe_med_beduerfnisse", label: "Komplexe med. Bedürfnisse" },
    ],
  },
];

const SETTINGS = [
  { value: "home", label: "Zuhause" },
  { value: "escort", label: "Begleitung" },
  { value: "leisure", label: "Ausflüge" },
];

export interface SitterFilters {
  radius: string;
  // Fachkraft, Privatperson oder beide (Standard).
  gruppe: SitterGruppeFilter;
  careNeeds: string[];
  settings: string[];
  nonSmoker: boolean;
  petFriendly: boolean;
  favoritesOnly: boolean;
}

export const INITIAL_FILTERS: SitterFilters = {
  radius: "all",
  gruppe: SITTER_GRUPPE_FILTER_DEFAULT,
  careNeeds: [],
  settings: [],
  nonSmoker: false,
  petFriendly: false,
  favoritesOnly: false,
};

interface Props {
  filters: SitterFilters;
  onChange: (filters: SitterFilters) => void;
  onReset: () => void;
  showFavoritesFilter?: boolean;
}

function FilterGroup({
  group,
  selectedNeeds,
  onToggle,
}: {
  group: (typeof CARE_COMPETENCY_GROUPS)[0];
  selectedNeeds: string[];
  onToggle: (value: string) => void;
}) {
  const activeInGroup = group.needs.filter((n) => selectedNeeds.includes(n.value)).length;
  const [open, setOpen] = useState(activeInGroup > 0);

  return (
    <div className="border border-border rounded-xl overflow-hidden">
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between 
        px-3 py-2.5 bg-muted/30 hover:bg-muted/50 
        transition-colors text-left"
      >
        <span className="text-xs font-bold text-foreground">{group.label}</span>
        <div className="flex items-center gap-2">
          {activeInGroup > 0 && (
            <span
              className="w-5 h-5 rounded-full bg-primary 
            text-primary-foreground text-xs font-bold 
            flex items-center justify-center"
            >
              {activeInGroup}
            </span>
          )}
          {open ? (
            <ChevronUp className="w-3.5 h-3.5 text-muted-foreground" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5 text-muted-foreground" />
          )}
        </div>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="p-2 flex flex-wrap gap-1.5">
              {group.needs.map((need) => {
                const active = selectedNeeds.includes(need.value);
                return (
                  <button
                    key={need.value}
                    onClick={() => onToggle(need.value)}
                    className={`px-2.5 py-1 rounded-lg text-xs 
                    font-bold transition-all border ${
                      active
                        ? "bg-primary text-primary-foreground border-primary"
                        : "bg-background text-muted-foreground border-border hover:border-primary/50"
                    }`}
                  >
                    {need.label}
                  </button>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function SitterSearchFilters({ filters, onChange, onReset, showFavoritesFilter = false }: Props) {
  const toggleCareNeed = (value: string) => {
    const next = filters.careNeeds.includes(value)
      ? filters.careNeeds.filter((v) => v !== value)
      : [...filters.careNeeds, value];
    onChange({ ...filters, careNeeds: next });
  };

  const toggleSetting = (value: string) => {
    const next = filters.settings.includes(value)
      ? filters.settings.filter((v) => v !== value)
      : [...filters.settings, value];
    onChange({ ...filters, settings: next });
  };

  const activeCount =
    (filters.radius !== "all" ? 1 : 0) +
    (filters.gruppe !== SITTER_GRUPPE_FILTER_DEFAULT ? 1 : 0) +
    filters.careNeeds.length +
    filters.settings.length +
    (filters.nonSmoker ? 1 : 0) +
    (filters.petFriendly ? 1 : 0) +
    (filters.favoritesOnly ? 1 : 0);

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h3 className="font-bold text-foreground text-sm">Filter</h3>
        {activeCount > 0 && (
          <Button variant="ghost" size="sm" onClick={onReset} className="text-xs text-muted-foreground h-7 px-2">
            <RotateCcw className="w-3 h-3 mr-1" />
            Zurücksetzen ({activeCount})
          </Button>
        )}
      </div>

      {/* Radius */}
      <div className="space-y-1.5">
        <Label
          className="text-xs font-semibold text-muted-foreground 
        flex items-center gap-1.5"
        >
          <MapPin className="w-3.5 h-3.5" /> Umkreis
        </Label>
        <Select value={filters.radius} onValueChange={(v) => onChange({ ...filters, radius: v })}>
          <SelectTrigger className="rounded-xl text-xs h-9">
            <SelectValue placeholder="Entfernung" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Bis 50 km</SelectItem>
            <SelectItem value="5">Bis 5 km</SelectItem>
            <SelectItem value="15">Bis 15 km</SelectItem>
            <SelectItem value="30">Bis 30 km</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Fachkraft oder Privatperson */}
      <div className="space-y-1.5">
        <Label id="filter-gruppe-label" className="text-xs font-semibold text-muted-foreground">
          {SITTER_GRUPPE_FILTER_LABEL}
        </Label>
        <div role="radiogroup" aria-labelledby="filter-gruppe-label" className="flex flex-wrap gap-1.5">
          {SITTER_GRUPPE_FILTER_OPTIONS.map((opt) => {
            const active = filters.gruppe === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => onChange({ ...filters, gruppe: opt.value })}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all border ${
                  active
                    ? "bg-primary text-primary-foreground border-primary"
                    : "bg-background text-muted-foreground border-border hover:border-primary/50"
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
        <p className="text-xs text-muted-foreground">{SITTER_GRUPPE_FILTER_HINT}</p>
      </div>

      {/* Diagnose-Gruppen */}
      <div className="space-y-1.5">
        <Label className="text-xs font-semibold text-muted-foreground">Fachwissen</Label>
        <div className="space-y-1.5">
          {CARE_COMPETENCY_GROUPS.map((group) => (
            <FilterGroup key={group.id} group={group} selectedNeeds={filters.careNeeds} onToggle={toggleCareNeed} />
          ))}
        </div>
      </div>

      {/* Einsatzbereich */}
      <div className="space-y-1.5">
        <Label
          className="text-xs font-semibold text-muted-foreground 
        flex items-center gap-1.5"
        >
          <Home className="w-3.5 h-3.5" /> Einsatzbereich
        </Label>
        <div className="flex flex-wrap gap-1.5">
          {SETTINGS.map((item) => (
            <button
              key={item.value}
              onClick={() => toggleSetting(item.value)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold 
              transition-all border ${
                filters.settings.includes(item.value)
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-background text-muted-foreground border-border hover:border-primary/50"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Lifestyle */}
      <div className="space-y-1.5">
        <Label className="text-xs font-semibold text-muted-foreground">Lifestyle</Label>
        <div className="flex flex-wrap gap-1.5">
          <button
            onClick={() => onChange({ ...filters, nonSmoker: !filters.nonSmoker })}
            className={`flex items-center gap-1 px-3 py-1.5 
            rounded-xl text-xs font-bold transition-all border ${
              filters.nonSmoker
                ? "bg-primary text-primary-foreground border-primary"
                : "bg-background text-muted-foreground border-border hover:border-primary/50"
            }`}
          >
            <CigaretteOff className="w-3.5 h-3.5" /> Nichtraucher
          </button>
          <button
            onClick={() => onChange({ ...filters, petFriendly: !filters.petFriendly })}
            className={`flex items-center gap-1 px-3 py-1.5 
            rounded-xl text-xs font-bold transition-all border ${
              filters.petFriendly
                ? "bg-primary text-primary-foreground border-primary"
                : "bg-background text-muted-foreground border-border hover:border-primary/50"
            }`}
          >
            <PawPrint className="w-3.5 h-3.5" /> Tierlieb
          </button>
        </div>
      </div>

      {/* Favoriten */}
      {showFavoritesFilter && (
        <button
          onClick={() =>
            onChange({
              ...filters,
              favoritesOnly: !filters.favoritesOnly,
            })
          }
          className={`w-full flex items-center gap-2 px-3 py-2 
          rounded-xl text-xs font-bold transition-all border ${
            filters.favoritesOnly
              ? "bg-rose-50 text-rose-600 border-rose-200"
              : "bg-background text-muted-foreground border-border hover:border-rose-200"
          }`}
        >
          <Heart className={`w-3.5 h-3.5 ${filters.favoritesOnly ? "fill-rose-500 text-rose-500" : ""}`} />
          Nur Favoriten
        </button>
      )}
    </div>
  );
}
