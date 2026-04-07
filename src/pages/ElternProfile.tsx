import { useState } from "react";
import {
  Heart,
  Sparkles,
  Brain,
  Accessibility,
  Smile,
  Info,
  ChevronDown,
  ChevronUp,
  Check,
  Wallet,
  Calculator,
  User,
  Edit3,
  Save,
  Plus,
  Circle,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

// --- KOMPONENTE 1: DEIN DIAGNOSEN-TOOL (DEIN ORIGINAL CODE) ---
const ExtendedCareNeeds = () => {
  const [expandedCategory, setExpandedCategory] = useState<string | null>("physical");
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
    <div className="space-y-6 max-w-2xl mx-auto">
      <div className="flex items-center gap-3 mb-8">
        <div className="p-3 bg-rose-100 rounded-2xl text-rose-600 shadow-sm">
          <Heart className="w-6 h-6" />
        </div>
        <h2 className="text-3xl font-black text-slate-800 tracking-tight">Diagnosen & Details</h2>
      </div>

      <div className="space-y-4">
        {categories.map((cat) => (
          <div key={cat.id} className="group">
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
    </div>
  );
};

// --- KOMPONENTE 2: DAS ELTERN-PROFIL MIT ABRECHNUNGSTOOL ---
const ElternProfile = () => {
  const [isEditing, setIsEditing] = useState(false);
  const [activeTab, setActiveTab] = useState<"profile" | "billing" | "diagnoses">("profile");

  // State für die Abrechnungs-Werte
  const [hours, setHours] = useState("");
  const [rate, setRate] = useState("25");

  return (
    <div className="max-w-3xl mx-auto p-4 pb-24 min-h-screen bg-white">
      {/* HEADER */}
      <div className="flex items-center justify-between mb-8 bg-slate-50 p-6 rounded-[2.5rem] border-[3px] border-white shadow-sm">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 bg-slate-900 rounded-3xl flex items-center justify-center text-white shadow-lg">
            <User className="w-8 h-8" />
          </div>
          <div>
            <h1 className="text-2xl font-black text-slate-800 tracking-tight">Eltern-Profil</h1>
            <p className="text-slate-500 font-bold text-sm">Noah's Betreuung verwalten</p>
          </div>
        </div>
        <button
          onClick={() => setIsEditing(!isEditing)}
          className={`flex items-center gap-2 px-6 py-3 rounded-2xl font-bold transition-all ${
            isEditing
              ? "bg-emerald-500 text-white shadow-emerald-200 shadow-lg"
              : "bg-white text-slate-700 shadow-sm border-2 border-slate-100"
          }`}
        >
          {isEditing ? (
            <>
              <Save className="w-4 h-4" /> Speichern
            </>
          ) : (
            <>
              <Edit3 className="w-4 h-4" /> Bearbeiten
            </>
          )}
        </button>
      </div>

      {/* TABS NAVIGATION */}
      <div className="flex gap-2 mb-8 bg-slate-100/50 p-2 rounded-[2rem]">
        {[
          { id: "profile", label: "Kind", icon: User },
          { id: "diagnoses", label: "Diagnosen", icon: Heart },
          { id: "billing", label: "Abrechnung", icon: Wallet },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as any)}
            className={`flex-1 flex items-center justify-center gap-2 py-4 rounded-2xl font-black transition-all ${
              activeTab === tab.id ? "bg-white text-slate-900 shadow-md" : "text-slate-400 hover:text-slate-600"
            }`}
          >
            <tab.icon className="w-5 h-5" />
            <span className="hidden sm:inline uppercase text-xs tracking-widest">{tab.label}</span>
          </button>
        ))}
      </div>

      {/* CONTENT BEREICHE */}
      <AnimatePresence mode="wait">
        {/* 1. KIND-DATEN BEARBEITEN */}
        {activeTab === "profile" && (
          <motion.div
            key="profile"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="space-y-6"
          >
            <div className="p-8 bg-white rounded-[2.5rem] border-[3px] border-slate-50 shadow-xl shadow-slate-100">
              <h3 className="text-xl font-black text-slate-800 mb-6 flex items-center gap-2">
                <Smile className="text-amber-500" /> Stammdaten
              </h3>
              <div className="space-y-4">
                <div>
                  <label className="block text-[10px] font-black uppercase text-slate-400 ml-4 mb-2 tracking-widest">
                    Name des Kindes
                  </label>
                  <input
                    disabled={!isEditing}
                    type="text"
                    defaultValue="Noah"
                    className="w-full p-5 bg-slate-50 border-3 border-transparent focus:border-slate-800 rounded-[1.5rem] outline-none transition-all font-bold text-slate-700 disabled:opacity-50"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-black uppercase text-slate-400 ml-4 mb-2 tracking-widest">
                    Geburtsdatum
                  </label>
                  <input
                    disabled={!isEditing}
                    type="date"
                    className="w-full p-5 bg-slate-50 border-3 border-transparent focus:border-slate-800 rounded-[1.5rem] outline-none transition-all font-bold text-slate-700 disabled:opacity-50"
                  />
                </div>
              </div>
            </div>
          </motion.div>
        )}

        {/* 2. DIAGNOSEN (Dein Original-Code integriert) */}
        {activeTab === "diagnoses" && (
          <motion.div
            key="diagnoses"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
          >
            <ExtendedCareNeeds />
          </motion.div>
        )}

        {/* 3. DAS ABRECHNUNGSTOOL */}
        {activeTab === "billing" && (
          <motion.div
            key="billing"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="space-y-6"
          >
            {/* Budget Übersicht */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-8 bg-emerald-500 text-white rounded-[2.5rem] shadow-xl shadow-emerald-100 relative overflow-hidden">
                <Wallet className="absolute -right-4 -bottom-4 w-32 h-32 opacity-20 rotate-12" />
                <p className="text-emerald-100 font-black uppercase text-[10px] tracking-widest mb-1">
                  Verhinderungspflege
                </p>
                <h4 className="text-4xl font-black mb-4">1.612,00 €</h4>
                <div className="bg-white/20 p-2 px-4 rounded-xl inline-flex items-center gap-2 text-xs font-bold backdrop-blur-sm">
                  Rest: 1.240,00 €
                </div>
              </div>

              <div className="p-8 bg-violet-600 text-white rounded-[2.5rem] shadow-xl shadow-violet-100 relative overflow-hidden">
                <Calculator className="absolute -right-4 -bottom-4 w-32 h-32 opacity-20 -rotate-12" />
                <p className="text-violet-100 font-black uppercase text-[10px] tracking-widest mb-1">
                  Entlastungsbetrag
                </p>
                <h4 className="text-4xl font-black mb-4">125,00 €</h4>
                <p className="text-xs text-violet-100 font-bold uppercase tracking-wider">Monatlicher Anspruch</p>
              </div>
            </div>

            {/* Rechner */}
            <div className="p-8 bg-white rounded-[2.5rem] border-[3px] border-slate-900 shadow-xl">
              <h3 className="text-xl font-black text-slate-800 mb-6 flex items-center gap-2">
                <Plus className="text-emerald-500" /> Neue Abrechnung
              </h3>

              <div className="grid grid-cols-2 gap-4 mb-6">
                <div>
                  <label className="block text-[10px] font-black text-slate-400 ml-4 mb-1 uppercase tracking-widest">
                    Stunden
                  </label>
                  <input
                    type="number"
                    value={hours}
                    onChange={(e) => setHours(e.target.value)}
                    className="w-full p-5 bg-slate-50 rounded-2xl font-bold outline-none border-2 border-transparent focus:border-slate-800 transition-all"
                    placeholder="0"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-black text-slate-400 ml-4 mb-1 uppercase tracking-widest">
                    € / Stunde
                  </label>
                  <input
                    type="number"
                    value={rate}
                    onChange={(e) => setRate(e.target.value)}
                    className="w-full p-5 bg-slate-50 rounded-2xl font-bold outline-none border-2 border-transparent focus:border-slate-800 transition-all"
                    placeholder="25"
                  />
                </div>
              </div>

              <div className="bg-slate-50 p-6 rounded-2xl mb-6 flex justify-between items-center">
                <span className="font-bold text-slate-500 uppercase text-xs tracking-widest">Gesamtsumme:</span>
                <span className="text-2xl font-black text-slate-900">{Number(hours) * Number(rate)} €</span>
              </div>

              <button className="w-full bg-slate-900 text-white py-5 rounded-[1.8rem] font-black text-lg hover:bg-slate-800 transition-all shadow-lg shadow-slate-200">
                Zur Abrechnung hinzufügen
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default ElternProfile;
