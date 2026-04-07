import { useState } from "react";
import { Heart, Wallet, Calculator, Calendar, User, Edit3, Save, Plus, Trash2, Info } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
// Wir nehmen dein bestehendes Diagnosen-Tool als Import oder Unterkomponente
import ExtendedCareNeeds from "./ExtendedCareNeeds";

const ParentProfile = () => {
  const [isEditing, setIsEditing] = useState(false);
  const [activeTab, setActiveTab] = useState<"profile" | "billing" | "diagnoses">("profile");

  // --- STATE FÜR ABRECHNUNG (Das verlorene Tool) ---
  const [billingData, setBillingData] = useState({
    pflegegrad: 2,
    verhinderungspflege: 1612,
    entlastungsbetrag: 125,
    spentThisMonth: 0,
  });

  return (
    <div className="max-w-3xl mx-auto p-4 pb-24">
      {/* HEADER: Profil-Steuerung */}
      <div className="flex items-center justify-between mb-8 bg-slate-50 p-6 rounded-[2.5rem] border-[3px] border-white shadow-sm">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 bg-slate-900 rounded-full flex items-center justify-center text-white">
            <User className="w-8 h-8" />
          </div>
          <div>
            <h1 className="text-2xl font-black text-slate-800">Eltern-Profil</h1>
            <p className="text-slate-500 font-medium text-sm">Verwalte deine Daten & Budgets</p>
          </div>
        </div>
        <button
          onClick={() => setIsEditing(!isEditing)}
          className={`flex items-center gap-2 px-6 py-3 rounded-2xl font-bold transition-all ${
            isEditing ? "bg-emerald-500 text-white" : "bg-white text-slate-700 shadow-sm border-2 border-slate-100"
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

      {/* TABS für die Übersicht */}
      <div className="flex gap-2 mb-8 bg-slate-100/50 p-2 rounded-3xl">
        {[
          { id: "profile", label: "Kind-Daten", icon: User },
          { id: "diagnoses", label: "Diagnosen", icon: Heart },
          { id: "billing", label: "Abrechnung", icon: Wallet },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as any)}
            className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-2xl font-bold transition-all ${
              activeTab === tab.id ? "bg-white text-slate-900 shadow-sm" : "text-slate-400 hover:text-slate-600"
            }`}
          >
            <tab.icon className="w-4 h-4" />
            <span className="hidden sm:inline">{tab.label}</span>
          </button>
        ))}
      </div>

      {/* CONTENT BEREICHE */}
      <AnimatePresence mode="wait">
        {/* 1. KIND-DATEN & BEARBEITUNG */}
        {activeTab === "profile" && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="space-y-6"
          >
            <div className="p-8 bg-white rounded-[2.5rem] border-[3px] border-slate-50 shadow-xl shadow-slate-100">
              <h3 className="text-xl font-black text-slate-800 mb-6">Stammdaten des Kindes</h3>
              <div className="grid grid-cols-1 gap-6">
                <div>
                  <label className="block text-xs font-black uppercase text-slate-400 ml-4 mb-2">
                    Vorname des Kindes
                  </label>
                  <input
                    disabled={!isEditing}
                    type="text"
                    placeholder="z.B. Noah"
                    className="w-full p-4 bg-slate-50 border-2 border-transparent focus:border-slate-800 rounded-2xl outline-none transition-all font-bold text-slate-700 disabled:opacity-50"
                  />
                </div>
                {/* Weitere Felder hier... */}
              </div>
            </div>
          </motion.div>
        )}

        {/* 2. DIAGNOSEN (Dein bestehender Code) */}
        {activeTab === "diagnoses" && (
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}>
            <ExtendedCareNeeds />
          </motion.div>
        )}

        {/* 3. DAS ABRECHNUNGSTOOL */}
        {activeTab === "billing" && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="space-y-6"
          >
            {/* Budget Übersicht Card */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-8 bg-emerald-500 text-white rounded-[2.5rem] shadow-xl shadow-emerald-100 relative overflow-hidden">
                <Wallet className="absolute -right-4 -bottom-4 w-32 h-32 opacity-20 rotate-12" />
                <p className="text-emerald-100 font-bold uppercase text-xs tracking-wider mb-1">Verhinderungspflege</p>
                <h4 className="text-4xl font-black mb-4">1.612,00 €</h4>
                <div className="bg-emerald-600/50 p-3 rounded-xl inline-flex items-center gap-2 text-sm">
                  <Info className="w-4 h-4" /> Jährlicher Anspruch
                </div>
              </div>

              <div className="p-8 bg-violet-600 text-white rounded-[2.5rem] shadow-xl shadow-violet-100 relative overflow-hidden">
                <Calculator className="absolute -right-4 -bottom-4 w-32 h-32 opacity-20 -rotate-12" />
                <p className="text-violet-100 font-bold uppercase text-xs tracking-wider mb-1">Entlastungsbetrag</p>
                <h4 className="text-4xl font-black mb-4">125,00 €</h4>
                <p className="text-sm text-violet-100">monatlich verfügbar</p>
              </div>
            </div>

            {/* Rechner Sektion */}
            <div className="p-8 bg-white rounded-[2.5rem] border-[3px] border-slate-800 shadow-xl">
              <div className="flex items-center gap-3 mb-6">
                <div className="p-2 bg-slate-900 rounded-xl text-white">
                  <Plus className="w-5 h-5" />
                </div>
                <h3 className="text-xl font-black text-slate-800">Neue Abrechnung erstellen</h3>
              </div>

              <div className="space-y-4">
                <div className="flex gap-4">
                  <div className="flex-1">
                    <label className="block text-[10px] font-black text-slate-400 ml-4 mb-1 uppercase">
                      Stundenanzahl
                    </label>
                    <input
                      type="number"
                      className="w-full p-4 bg-slate-50 rounded-2xl font-bold outline-none border-2 border-transparent focus:border-slate-800"
                      placeholder="0"
                    />
                  </div>
                  <div className="flex-1">
                    <label className="block text-[10px] font-black text-slate-400 ml-4 mb-1 uppercase">
                      Stundensatz (€)
                    </label>
                    <input
                      type="number"
                      className="w-full p-4 bg-slate-50 rounded-2xl font-bold outline-none border-2 border-transparent focus:border-slate-800"
                      placeholder="25"
                    />
                  </div>
                </div>
                <button className="w-full bg-slate-900 text-white py-5 rounded-[1.8rem] font-black text-lg hover:scale-[1.02] transition-transform shadow-lg shadow-slate-200">
                  Berechnung hinzufügen
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default ParentProfile;
