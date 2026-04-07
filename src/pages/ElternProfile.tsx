import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import {
  Heart,
  Sparkles,
  Brain,
  Accessibility,
  MessageCircle,
  Smile,
  Sun,
  User,
  MapPin,
  CreditCard,
  Baby,
  Camera,
  ArrowRight,
  Check,
  ChevronDown,
  Home,
  ShieldCheck,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import Navbar from "@/components/Navbar";

const ParentProfile = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [expandedSection, setExpandedSection] = useState<string | null>("personal");

  // --- STATES FÜR DATEN ---
  const [fullName, setFullName] = useState("");
  const [city, setCity] = useState("");
  const [street, setStreet] = useState("");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);

  const [childName, setChildName] = useState("");
  const [insurance, setInsurance] = useState("");
  const [careLevel, setCareLevel] = useState("");

  const [selectedDetails, setSelectedDetails] = useState<string[]>([]);

  // Hilfsfunktion für Diagnosen-Toggle
  const toggleDetail = (id: string) => {
    if (selectedDetails.includes(id)) setSelectedDetails(selectedDetails.filter((i) => i !== id));
    else setSelectedDetails([...selectedDetails, id]);
  };

  const categories = [
    {
      id: "comm",
      label: "Kommunikation",
      icon: <MessageCircle />,
      items: ["Non-verbal", "Gebärdensprache", "Talker", "Verbal"],
    },
    {
      id: "diag",
      label: "Diagnosen",
      icon: <Heart />,
      items: ["Autismus", "ADHS", "Down-Syndrom", "Körperliche Behinderung"],
    },
  ];

  return (
    <div className="min-h-screen bg-white pb-20 relative overflow-hidden font-sans">
      <Navbar />

      {/* BACKGROUND AURA */}
      <div className="absolute top-0 left-0 w-full h-[600px] bg-gradient-to-b from-sky-50/40 to-transparent -z-10" />

      <div className="pt-28 container mx-auto px-4 flex flex-col items-center">
        {/* REGENBOGEN-RAHMEN (Das Herzstück) */}
        <div className="w-full max-w-4xl p-[3px] rounded-[3.6rem] bg-gradient-to-r from-amber-200 via-rose-200 to-sky-200 shadow-[0_40px_100px_rgba(0,0,0,0.05)]">
          <div className="w-full bg-white rounded-[3.5rem] p-6 md:p-12 relative">
            {/* HEADER */}
            <div className="flex flex-col items-center text-center mb-12">
              <div className="relative group cursor-pointer mb-6">
                <div className="w-28 h-28 bg-slate-100 rounded-[2.5rem] overflow-hidden border-4 border-white shadow-md flex items-center justify-center">
                  {avatarUrl ? (
                    <img src={avatarUrl} className="w-full h-full object-cover" />
                  ) : (
                    <User className="w-10 h-10 text-slate-300" />
                  )}
                </div>
                <div className="absolute -bottom-2 -right-2 bg-rose-400 p-3 rounded-2xl text-white shadow-lg border-4 border-white group-hover:scale-110 transition-transform">
                  <Camera className="w-5 h-5" />
                </div>
              </div>
              <h1 className="text-3xl md:text-4xl font-black text-slate-800 tracking-tight">Dein inkludly Profil</h1>
              <p className="text-slate-400 font-bold mt-2 italic flex items-center gap-2">
                <Sun className="w-4 h-4 text-amber-400" /> Alles an einem bunten Ort.
              </p>
            </div>

            <div className="space-y-6">
              {/* SEKTION 1: PERSÖNLICHE DATEN & ADRESSE */}
              <div
                className={`p-1 rounded-[3rem] transition-all ${expandedSection === "personal" ? "bg-slate-50/50 shadow-inner" : ""}`}
              >
                <button
                  onClick={() => setExpandedSection(expandedSection === "personal" ? null : "personal")}
                  className="w-full flex items-center justify-between p-6 rounded-[2.8rem] bg-white border-2 border-slate-50 hover:border-sky-100 transition-all shadow-sm"
                >
                  <div className="flex items-center gap-4">
                    <div className="w-10 h-10 bg-sky-100 rounded-xl flex items-center justify-center text-sky-500">
                      <User className="w-5 h-5" />
                    </div>
                    <span className="font-black text-slate-700 uppercase tracking-widest text-xs">
                      Persönliches & Adresse
                    </span>
                  </div>
                  <ChevronDown
                    className={`text-slate-300 transition-transform ${expandedSection === "personal" ? "rotate-180" : ""}`}
                  />
                </button>
                <AnimatePresence>
                  {expandedSection === "personal" && (
                    <motion.div
                      initial={{ height: 0 }}
                      animate={{ height: "auto" }}
                      exit={{ height: 0 }}
                      className="overflow-hidden"
                    >
                      <div className="p-8 grid md:grid-cols-2 gap-6">
                        <div className="space-y-2">
                          <Label className="font-bold text-slate-500 ml-1">Vollständiger Name</Label>
                          <Input
                            placeholder="Vor- und Nachname"
                            className="h-14 rounded-2xl border-none bg-white shadow-sm font-bold"
                          />
                        </div>
                        <div className="space-y-2">
                          <Label className="font-bold text-slate-500 ml-1">Stadt / Ort</Label>
                          <div className="relative">
                            <MapPin className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-sky-300" />
                            <Input
                              placeholder="Berlin"
                              className="pl-12 h-14 rounded-2xl border-none bg-white shadow-sm font-bold"
                            />
                          </div>
                        </div>
                        <div className="md:col-span-2 space-y-2">
                          <Label className="font-bold text-slate-500 ml-1">Straße & Hausnummer</Label>
                          <div className="relative">
                            <Home className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-sky-300" />
                            <Input
                              placeholder="Inklusionsstr. 12"
                              className="pl-12 h-14 rounded-2xl border-none bg-white shadow-sm font-bold"
                            />
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* SEKTION 2: DAS KIND (Die bunte Unterkategorie) */}
              <div
                className={`p-1 rounded-[3rem] transition-all ${expandedSection === "child" ? "bg-rose-50/30 shadow-inner" : ""}`}
              >
                <button
                  onClick={() => setExpandedSection(expandedSection === "child" ? null : "child")}
                  className="w-full flex items-center justify-between p-6 rounded-[2.8rem] bg-white border-2 border-slate-50 hover:border-rose-100 transition-all shadow-sm"
                >
                  <div className="flex items-center gap-4">
                    <div className="w-10 h-10 bg-rose-100 rounded-xl flex items-center justify-center text-rose-500">
                      <Baby className="w-5 h-5" />
                    </div>
                    <span className="font-black text-slate-700 uppercase tracking-widest text-xs">Infos zum Kind</span>
                  </div>
                  <ChevronDown
                    className={`text-slate-300 transition-transform ${expandedSection === "child" ? "rotate-180" : ""}`}
                  />
                </button>
                <AnimatePresence>
                  {expandedSection === "child" && (
                    <motion.div
                      initial={{ height: 0 }}
                      animate={{ height: "auto" }}
                      exit={{ height: 0 }}
                      className="overflow-hidden"
                    >
                      <div className="p-8 space-y-8">
                        <div className="space-y-2">
                          <Label className="font-bold text-slate-500 ml-1 text-center block">
                            Wie heißt dein Kind?
                          </Label>
                          <Input
                            placeholder="Name des Kindes"
                            className="h-16 rounded-[2rem] border-none bg-white shadow-sm font-black text-center text-xl text-rose-500"
                          />
                        </div>

                        {/* Die bunten Diagnosen-Karten */}
                        <div className="space-y-4">
                          {categories.map((cat) => (
                            <div key={cat.id} className="bg-white p-6 rounded-[2.5rem] border-2 border-slate-50">
                              <div className="flex items-center gap-3 mb-4">
                                <div className="text-slate-300">{cat.icon}</div>
                                <span className="font-black text-slate-800 tracking-tight">{cat.label}</span>
                              </div>
                              <div className="flex flex-wrap gap-2">
                                {cat.items.map((item) => (
                                  <button
                                    key={item}
                                    onClick={() => toggleDetail(item)}
                                    className={`px-5 py-3 rounded-2xl text-xs font-black transition-all border-2 ${selectedDetails.includes(item) ? "bg-slate-900 border-slate-900 text-white shadow-lg scale-105" : "bg-slate-50 border-transparent text-slate-400 hover:border-slate-100"}`}
                                  >
                                    {selectedDetails.includes(item) && <Check className="w-3 h-3 mr-2 inline" />} {item}
                                  </button>
                                ))}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* SEKTION 3: ABRECHNUNG */}
              <div
                className={`p-1 rounded-[3rem] transition-all ${expandedSection === "billing" ? "bg-amber-50/30 shadow-inner" : ""}`}
              >
                <button
                  onClick={() => setExpandedSection(expandedSection === "billing" ? null : "billing")}
                  className="w-full flex items-center justify-between p-6 rounded-[2.8rem] bg-white border-2 border-slate-50 hover:border-amber-100 transition-all shadow-sm"
                >
                  <div className="flex items-center gap-4">
                    <div className="w-10 h-10 bg-amber-100 rounded-xl flex items-center justify-center text-amber-500">
                      <CreditCard className="w-5 h-5" />
                    </div>
                    <span className="font-black text-slate-700 uppercase tracking-widest text-xs">
                      Abrechnung & Kasse
                    </span>
                  </div>
                  <ChevronDown
                    className={`text-slate-300 transition-transform ${expandedSection === "billing" ? "rotate-180" : ""}`}
                  />
                </button>
                <AnimatePresence>
                  {expandedSection === "billing" && (
                    <motion.div
                      initial={{ height: 0 }}
                      animate={{ height: "auto" }}
                      exit={{ height: 0 }}
                      className="overflow-hidden"
                    >
                      <div className="p-8 grid md:grid-cols-2 gap-6">
                        <div className="space-y-2">
                          <Label className="font-bold text-slate-500 ml-1">Krankenkasse</Label>
                          <Select defaultValue="knappschaft">
                            <SelectTrigger className="h-14 rounded-2xl bg-white border-none shadow-sm font-bold">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent className="rounded-2xl">
                              <SelectItem value="knappschaft">Knappschaft</SelectItem>
                              <SelectItem value="tk">Techniker</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-2">
                          <Label className="font-bold text-slate-500 ml-1">Pflegegrad</Label>
                          <Select defaultValue="4">
                            <SelectTrigger className="h-14 rounded-2xl bg-white border-none shadow-sm font-bold text-emerald-500">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent className="rounded-2xl">
                              <SelectItem value="4">Pflegegrad 4</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* SPEICHERN BUTTON */}
              <div className="pt-10">
                <Button className="w-full py-9 rounded-[2.5rem] bg-gradient-to-r from-amber-400 via-rose-400 to-sky-400 hover:opacity-90 text-white font-black text-xl transition-all shadow-xl shadow-rose-100 active:scale-95 border-none">
                  <span className="flex items-center gap-3">
                    Profil aktualisieren <ArrowRight className="w-6 h-6" />
                  </span>
                </Button>
              </div>
            </div>
          </div>
        </div>

        <p className="mt-10 text-slate-300 text-[11px] font-black uppercase tracking-[0.3em] flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-emerald-400" /> Deine Daten sind sicher verschlüsselt
        </p>
      </div>
    </div>
  );
};

export default ParentProfile;
