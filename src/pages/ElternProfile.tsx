import { useState } from "react";
import {
  Heart,
  Sparkles,
  Brain,
  Accessibility,
  MessageSquare,
  Languages,
  Smile,
  Info,
  Stethoscope,
  CreditCard,
  Activity,
  CloudRain,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { motion } from "framer-motion";

const ParentCareNeeds = () => {
  const [selectedDiagnoses, setSelectedDiagnoses] = useState<string[]>(["autismus"]);
  const [selectedComm, setSelectedComm] = useState<string[]>(["nonverbal", "gebaerden"]);

  const toggleSelection = (id: string, state: string[], setState: any) => {
    if (state.includes(id)) setState(state.filter((item) => item !== id));
    else setState([...state, id]);
  };

  const diagnoses = [
    {
      id: "autismus",
      label: "Autismus-Spektrum",
      icon: <Heart className="w-5 h-5" />,
      color: "bg-rose-50",
      active: "border-rose-300 bg-rose-100/50 text-rose-700",
    },
    {
      id: "adhs",
      label: "ADHS",
      icon: <Sparkles className="w-5 h-5" />,
      color: "bg-amber-50",
      active: "border-amber-300 bg-amber-100/50 text-amber-700",
    },
    {
      id: "down",
      label: "Down-Syndrom",
      icon: <Smile className="w-5 h-5" />,
      color: "bg-sky-50",
      active: "border-sky-300 bg-sky-100/50 text-sky-700",
    },
    {
      id: "physical",
      label: "Körperliche Behinderung",
      icon: <Accessibility className="w-5 h-5" />,
      color: "bg-emerald-50",
      active: "border-emerald-300 bg-emerald-100/50 text-emerald-700",
    },
    {
      id: "mental",
      label: "Geistige Behinderung",
      icon: <Brain className="w-5 h-5" />,
      color: "bg-violet-50",
      active: "border-violet-300 bg-violet-100/50 text-violet-700",
    },
    {
      id: "sonstige",
      label: "Sonstige",
      icon: <Info className="w-5 h-5" />,
      color: "bg-slate-50",
      active: "border-slate-300 bg-slate-100 text-slate-700",
    },
  ];

  const communication = [
    { id: "verbal", label: "Verbal", icon: <MessageSquare className="w-5 h-5" /> },
    { id: "nonverbal", label: "Nonverbal", icon: <CloudRain className="w-5 h-5" /> },
    { id: "talker", label: "Talker / UK-Gerät", icon: <Activity className="w-5 h-5" /> },
    { id: "gebaerden", label: "Gebärden", icon: <Languages className="w-5 h-5" /> },
  ];

  return (
    <div className="space-y-12 pb-20">
      {/* 1. ABRECHNUNGSDATEN (Clean & Bright) */}
      <section className="bg-white rounded-[2.5rem] p-8 border-2 border-slate-50 shadow-[0_20px_50px_rgba(0,0,0,0.03)]">
        <div className="flex items-center gap-3 mb-8">
          <div className="p-3 bg-sky-100 rounded-2xl text-sky-600">
            <CreditCard className="w-6 h-6" />
          </div>
          <h2 className="text-2xl font-black text-slate-800 tracking-tight">Abrechnungsdaten</h2>
        </div>

        <div className="grid md:grid-cols-2 gap-6">
          <div className="space-y-2">
            <Label className="font-bold text-slate-700 ml-1">Krankenkasse</Label>
            <Select defaultValue="knappschaft">
              <SelectTrigger className="h-14 rounded-2xl bg-slate-50 border-none focus:ring-4 focus:ring-sky-100 transition-all font-semibold">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="rounded-2xl">
                <SelectItem value="knappschaft">Knappschaft</SelectItem>
                <SelectItem value="aok">AOK</SelectItem>
                <SelectItem value="tk">Techniker Krankenkasse</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label className="font-bold text-slate-700 ml-1">Versichertennummer</Label>
            <Input
              placeholder="z.B. A123456789"
              className="h-14 rounded-2xl bg-slate-50 border-none focus:ring-4 focus:ring-sky-100 font-bold"
            />
          </div>

          <div className="md:col-span-2 space-y-2">
            <Label className="font-bold text-slate-700 ml-1">Pflegegrad</Label>
            <Select defaultValue="4">
              <SelectTrigger className="h-14 rounded-2xl bg-slate-50 border-none focus:ring-4 focus:ring-emerald-100 font-semibold">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="rounded-2xl">
                {[1, 2, 3, 4, 5].map((g) => (
                  <SelectItem key={g} value={g.toString()}>
                    Pflegegrad {g}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </section>

      {/* 2. DIAGNOSEN (Bunte Kacheln) */}
      <section className="relative">
        <div className="flex items-center gap-3 mb-8 px-2">
          <div className="p-3 bg-rose-100 rounded-2xl text-rose-600 shadow-sm shadow-rose-100">
            <Stethoscope className="w-6 h-6" />
          </div>
          <h2 className="text-2xl font-black text-slate-800 tracking-tight">Diagnosen & Bedürfnisse</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {diagnoses.map((item) => (
            <button
              key={item.id}
              onClick={() => toggleSelection(item.id, selectedDiagnoses, setSelectedDiagnoses)}
              className={`flex items-center gap-4 p-5 rounded-[2rem] border-4 transition-all transform active:scale-95 text-left ${
                selectedDiagnoses.includes(item.id)
                  ? `${item.active} shadow-lg`
                  : "border-transparent bg-white shadow-sm hover:bg-slate-50"
              }`}
            >
              <div
                className={`w-12 h-12 rounded-2xl flex items-center justify-center ${selectedDiagnoses.includes(item.id) ? "bg-white shadow-sm" : item.color}`}
              >
                {item.icon}
              </div>
              <span className="font-black text-sm tracking-tight">{item.label}</span>
            </button>
          ))}
        </div>
      </section>

      {/* 3. KOMMUNIKATION (Regenbogen-Style) */}
      <section className="bg-white rounded-[2.5rem] p-8 border-2 border-slate-50 shadow-[0_20px_50px_rgba(0,0,0,0.03)]">
        <div className="flex items-center gap-3 mb-8">
          <div className="p-3 bg-amber-100 rounded-2xl text-amber-600">
            <Languages className="w-6 h-6" />
          </div>
          <h2 className="text-2xl font-black text-slate-800 tracking-tight">Art der Kommunikation</h2>
        </div>

        <div className="flex flex-wrap gap-3">
          {communication.map((item) => (
            <button
              key={item.id}
              onClick={() => toggleSelection(item.id, selectedComm, setSelectedComm)}
              className={`flex items-center gap-3 px-6 py-4 rounded-2xl font-black text-sm transition-all border-2 ${
                selectedComm.includes(item.id)
                  ? "bg-slate-900 border-slate-900 text-white shadow-xl shadow-slate-200"
                  : "bg-slate-50 border-transparent text-slate-400 hover:border-slate-100 hover:text-slate-600"
              }`}
            >
              {item.icon}
              {item.label}
            </button>
          ))}
        </div>
      </section>
    </div>
  );
};

export default ParentCareNeeds;
