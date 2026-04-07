import { useState } from "react";
import { useNavigate } from "react-router-dom";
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
  ArrowRight,
  Check,
  Sun,
  User,
  MapPin,
  CreditCard,
  ShieldCheck,
  Baby,
  Activity,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import Navbar from "@/components/Navbar";

const ParentProfile = () => {
  const navigate = useNavigate();
  const [expandedCategory, setExpandedCategory] = useState<string | null>("child");

  // --- STATES FÜR ALLE FUNKTIONEN ---
  const [parentName, setParentName] = useState("Max Mustermann");
  const [insurance, setInsurance] = useState("Knappschaft");
  const [insuranceNum, setInsuranceNum] = useState("A278345602593");
  const [careLevel, setCareLevel] = useState("4");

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
      color: "text-sky-500",
      subItems: ["Verbal", "Non-verbal", "Gebärdensprache", "Talker / AAC", "UK (Unterstützt)"],
    },
    {
      id: "diagnoses",
      label: "Diagnosen & Bedürfnisse",
      icon: <Heart />,
      color: "text-rose-500",
      subItems: ["Autismus-Spektrum", "ADHS / ADS", "Down-Syndrom", "Körperliche Behinderung", "Geistige Behinderung"],
    },
  ];

  return (
    <div className="min-h-screen bg-white pb-20 relative overflow-hidden font-sans">
      <Navbar />

      {/* HINTERGRUND AURA */}
      <div className="absolute top-0 left-0 w-full h-[500px] bg-gradient-to-b from-sky-50/50 to-transparent -z-10" />
      <div className="absolute top-[20%] right-[-10%] w-96 h-96 bg-rose-50 rounded-full blur-[120px] opacity-60 -z-10" />

      <div className="pt-28 container mx-auto px-4 flex flex-col items-center">
        {/* REGENBOGEN-RAHMEN WRAPPER */}
        <div className="w-full max-w-4xl p-[3px] rounded-[3.6rem] bg-gradient-to-r from-amber-200 via-rose-200 to-sky-200 shadow-[0_40px_100px_rgba(0,0,0,0.05)]">
          <div className="w-full bg-white rounded-[3.5rem] p-6 md:p-12">
            {/* HEADER */}
            <div className="flex flex-col items-center text-center mb-12">
              <div className="w-20 h-20 bg-amber-100 rounded-full flex items-center justify-center mb-6 border-4 border-white shadow-sm">
                <Sun className="w-10 h-10 text-amber-500 fill-amber-500/10" />
              </div>
              <h1 className="text-3xl md:text-4xl font-black text-slate-800 tracking-tight">Dein Eltern-Profil</h1>
              <p className="text-slate-400 font-bold mt-2">Verwalte deine Daten und die Bedürfnisse deines Kindes.</p>
            </div>

            <div className="space-y-10">
              {/* SEKTION 1: PERSÖNLICHE & ABRECHNUNG */}
              <section className="space-y-6">
                <div className="flex items-center gap-3 px-2">
                  <CreditCard className="text-sky-400 w-6 h-6" />
                  <h2 className="text-xl font-black text-slate-800 uppercase tracking-wider text-sm">
                    Abrechnung & Basis
                  </h2>
                </div>

                <div className="grid md:grid-cols-2 gap-6 bg-slate-50/50 p-8 rounded-[2.5rem] border border-slate-100">
                  <div className="space-y-2">
                    <Label className="font-bold text-slate-500 ml-1">Krankenkasse</Label>
                    <Select value={insurance} onValueChange={setInsurance}>
                      <SelectTrigger className="rounded-2xl border-none bg-white h-14 shadow-sm font-bold">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="rounded-2xl">
                        <SelectItem value="Knappschaft">Knappschaft</SelectItem>
                        <SelectItem value="AOK">AOK</SelectItem>
                        <SelectItem value="TK">Techniker Krankenkasse</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label className="font-bold text-slate-500 ml-1">Versichertennummer</Label>
                    <Input
                      value={insuranceNum}
                      onChange={(e) => setInsuranceNum(e.target.value)}
                      className="rounded-2xl border-none bg-white h-14 shadow-sm font-bold"
                    />
                  </div>

                  <div className="md:col-span-2 space-y-2">
                    <Label className="font-bold text-slate-500 ml-1">Pflegegrad des Kindes</Label>
                    <Select value={careLevel} onValueChange={setCareLevel}>
                      <SelectTrigger className="rounded-2xl border-none bg-white h-14 shadow-sm font-bold text-emerald-600">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="rounded-2xl">
                        {["1", "2", "3", "4", "5"].map((n) => (
                          <SelectItem key={n} value={n}>
                            Pflegegrad {n}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </section>

              {/* SEKTION 2: DAS KIND (Regenbogen-Akkordeon) */}
              <section className="space-y-6">
                <div className="flex items-center gap-3 px-2">
                  <Baby className="text-rose-400 w-6 h-6" />
                  <h2 className="text-xl font-black text-slate-800 uppercase tracking-wider text-sm">
                    Bedürfnisse des Kindes
                  </h2>
                </div>

                <div className="space-y-4">
                  {categories.map((cat) => (
                    <div key={cat.id} className="relative">
                      <button
                        onClick={() => setExpandedCategory(expandedCategory === cat.id ? null : cat.id)}
                        className={`w-full flex items-center justify-between p-6 rounded-[2.5rem] border-[3px] transition-all ${
                          expandedCategory === cat.id
                            ? "border-slate-800 bg-white shadow-xl"
                            : "border-slate-50 bg-slate-50/50"
                        }`}
                      >
                        <div className="flex items-center gap-5">
                          <div className="w-12 h-12 bg-white rounded-2xl flex items-center justify-center shadow-sm">
                            <span className={cat.color}>{cat.icon}</span>
                          </div>
                          <span className="font-black text-slate-700 text-lg">{cat.label}</span>
                        </div>
                        <ChevronDown
                          className={`text-slate-300 transition-transform ${expandedCategory === cat.id ? "rotate-180" : ""}`}
                        />
                      </button>

                      <AnimatePresence>
                        {expandedCategory === cat.id && (
                          <motion.div
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: "auto", opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                          >
                            <div className="p-6 pt-4 flex flex-wrap gap-3">
                              {cat.subItems.map((sub) => (
                                <button
                                  key={sub}
                                  onClick={() => toggleDetail(sub)}
                                  className={`px-6 py-3 rounded-[1.5rem] text-sm font-black transition-all border-[3px] flex items-center gap-2 ${
                                    selectedDetails.includes(sub)
                                      ? "bg-slate-900 border-slate-900 text-white shadow-lg scale-105"
                                      : "bg-white border-slate-100 text-slate-400 hover:border-slate-200"
                                  }`}
                                >
                                  {selectedDetails.includes(sub) && <Check className="w-4 h-4" />}
                                  {sub}
                                </button>
                              ))}
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  ))}
                </div>
              </section>

              {/* ACTION BUTTON */}
              <div className="pt-6">
                <Button className="w-full py-9 rounded-[2.5rem] bg-gradient-to-r from-amber-400 via-rose-400 to-sky-400 hover:opacity-90 text-white font-black text-xl transition-all shadow-xl shadow-rose-100 active:scale-95 border-none">
                  <span className="flex items-center gap-3">
                    Profil speichern <ArrowRight className="w-6 h-6" />
                  </span>
                </Button>
              </div>
            </div>
          </div>
        </div>

        <p className="mt-10 text-slate-300 text-[11px] font-black uppercase tracking-[0.3em] flex items-center gap-2">
          <ShieldCheck className="w-4 h-4" /> 100% Sicher & Inklusiv
        </p>
      </div>
    </div>
  );
};

export default ParentProfile;
