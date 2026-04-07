import { useState } from "react";
import { Heart, Sparkles, Brain, Accessibility, Smile, Info, ChevronDown, ChevronUp, Check } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

const ExtendedCareNeeds = () => {
  // State für die aufgeklappten Kategorien
  const [expandedCategory, setExpandedCategory] = useState<string | null>("physical");
  // State für die tatsächlich gewählten Unterpunkte
  const [selectedDetails, setSelectedDetails] = useState<string[]>([]);

  const toggleDetail = (id: string) => {
    if (selectedDetails.includes(id)) setSelectedDetails(selectedDetails.filter((i) => i !== id));
    else setSelectedDetails([...selectedDetails, id]);
  };

  const categories = [
    {
      id: "autismus",
      label: "Autismus-Spektrum",
      icon: <Heart />,
      color: "bg-rose-50 text-rose-500",
      subItems: ["Frühkindlicher Autismus", "Asperger-Syndrom", "Atypischer Autismus", "High-Functioning"],
    },
    {
      id: "adhs",
      label: "ADHS / ADS",
      icon: <Sparkles />,
      color: "bg-amber-50 text-amber-500",
      subItems: ["Vorwiegend Unaufmerksam (ADS)", "Hyperaktiv-Impulsiv", "Mischtyp"],
    },
    {
      id: "physical",
      label: "Körperliche Behinderung",
      icon: <Accessibility />,
      color: "bg-emerald-50 text-emerald-500",
      subItems: ["Rollstuhlnutzer", "Spastik / Tetraparese", "Muskelerkrankung", "Gehbehinderung", "Prothesen-Träger"],
    },
    {
      id: "mental",
      label: "Geistige Behinderung",
      icon: <Brain />,
      color: "bg-violet-50 text-violet-500",
      subItems: ["Lernbehinderung", "Entwicklungsverzögerung", "Trisomie 21", "Schwerst-Mehrfachbehinderung"],
    },
  ];

  return (
    <div className="space-y-6 max-w-2xl mx-auto p-4">
      <div className="flex items-center gap-3 mb-8">
        <div className="p-3 bg-rose-100 rounded-2xl text-rose-600 shadow-sm">
          <Heart className="w-6 h-6" />
        </div>
        <h2 className="text-3xl font-black text-slate-800 tracking-tight">Diagnosen & Details</h2>
      </div>

      <div className="space-y-4">
        {categories.map((cat) => (
          <div key={cat.id} className="group">
            {/* HAUPT-KATEGORIE */}
            <button
              onClick={() => setExpandedCategory(expandedCategory === cat.id ? null : cat.id)}
              className={`w-full flex items-center justify-between p-6 rounded-[2.5rem] border-[3px] transition-all ${
                expandedCategory === cat.id
                  ? "border-slate-800 bg-white shadow-xl shadow-slate-100"
                  : "border-slate-50 bg-slate-50/50 hover:border-slate-100"
              }`}
            >
              <div className="flex items-center gap-5">
                <div
                  className={`w-14 h-14 rounded-2xl flex items-center justify-center shadow-sm ${cat.color} bg-white`}
                >
                  {cat.icon}
                </div>
                <span className="font-black text-slate-700 text-lg">{cat.label}</span>
              </div>
              {expandedCategory === cat.id ? (
                <ChevronUp className="text-slate-400" />
              ) : (
                <ChevronDown className="text-slate-400" />
              )}
            </button>

            {/* UNTERPUNKTE (Einklappbar) */}
            <AnimatePresence>
              {expandedCategory === cat.id && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className="overflow-hidden"
                >
                  <div className="p-6 pt-2 flex flex-wrap gap-3">
                    {cat.subItems.map((sub) => (
                      <button
                        key={sub}
                        onClick={() => toggleDetail(sub)}
                        className={`px-5 py-3 rounded-2xl text-sm font-bold transition-all border-2 ${
                          selectedDetails.includes(sub)
                            ? "bg-slate-900 border-slate-900 text-white shadow-md scale-105"
                            : "bg-white border-slate-100 text-slate-400 hover:border-slate-200"
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          {selectedDetails.includes(sub) && <Check className="w-4 h-4" />}
                          {sub}
                        </div>
                      </button>
                    ))}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        ))}
      </div>

      <div className="mt-12 bg-amber-50 p-6 rounded-[2rem] border-2 border-amber-100 flex items-start gap-4">
        <div className="p-2 bg-white rounded-xl shadow-sm text-amber-500">
          <Info className="w-5 h-5" />
        </div>
        <div>
          <p className="text-sm font-black text-amber-800 uppercase tracking-wider mb-1">Hinweis</p>
          <p className="text-sm text-amber-700 leading-relaxed font-medium">
            Diese Details helfen uns, Sitter zu finden, die genau die Erfahrung mitbringen, die dein Kind benötigt.
          </p>
        </div>
      </div>
    </div>
  );
};

export default ExtendedCareNeeds;
