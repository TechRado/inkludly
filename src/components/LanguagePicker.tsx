import { useState } from "react";
import { X, Plus, Search, Check } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

const COMMON_LANGUAGES = [
  "Albanisch", "Arabisch", "Bulgarisch", "Chinesisch", "Deutsch", "Englisch",
  "Französisch", "Gebärdensprache", "Griechisch", "Italienisch", "Japanisch",
  "Kroatisch", "Kurdisch", "Leichte Sprache", "Niederländisch", "Persisch (Farsi)",
  "Polnisch", "Portugiesisch", "Rumänisch", "Russisch", "Serbisch", "Spanisch",
  "Türkisch", "Ukrainisch", "Vietnamesisch",
];

interface LanguagePickerProps {
  label: string;
  selected: string[];
  onChange: (langs: string[]) => void;
  badgeClassName?: string;
  disabled?: boolean;
}

const LanguagePicker = ({
  label,
  selected,
  onChange,
  badgeClassName = "bg-slate-900 text-white",
  disabled = false,
}: LanguagePickerProps) => {
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);

  const toggle = (lang: string) => {
    if (disabled) return;
    onChange(
      selected.includes(lang)
        ? selected.filter((l) => l !== lang)
        : [...selected, lang]
    );
  };

  return (
    <div>
      <label className="text-xs font-bold uppercase text-slate-500 ml-2">{label}</label>
      <div className="flex flex-wrap gap-2 mt-1">
        {selected.map((lang) => (
          <span
            key={lang}
            className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold ${badgeClassName}`}
          >
            {lang}
            {!disabled && (
              <button onClick={() => toggle(lang)} className="min-h-11 min-w-11 p-2 -m-2 inline-flex items-center justify-center" aria-label={`${lang} entfernen`}>
                <X className="w-3 h-3" />
              </button>
            )}
          </span>
        ))}
        {!disabled && (
          <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
              <button className="inline-flex items-center gap-1 px-3 py-1.5 bg-slate-100 text-slate-500 rounded-xl text-xs font-bold hover:bg-slate-200 transition-colors">
                <Plus className="w-3 h-3" /> Hinzufügen
              </button>
            </PopoverTrigger>
            <PopoverContent className="w-64 p-2" align="start">
              <div className="flex items-center gap-2 px-2 py-1 border-b border-slate-100 mb-1">
                <Search className="w-3 h-3 text-slate-500" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full text-sm outline-none bg-transparent"
                  placeholder="Suchen…"
                  autoFocus
                />
              </div>
              <div className="max-h-[250px] overflow-y-auto p-1">
                {COMMON_LANGUAGES.filter((l) =>
                  l.toLowerCase().includes(search.toLowerCase())
                ).map((lang) => (
                  <div
                    key={lang}
                    onClick={() => toggle(lang)}
                    className="flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-slate-50 cursor-pointer text-sm"
                  >
                    <div
                      className={`w-4 h-4 rounded border-2 flex items-center justify-center ${
                        selected.includes(lang)
                          ? "bg-emerald-500 border-emerald-500"
                          : "border-slate-300"
                      }`}
                    >
                      {selected.includes(lang) && <Check className="w-3 h-3 text-white" />}
                    </div>
                    {lang}
                  </div>
                ))}
              </div>
            </PopoverContent>
          </Popover>
        )}
      </div>
    </div>
  );
};

export default LanguagePicker;
