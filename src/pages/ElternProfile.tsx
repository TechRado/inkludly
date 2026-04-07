import { useState } from "react";
import {
  Heart,
  Sparkles,
  Brain,
  Accessibility,
  MessageCircle,
  Languages,
  Smile,
  Info,
  ChevronDown,
  ChevronUp,
  Check,
  Mic,
  Activity,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

const UltimateCareNeeds = () => {
  const [expandedCategory, setExpandedCategory] = useState<string | null>("communication");
  const [selectedDetails, setSelectedDetails] = useState<string[]>(["nonverbal", "gebaerden"]);

  const toggleDetail = (id: string) => {
    if (selectedDetails.includes(id)) setSelectedDetails(selectedDetails.filter((i) => i !== id));
    else setSelectedDetails([...selectedDetails, id]);
  };

  const categories = [
    {
      id: "communication",
      label: "Kommunikation",
      icon: <MessageCircle />,
      color: "bg-cyan-50 text-cyan-500",
      subItems: [
        { id: "verbal", label: "Verbal" },
        { id: "nonverbal", label: "Non-verbal" },
        { id: "gebaerden", label: "Gebärdensprache (DGS/LBG)" },
        { id: "talker", label: "Talker / AAC-Gerät" },
        { id: "uk", label: "Unterstützte Kommunikation (UK)" },
        { id: "pecs", label: "PECS / Symbolkarten" },
      ],
    },
    {
      id: "autismus",
      label: "Autismus-Spektrum",
      icon: <Heart />,
      color: "bg-rose-50 text-rose-500",
      subItems: [
        { id: "fruehkindlich", label: "Frühkindlicher Autismus" },
        { id: "asperger", label: "Asperger-Syndrom" },
        { id: "atypisch", label: "Atypischer Autismus" },
        { id: "high_functioning", label: "High-Functioning" },
      ],
    },
    {
      id: "adhs",
      label: "ADHS / ADS",
      icon: <Sparkles />,
      color: "bg-amber-50 text-amber-500",
      subItems: [
        { id: "ads", label: "Vorwiegend Unaufmerksam (ADS)" },
        { id: "adhs_h", label: "Hyperaktiv-Impulsiv" },
        { id: "mischtyp", label: "Mischtyp" },
      ],
    },
    {
      id: "physical",
      label: "Körperliche Behinderung",
      icon: <Accessibility />,
      color: "bg-emerald-50 text-emerald-500",
      subItems: [
        { id: "rollstuhl", label: "Rollstuhlnutzer" },
        { id: "spastik", label: "Spastik / Tetraparese" },
        { id: "muskel", label: "Muskelerkrankung" },
        { id: "prothese", label: "Prothesen-Träger" },
      ],
    },
  ];

  return (
    <div className="space-y-6 max-w-2xl mx-auto p-4 bg-white">
      <div className="flex items-center gap-4 mb-10 px-2">
        <div className="w-16 h-16 bg-gradient-to-tr from-rose-100 to-amber-100 rounded-[2rem] flex items-center justify-center shadow-inner">
          <Smile className="w-8 h-8 text-slate-700" />
        </div>
        <div>
          <h2 className="text-3xl font-black text-slate-800 tracking-tight italic">Das Profil deines Kindes</h2>
          <p className="text-slate-400 font-bold text-sm">Hilf Sittern, dein Kind besser zu verstehen.</p>
        </div>
      </div>

      <div className="space-y-4">
        {categories.map((cat) => (
          <div key={cat.id} className="relative">
            {/* KATEGORIE-KARTE */}
            <button
              onClick={() => setExpandedCategory(expandedCategory === cat.id ? null : cat.id)}
              className={`w-full flex items-center justify-between p-6 rounded-[2.5rem] border-[3px] transition-all duration-300 ${
                expandedCategory === cat.id
                  ? "border-slate-800 bg-white shadow-2xl translate-y-[-4px]"
                  : "border-slate-50 bg-slate-50/50 hover:bg-white hover:border-slate-100"
              }`}
            >
              <div className="flex items-center gap-5">
                <div
                  className={`w-14 h-14 rounded-2xl flex items-center justify-center shadow-sm ${cat.color} bg-white transition-transform ${expandedCategory === cat.id ? "scale-110" : ""}`}
                >
                  {cat.icon}
                </div>
                <span
                  className={`font-black tracking-tight text-lg ${expandedCategory === cat.id ? "text-slate-800" : "text-slate-500"}`}
                >
                  {cat.label}
                </span>
              </div>
              <div className={`transition-transform duration-300 ${expandedCategory === cat.id ? "rotate-180" : ""}`}>
                <ChevronDown className="text-slate-300 w-6 h-6" />
              </div>
            </button>

            {/* DETAILS (Sub-Items) */}
            <AnimatePresence>
              {expandedCategory === cat.id && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className="overflow-hidden"
                >
                  <div className="p-6 pt-4 flex flex-wrap gap-3">
                    {cat.subItems.map((sub) => (
                      <button
                        key={sub.id}
                        onClick={() => toggleDetail(sub.id)}
                        className={`px-6 py-4 rounded-[1.5rem] text-sm font-black transition-all border-[3px] flex items-center gap-2 ${
                          selectedDetails.includes(sub.id)
                            ? "bg-slate-900 border-slate-900 text-white shadow-xl scale-105"
                            : "bg-white border-slate-100 text-slate-400 hover:border-slate-200"
                        }`}
                      >
                        {selectedDetails.includes(sub.id) && <Check className="w-4 h-4" />}
                        {sub.label}
                      </button>
                    ))}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        ))}
      </div>

      {/* FEEDBACK-BAR (Zeigt wie viele Details gewählt wurden) */}
      <div className="mt-12 p-8 rounded-[3rem] bg-slate-900 text-white flex items-center justify-between shadow-2xl">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-full bg-white/10 flex items-center justify-center">
            <Activity className="w-6 h-6 text-rose-300" />
          </div>
          <div>
            <p className="font-black text-lg leading-none">{selectedDetails.length} Details</p>
            <p className="text-xs font-bold text-slate-400 mt-1 uppercase tracking-widest">ausgewählt</p>
          </div>
        </div>
        <button className="bg-white text-slate-900 px-8 py-4 rounded-2xl font-black hover:bg-rose-100 transition-colors">
          Profil speichern
        </button>
      </div>
    </div>
  );
};

export default UltimateCareNeeds;
