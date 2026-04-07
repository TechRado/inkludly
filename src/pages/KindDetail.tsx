import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import AppShell from "@/components/AppShell";
import { Loader2, Heart, MessageCircle, Shield, FileText, Save, ChevronDown, ChevronUp, StickyNote, Baby } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import CareNeedsSelector, { CARE_NEEDS_CATALOG, type CareNeedType } from "@/components/CareNeedsSelector";
import type { Database } from "@/integrations/supabase/types";

type DiagnosisType = Database["public"]["Enums"]["diagnosis_type"];
type CommunicationType = Database["public"]["Enums"]["communication_type"];

const DIAGNOSIS_OPTIONS: { value: DiagnosisType; label: string }[] = [
  { value: "autismus", label: "Autismus" },
  { value: "adhs", label: "ADHS" },
  { value: "down_syndrom", label: "Down-Syndrom" },
  { value: "koerperliche_behinderung", label: "Körperliche Behinderung" },
  { value: "geistige_behinderung", label: "Geistige Behinderung" },
  { value: "sonstige", label: "Sonstige" },
];

const COMMUNICATION_OPTIONS: { value: CommunicationType; label: string }[] = [
  { value: "nonverbal", label: "Nonverbal" },
  { value: "verbal", label: "Verbal" },
  { value: "talker", label: "Talker" },
  { value: "gebaerden", label: "Gebärden" },
];

const CHILD_AVATARS = [
  "🦊", "🐻", "🐰", "🐱", "🐶", "🦁", "🐸", "🐧",
  "🦄", "🐼", "🐨", "🐯", "🦋", "🐢", "🐙", "🦖",
];

interface ChildData {
  id: string;
  first_name: string;
  birth_year: number | null;
  care_level: number | null;
  diagnoses: DiagnosisType[];
  communication_methods: CommunicationType[];
  physical_medical_needs: string[];
  mental_cognitive_needs: string[];
  health_insurance: string | null;
  insurance_number: string | null;
  notes: string | null;
  avatar_url: string | null;
}

const KindDetail = () => {
  const { id } = useParams<{ id: string }>();
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();

  const [child, setChild] = useState<ChildData | null>(null);
  const [careNeeds, setCareNeeds] = useState<CareNeedType[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedSection, setExpandedSection] = useState<string | null>("stammdaten");
  const [saving, setSaving] = useState(false);

  // Editable fields
  const [editName, setEditName] = useState("");
  const [editBirthYear, setEditBirthYear] = useState("");
  const [editCareLevel, setEditCareLevel] = useState("");
  const [editInsurance, setEditInsurance] = useState("");
  const [editInsuranceNr, setEditInsuranceNr] = useState("");
  const [editDiagnoses, setEditDiagnoses] = useState<DiagnosisType[]>([]);
  const [editComm, setEditComm] = useState<CommunicationType[]>([]);
  const [editNotes, setEditNotes] = useState("");
  const [editCareNeeds, setEditCareNeeds] = useState<CareNeedType[]>([]);
  const [editAvatar, setEditAvatar] = useState("");
  const [showAvatarPicker, setShowAvatarPicker] = useState(false);

  useEffect(() => {
    if (authLoading) return;
    if (!user) { navigate("/auth"); return; }
    if (!id) return;
    fetchChild();
  }, [user, authLoading, id]);

  const fetchChild = async () => {
    if (!id || !user) return;
    setLoading(true);
    const [childRes, needsRes] = await Promise.all([
      supabase.from("children").select("*").eq("id", id).eq("parent_id", user.id).single(),
      supabase.from("child_care_needs").select("care_need_type").eq("child_id", id),
    ]);
    if (childRes.data) {
      const c = childRes.data as ChildData;
      setChild(c);
      setEditName(c.first_name);
      setEditBirthYear(c.birth_year?.toString() || "");
      setEditCareLevel(c.care_level?.toString() || "");
      setEditInsurance(c.health_insurance || "");
      setEditInsuranceNr(c.insurance_number || "");
      setEditDiagnoses(c.diagnoses || []);
      setEditComm(c.communication_methods || []);
      setEditNotes(c.notes || "");
      setEditAvatar(c.avatar_url || "🐻");
    }
    if (needsRes.data) {
      const needs = needsRes.data.map((n) => n.care_need_type) as CareNeedType[];
      setCareNeeds(needs);
      setEditCareNeeds(needs);
    }
    setLoading(false);
  };

  const handleSave = async () => {
    if (!child || !user || !id) return;
    setSaving(true);

    const { error } = await supabase
      .from("children")
      .update({
        first_name: editName.trim() || child.first_name,
        birth_year: editBirthYear ? parseInt(editBirthYear) : null,
        care_level: editCareLevel ? parseInt(editCareLevel) : null,
        health_insurance: editInsurance || null,
        insurance_number: editInsuranceNr || null,
        diagnoses: editDiagnoses,
        communication_methods: editComm,
        notes: editNotes || null,
        avatar_url: editAvatar,
      })
      .eq("id", id)
      .eq("parent_id", user.id);

    if (error) {
      toast.error("Fehler beim Speichern");
      setSaving(false);
      return;
    }

    // Sync care needs
    await supabase.from("child_care_needs").delete().eq("child_id", id);
    if (editCareNeeds.length > 0) {
      await supabase.from("child_care_needs").insert(
        editCareNeeds.map((need) => ({ child_id: id, care_need_type: need }))
      );
    }

    toast.success("Gespeichert");
    setSaving(false);
    fetchChild();
  };

  const toggleSection = (s: string) => setExpandedSection(expandedSection === s ? null : s);

  const toggleDiagnosis = (d: DiagnosisType) => {
    setEditDiagnoses((prev) => prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d]);
  };

  const toggleComm = (c: CommunicationType) => {
    setEditComm((prev) => prev.includes(c) ? prev.filter((x) => x !== c) : [...prev, c]);
  };

  if (authLoading || loading) {
    return (
      <AppShell backTo="/eltern/profil" title="Kind">
        <div className="flex items-center justify-center min-h-[60vh]">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      </AppShell>
    );
  }

  if (!child) {
    return (
      <AppShell backTo="/eltern/profil">
        <div className="px-4 pt-8 text-center">
          <p className="text-muted-foreground">Kind nicht gefunden.</p>
        </div>
      </AppShell>
    );
  }

  const hasChanges = true; // Always show save button for simplicity

  return (
    <AppShell backTo="/eltern/profil" title={child.first_name}>
      <div className="px-4 pt-4 pb-6 max-w-lg mx-auto space-y-4">
        {/* Header with avatar */}
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="flex items-center gap-4 mb-2">
          <button
            onClick={() => setShowAvatarPicker(!showAvatarPicker)}
            className="w-16 h-16 rounded-2xl bg-white shadow-lg border-2 border-slate-100 flex items-center justify-center text-3xl hover:scale-105 transition-transform"
          >
            {editAvatar}
          </button>
          <div className="flex-1">
            <input
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              className="text-xl font-black text-slate-800 tracking-tight bg-transparent outline-none border-b-2 border-transparent focus:border-slate-800 w-full"
              placeholder="Name"
            />
          </div>
        </motion.div>

        {/* Avatar picker */}
        <AnimatePresence>
          {showAvatarPicker && (
            <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
              <div className="grid grid-cols-8 gap-2 p-3 bg-slate-50 rounded-2xl">
                {CHILD_AVATARS.map((emoji) => (
                  <button
                    key={emoji}
                    onClick={() => { setEditAvatar(emoji); setShowAvatarPicker(false); }}
                    className={`w-10 h-10 rounded-xl flex items-center justify-center text-xl hover:scale-110 transition-transform ${editAvatar === emoji ? "bg-slate-800 shadow-lg" : "bg-white hover:bg-slate-100"}`}
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Stammdaten */}
        <SectionCard
          id="stammdaten"
          label="Stammdaten"
          icon={<Baby className="w-5 h-5" />}
          iconColor="text-blue-500"
          expanded={expandedSection === "stammdaten"}
          onToggle={() => toggleSection("stammdaten")}
        >
          <div className="p-5 space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[10px] font-black uppercase text-slate-400 ml-2">Geburtsjahr</label>
                <input type="number" value={editBirthYear} onChange={(e) => setEditBirthYear(e.target.value)} className="w-full p-3 bg-slate-50 border-2 border-transparent focus:border-slate-800 rounded-xl font-bold outline-none text-sm" placeholder="z.B. 2018" />
              </div>
              <div>
                <label className="text-[10px] font-black uppercase text-slate-400 ml-2">Pflegegrad</label>
                <select value={editCareLevel} onChange={(e) => setEditCareLevel(e.target.value)} className="w-full p-3 bg-slate-50 border-2 border-transparent focus:border-slate-800 rounded-xl font-bold outline-none text-sm">
                  <option value="">Kein PG</option>
                  {[1, 2, 3, 4, 5].map((l) => <option key={l} value={l}>Pflegegrad {l}</option>)}
                </select>
              </div>
            </div>
          </div>
        </SectionCard>

        {/* Versicherung */}
        <SectionCard
          id="versicherung"
          label="Versicherung"
          icon={<Shield className="w-5 h-5" />}
          iconColor="text-violet-500"
          expanded={expandedSection === "versicherung"}
          onToggle={() => toggleSection("versicherung")}
        >
          <div className="p-5 space-y-3">
            <div>
              <label className="text-[10px] font-black uppercase text-slate-400 ml-2">Krankenkasse</label>
              <input value={editInsurance} onChange={(e) => setEditInsurance(e.target.value)} className="w-full p-3 bg-slate-50 border-2 border-transparent focus:border-slate-800 rounded-xl font-bold outline-none text-sm" placeholder="z.B. AOK" />
            </div>
            <div>
              <label className="text-[10px] font-black uppercase text-slate-400 ml-2">Versicherungsnummer</label>
              <input value={editInsuranceNr} onChange={(e) => setEditInsuranceNr(e.target.value)} className="w-full p-3 bg-slate-50 border-2 border-transparent focus:border-slate-800 rounded-xl font-bold outline-none text-sm" placeholder="Versicherungsnummer" />
            </div>
          </div>
        </SectionCard>

        {/* Diagnosen */}
        <SectionCard
          id="diagnosen"
          label="Diagnosen"
          icon={<Heart className="w-5 h-5" />}
          iconColor="text-rose-500"
          expanded={expandedSection === "diagnosen"}
          onToggle={() => toggleSection("diagnosen")}
        >
          <div className="p-5">
            <div className="flex flex-wrap gap-2">
              {DIAGNOSIS_OPTIONS.map((d) => (
                <button
                  key={d.value}
                  onClick={() => toggleDiagnosis(d.value)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all border-2 ${
                    editDiagnoses.includes(d.value)
                      ? "bg-rose-500 border-rose-500 text-white"
                      : "bg-white border-slate-100 text-slate-500 hover:border-rose-200"
                  }`}
                >
                  {d.label}
                </button>
              ))}
            </div>
          </div>
        </SectionCard>

        {/* Kommunikation */}
        <SectionCard
          id="kommunikation"
          label="Kommunikation"
          icon={<MessageCircle className="w-5 h-5" />}
          iconColor="text-amber-500"
          expanded={expandedSection === "kommunikation"}
          onToggle={() => toggleSection("kommunikation")}
        >
          <div className="p-5">
            <div className="flex flex-wrap gap-2">
              {COMMUNICATION_OPTIONS.map((c) => (
                <button
                  key={c.value}
                  onClick={() => toggleComm(c.value)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all border-2 ${
                    editComm.includes(c.value)
                      ? "bg-amber-500 border-amber-500 text-white"
                      : "bg-white border-slate-100 text-slate-500 hover:border-amber-200"
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>
          </div>
        </SectionCard>

        {/* Pflege-Bedürfnisse */}
        <SectionCard
          id="pflege"
          label="Pflege-Bedürfnisse"
          icon={<FileText className="w-5 h-5" />}
          iconColor="text-emerald-500"
          expanded={expandedSection === "pflege"}
          onToggle={() => toggleSection("pflege")}
        >
          <div className="p-5">
            <CareNeedsSelector selected={editCareNeeds} onChange={setEditCareNeeds} />
          </div>
        </SectionCard>

        {/* Notizen */}
        <SectionCard
          id="notizen"
          label="Notizen"
          icon={<StickyNote className="w-5 h-5" />}
          iconColor="text-sky-500"
          expanded={expandedSection === "notizen"}
          onToggle={() => toggleSection("notizen")}
        >
          <div className="p-5">
            <textarea
              value={editNotes}
              onChange={(e) => setEditNotes(e.target.value)}
              rows={4}
              className="w-full p-3 bg-slate-50 border-2 border-transparent focus:border-slate-800 rounded-xl font-bold outline-none text-sm resize-none"
              placeholder="Besondere Hinweise, Routinen, Vorlieben…"
            />
          </div>
        </SectionCard>

        {/* Save button */}
        <motion.button
          onClick={handleSave}
          disabled={saving}
          whileTap={{ scale: 0.97 }}
          className="w-full bg-slate-900 text-white py-4 rounded-2xl font-black text-base hover:bg-slate-800 transition-all disabled:opacity-50 flex items-center justify-center gap-2 shadow-xl"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          Änderungen speichern
        </motion.button>
      </div>
    </AppShell>
  );
};

/* ─── Section Card ────────────────────────── */

function SectionCard({ id, label, icon, iconColor, expanded, onToggle, children }: {
  id: string; label: string; icon: React.ReactNode; iconColor: string; expanded: boolean; onToggle: () => void; children: React.ReactNode;
}) {
  return (
    <div>
      <button onClick={onToggle} className={`w-full flex items-center justify-between p-5 rounded-[2.5rem] border-[3px] transition-all ${expanded ? "border-slate-800 bg-white shadow-xl" : "border-slate-50 bg-slate-50/50"}`}>
        <div className="flex items-center gap-4">
          <div className={`w-12 h-12 rounded-2xl flex items-center justify-center bg-white shadow-sm ${iconColor}`}>{icon}</div>
          <span className="font-black text-slate-700 text-lg">{label}</span>
        </div>
        {expanded ? <ChevronUp className="text-slate-400" /> : <ChevronDown className="text-slate-400" />}
      </button>
      <AnimatePresence>
        {expanded && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
            {children}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default KindDetail;
