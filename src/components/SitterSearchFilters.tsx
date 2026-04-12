import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { CigaretteOff, PawPrint, MapPin, Stethoscope, Home, RotateCcw, Heart } from "lucide-react";

const CARE_COMPETENCIES = [
  { value: "autismus_spektrum", label: "Autismus-Spektrum" },
  { value: "adhs_ads", label: "ADHS / ADS" },
  { value: "trisomie_21", label: "Down-Syndrom (Trisomie 21)" },
  { value: "cerebralparese", label: "Cerebralparese" },
  { value: "rollstuhl_nutzer", label: "Rollstuhl-Nutzer" },
  { value: "epilepsie", label: "Epilepsie" },
  { value: "geistige_behinderung", label: "Geistige Behinderung" },
  { value: "hoerschaedigung_gehoerlosigkeit", label: "Hörschädigung / Gehörlosigkeit" },
  { value: "sehbehinderung_blindheit", label: "Sehbehinderung / Blindheit" },
  { value: "unterstuetzte_kommunikation", label: "Unterstützte Kommunikation" },
  { value: "diabetes_typ1", label: "Diabetes Typ 1" },
  { value: "chronische_erkrankungen", label: "Chronische Erkrankungen" },
  { value: "schwere_allergien", label: "Schwere Allergien" },
  { value: "muskelerkrankungen", label: "Muskelerkrankungen" },
  { value: "sozial_emotionale_stoerungen", label: "Sozial-emotionale Störungen" },
  { value: "globale_entwicklungsverzoegerung", label: "Globale Entwicklungsverzögerung" },
  { value: "spina_bifida", label: "Spina bifida" },
  { value: "fehlbildungen_dysmelien", label: "Fehlbildungen / Dysmelien" },
  { value: "lernbehinderungen", label: "Lernbehinderungen" },
] as const;

const SETTINGS = [
  { value: "home", label: "Zuhause" },
  { value: "escort", label: "Begleitung" },
  { value: "leisure", label: "Ausflüge / Freizeit" },
];

export interface SitterFilters {
  radius: string;
  careNeeds: string[];
  settings: string[];
  nonSmoker: boolean;
  petFriendly: boolean;
  favoritesOnly: boolean;
}

interface Props {
  filters: SitterFilters;
  onChange: (filters: SitterFilters) => void;
  onReset: () => void;
  showFavoritesFilter?: boolean;
}

export const INITIAL_FILTERS: SitterFilters = {
  radius: "all",
  careNeeds: [],
  settings: [],
  nonSmoker: false,
  petFriendly: false,
  favoritesOnly: false,
};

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
    filters.careNeeds.length +
    filters.settings.length +
    (filters.nonSmoker ? 1 : 0) +
    (filters.petFriendly ? 1 : 0) +
    (filters.favoritesOnly ? 1 : 0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h3 className="font-bold text-foreground text-sm">Filter</h3>
        {activeCount > 0 && (
          <Button variant="ghost" size="sm" onClick={onReset} className="text-xs text-muted-foreground h-7 px-2">
            <RotateCcw className="w-3 h-3 mr-1" /> Zurücksetzen
          </Button>
        )}
      </div>

      {/* Radius */}
      <div className="space-y-2">
        <Label className="text-xs font-semibold text-muted-foreground flex items-center gap-1.5">
          <MapPin className="w-3.5 h-3.5" /> Umkreis
        </Label>
        <Select value={filters.radius} onValueChange={(v) => onChange({ ...filters, radius: v })}>
          <SelectTrigger className="rounded-xl text-xs h-9">
            <SelectValue placeholder="Entfernung" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Überall</SelectItem>
            <SelectItem value="5">Bis 5 km</SelectItem>
            <SelectItem value="15">Bis 15 km</SelectItem>
            <SelectItem value="50">Bis 50 km</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Care competencies */}
      <div className="space-y-2">
        <Label className="text-xs font-semibold text-muted-foreground flex items-center gap-1.5">
          <Stethoscope className="w-3.5 h-3.5" /> Fachwissen / Krankheitsbilder
        </Label>
        <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
          {CARE_COMPETENCIES.map((item) => (
            <label
              key={item.value}
              className="flex items-center gap-2 py-1 px-2 rounded-lg hover:bg-muted/50 cursor-pointer transition-colors"
            >
              <Checkbox
                checked={filters.careNeeds.includes(item.value)}
                onCheckedChange={() => toggleCareNeed(item.value)}
              />
              <span className="text-xs text-foreground">{item.label}</span>
            </label>
          ))}
        </div>
      </div>

      {/* Settings */}
      <div className="space-y-2">
        <Label className="text-xs font-semibold text-muted-foreground flex items-center gap-1.5">
          <Home className="w-3.5 h-3.5" /> Einsatzbereich
        </Label>
        <div className="space-y-1.5">
          {SETTINGS.map((item) => (
            <label
              key={item.value}
              className="flex items-center gap-2 py-1 px-2 rounded-lg hover:bg-muted/50 cursor-pointer transition-colors"
            >
              <Checkbox
                checked={filters.settings.includes(item.value)}
                onCheckedChange={() => toggleSetting(item.value)}
              />
              <span className="text-xs text-foreground">{item.label}</span>
            </label>
          ))}
        </div>
      </div>

      {/* Favorites filter */}
      {showFavoritesFilter && (
        <div className="space-y-2">
          <Button
            variant={filters.favoritesOnly ? "default" : "outline"}
            size="sm"
            onClick={() => onChange({ ...filters, favoritesOnly: !filters.favoritesOnly })}
            className="rounded-xl text-xs h-9 w-full justify-start"
          >
            <Heart className={`w-3.5 h-3.5 mr-1 ${filters.favoritesOnly ? "fill-current" : ""}`} /> Nur Favoriten
          </Button>
        </div>
      )}

      {/* Lifestyle toggles */}
      <div className="space-y-2">
        <Label className="text-xs font-semibold text-muted-foreground">Lifestyle</Label>
        <div className="flex flex-wrap gap-2">
          <Button
            variant={filters.nonSmoker ? "default" : "outline"}
            size="sm"
            onClick={() => onChange({ ...filters, nonSmoker: !filters.nonSmoker })}
            className="rounded-xl text-xs h-9"
          >
            <CigaretteOff className="w-3.5 h-3.5 mr-1" /> Nichtraucher
          </Button>
          <Button
            variant={filters.petFriendly ? "default" : "outline"}
            size="sm"
            onClick={() => onChange({ ...filters, petFriendly: !filters.petFriendly })}
            className="rounded-xl text-xs h-9"
          >
            <PawPrint className="w-3.5 h-3.5 mr-1" /> Tierlieb
          </Button>
        </div>
      </div>
    </div>
  );
}
