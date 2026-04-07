import { useState } from "react";
import {
  Heart,
  Sparkles,
  Brain,
  Accessibility,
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
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

const ElternProfile = () => {
  // States für die Sektionen
  const [expandedSection, setExpandedSection] = useState<string | null>("child");
  const [isEditing, setIsEditing] = useState(false);

  // States für Diagnosen (Dein Original-Code)
  const [selectedDetails, setSelectedDetails] = useState<string[]>([]);
  const toggleDetail = (id: string) => {
    if (selectedDetails.includes(id)) setSelectedDetails(selectedDetails.filter((i) => i !== id));
    else setSelectedDetails([...selectedDetails, id]);
  };

  // State für Abrechnungstool
  const [hours, setHours] = useState("");
  const [rate, setRate] = useState("25");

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
    <div className="space-y-6 max-w-2xl mx-auto p-4 pb-20">
      {/* --- HEADER --- */}
      <div className="flex items-center justify-between mb-10">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-slate-900 rounded-2xl text-white shadow-lg">
            <User className="w-6 h-6" />
          </div>
          <h2 className="text-3xl font-black text-slate-800 tracking-tight">Profil & Care</h2>
        </div>
        <button
          onClick={() => setIsEditing(!isEditing)}
          className={`px-5 py-3 rounded-2xl font-black text-sm transition-all border-2 ${
            isEditing
              ? "bg-emerald-500 border-emerald-500 text-white"
              : "bg-white border-slate-100 text-slate-600 shadow-sm"
          }`}
        >
          {isEditing ? "Änderungen speichern" : "Kind bearbeiten"}
        </button>
      </div>

      {/* --- SEKTION 1: KIND DATEN (NEU) --- */}
      <div className="group">
        <button
          onClick={() => setExpandedSection(expandedSection === "child" ? null : "child")}
          className={`w-full flex items-center justify-between p-6 rounded-[2.5rem] border-[3px] transition-all ${
            expandedSection === "child" ? "border-slate-800 bg-white shadow-xl" : "border-slate-50 bg-slate-50/50"
          }`}
        >
          <div className="flex items-center gap-5">
            <div className="w-14 h-14 rounded-2xl flex items-center justify-center shadow-sm bg-white text-blue-500">
              <User />
            </div>
            <span className="font-black text-slate-700 text-lg">Stammdaten Kind</span>
          </div>
          {expandedSection === "child" ? <ChevronUp /> : <ChevronDown />}
        </button>
        <AnimatePresence>
          {expandedSection === "child" && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="overflow-hidden"
            >
              <div className="p-8 space-y-4">
                <input
                  disabled={!isEditing}
                  className="w-full p-4 bg-slate-50 border-2 border-transparent focus:border-slate-800 rounded-2xl font-bold outline-none disabled:opacity-50"
                  placeholder="Name des Kindes"
                  defaultValue="Noah"
                />
                <input
                  disabled={!isEditing}
                  type="date"
                  className="w-full p-4 bg-slate-50 border-2 border-transparent focus:border-slate-800 rounded-2xl font-bold outline-none disabled:opacity-50"
                />
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* --- SEKTION 2: DIAGNOSEN (DEIN ORIGINAL DESIGN) --- */}
      <div className="pt-4">
        <p className="text-xs font-black uppercase text-slate-400 ml-6 mb-4 tracking-widest">Diagnosen & Details</p>
        <div className="space-y-4">
          {categories.map((cat) => (
            <div key={cat.id} className="group">
              <button
                onClick={() => setExpandedSection(expandedSection === cat.id ? null : cat.id)}
                className={`w-full flex items-center justify-between p-6 rounded-[2.5rem] border-[3px] transition-all ${
                  expandedSection === cat.id
                    ? "border-slate-800 bg-white shadow-xl shadow-slate-100"
                    : "border-slate-50 bg-slate-50/50"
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
                {expandedSection === cat.id ? (
                  <ChevronUp className="text-slate-400" />
                ) : (
                  <ChevronDown className="text-slate-400" />
                )}
              </button>
              <AnimatePresence>
                {expandedSection === cat.id && (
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

      {/* --- SEKTION 3: ABRECHNUNGSTOOL (RESTORED) --- */}
      <div className="pt-4">
        <p className="text-xs font-black uppercase text-slate-400 ml-6 mb-4 tracking-widest">Finanzen & Budget</p>
        <div className="group">
          <button
            onClick={() => setExpandedSection(expandedSection === "billing" ? null : "billing")}
            className={`w-full flex items-center justify-between p-6 rounded-[2.5rem] border-[3px] transition-all ${
              expandedSection === "billing" ? "border-slate-800 bg-white shadow-xl" : "border-slate-50 bg-slate-50/50"
            }`}
          >
            <div className="flex items-center gap-5">
              <div className="w-14 h-14 rounded-2xl flex items-center justify-center shadow-sm bg-white text-emerald-500">
                <Wallet />
              </div>
              <span className="font-black text-slate-700 text-lg">Abrechnungstool</span>
            </div>
            {expandedSection === "billing" ? <ChevronUp /> : <ChevronDown />}
          </button>

          <AnimatePresence>
            {expandedSection === "billing" && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                className="overflow-hidden"
              >
                <div className="p-8 space-y-6">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="p-5 bg-emerald-50 rounded-[2rem] border-2 border-emerald-100">
                      <p className="text-[10px] font-black uppercase text-emerald-600 mb-1">Verhinderungspflege</p>
                      <p className="text-xl font-black text-emerald-700">1.612,00 €</p>
                    </div>
                    <div className="p-5 bg-violet-50 rounded-[2rem] border-2 border-violet-100">
                      <p className="text-[10px] font-black uppercase text-violet-600 mb-1">Entlastung</p>
                      <p className="text-xl font-black text-violet-700">125,00 €</p>
                    </div>
                  </div>

                  <div className="space-y-4 bg-slate-50 p-6 rounded-[2rem]">
                    <div className="flex gap-4">
                      <div className="flex-1">
                        <label className="text-[10px] font-black uppercase text-slate-400 ml-2">Stunden</label>
                        <input
                          type="number"
                          value={hours}
                          onChange={(e) => setHours(e.target.value)}
                          className="w-full p-4 bg-white rounded-xl font-bold border-2 border-slate-100 focus:border-slate-800 outline-none"
                          placeholder="0"
                        />
                      </div>
                      <div className="flex-1">
                        <label className="text-[10px] font-black uppercase text-slate-400 ml-2">€ / Std</label>
                        <input
                          type="number"
                          value={rate}
                          onChange={(e) => setRate(e.target.value)}
                          className="w-full p-4 bg-white rounded-xl font-bold border-2 border-slate-100 focus:border-slate-800 outline-none"
                          placeholder="25"
                        />
                      </div>
                    </div>
                    <div className="flex justify-between items-center pt-2">
                      <span className="font-black text-slate-400 uppercase text-xs">Gesamtbetrag:</span>
                      <span className="text-2xl font-black text-slate-800">{Number(hours) * Number(rate)} €</span>
                    </div>
                    <button className="w-full bg-slate-900 text-white py-4 rounded-2xl font-black hover:scale-[1.02] transition-transform">
                      In Liste speichern
                    </button>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      <div className="mt-12 bg-amber-50 p-6 rounded-[2.5rem] border-[3px] border-amber-100 flex items-start gap-4">
        <div className="p-2 bg-white rounded-xl shadow-sm text-amber-500">
          <Info className="w-5 h-5" />
        </div>
        <p className="text-sm text-amber-700 leading-relaxed font-medium">
          Diese Daten helfen uns, den perfekten Sitter für dein Kind zu finden.
        </p>
      </div>
    </div>
  );
};

export default ElternProfile;
