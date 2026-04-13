import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import AppShell from "@/components/AppShell";
import {
  Loader2, Heart, MessageCircle, Shield, Save, ChevronDown, ChevronUp,
  StickyNote, Baby, Pencil, Accessibility, Droplets, UtensilsCrossed, MessagesSquare,
  ShieldCheck,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import type { Database } from "@/integrations/supabase/types";
import type { CareNeedType } from "@/components/CareNeedsSelector";
import { encryptField, decryptField, isEncrypted } from "@/lib/encryption";
import { Skeleton } from "@/components/ui/skeleton";
import { QUALIFICATION_OPTIONS, SPECIAL_SKILLS_OPTIONS } from "@/lib/matchingCatalog";

type DiagnosisType = Database["public"]["Enums"]["diagnosis_type"];
type CommunicationType = Database["public"]["Enums"]["communication_type"];

/* ─── Diagnosen: Hauptkategorien → Sub-Chips ─── */

interface DiagnosisCategory {
  key: string;
  label: string;
  activeBg: string;
  activeBorder: string;
  hoverBorder: string;
  mappedDiagnosis: DiagnosisType;
  subChips: string[];
}

const DIAGNOSIS_CATEGORIES: DiagnosisCategory[] = [
  {
    key: "autismus", label: "Autismus",
    activeBg: "bg-rose-500", activeBorder: "border-rose-500", hoverBorder: "hover:border-rose-200",
    mappedDiagnosis: "autismus",
    subChips: ["Asperger-Syndrom", "Frühkindlicher Autismus", "High-Functioning", "Atypischer Autismus"],
  },
  {
    key: "adhs", label: "ADHS",
    activeBg: "bg-amber-500", activeBorder: "border-amber-500", hoverBorder: "hover:border-amber-200",
    mappedDiagnosis: "adhs",
    subChips: ["ADHS – kombiniert", "ADS – vorwiegend unaufmerksam", "Hyperaktiv-impulsiv"],
  },
  {
    key: "down_syndrom", label: "Down-Syndrom",
    activeBg: "bg-blue-500", activeBorder: "border-blue-500", hoverBorder: "hover:border-blue-200",
    mappedDiagnosis: "down_syndrom",
    subChips: ["Trisomie 21 – frei", "Translokations-Trisomie", "Mosaik-Trisomie"],
  },
  {
    key: "koerperliche_behinderung", label: "Körperliche Behinderung",
    activeBg: "bg-violet-500", activeBorder: "border-violet-500", hoverBorder: "hover:border-violet-200",
    mappedDiagnosis: "koerperliche_behinderung",
    subChips: ["Cerebralparese", "Spina Bifida", "Muskeldystrophie", "Fehlbildungen / Dysmelien"],
  },
  {
    key: "geistige_behinderung", label: "Geistige Behinderung",
    activeBg: "bg-emerald-500", activeBorder: "border-emerald-500", hoverBorder: "hover:border-emerald-200",
    mappedDiagnosis: "geistige_behinderung",
    subChips: ["Leichte geistige Behinderung", "Mittelgradige geistige Behinderung", "Schwere geistige Behinderung"],
  },
  {
    key: "sonstige", label: "Sonstige",
    activeBg: "bg-sky-500", activeBorder: "border-sky-500", hoverBorder: "hover:border-sky-200",
    mappedDiagnosis: "sonstige",
    subChips: ["Epilepsie", "Sinnesbeeinträchtigung", "Chronische Erkrankung", "Seltene Erkrankung"],
  },
];

/* ─── Pflege- & Assistenzbedarf ─── */

interface AssistanceGroup {
  key: string;
  label: string;
  icon: typeof Accessibility;
  color: string;
  activeBg: string;
  items: { id: string; label: string }[];
}

const ASSISTANCE_GROUPS: AssistanceGroup[] = [
  {
    key: "mobilitaet", label: "Mobilität", icon: Accessibility, color: "text-violet-500", activeBg: "bg-violet-500",
    items: [
      { id: "rollstuhl", label: "Rollstuhl" },
      { id: "gehhilfe", label: "Gehhilfe" },
      { id: "unsicherer_gang", label: "Unsicherer Gang" },
    ],
  },
  {
    key: "hygiene", label: "Hygiene", icon: Droplets, color: "text-blue-500", activeBg: "bg-blue-500",
    items: [
      { id: "wickeln_inkontinenz", label: "Wickeln / Inkontinenz" },
      { id: "toilettengang", label: "Hilfe beim Toilettengang" },
      { id: "katheter", label: "Katheter" },
    ],
  },
  {
    key: "ernaehrung", label: "Ernährung", icon: UtensilsCrossed, color: "text-emerald-500", activeBg: "bg-emerald-500",
    items: [
      { id: "sondennahrung_peg", label: "Sondennahrung / PEG" },
      { id: "schluckbeschwerden", label: "Schluckbeschwerden" },
      { id: "spezielle_diaet", label: "Spezielle Diät" },
    ],
  },
  {
    key: "kommunikation_assist", label: "Kommunikation", icon: MessagesSquare, color: "text-amber-500", activeBg: "bg-amber-500",
    items: [
      { id: "nicht_sprechend", label: "Nicht-sprechend" },
      { id: "talker_ipad", label: "Talker / iPad" },
      { id: "gebaerdensprache", label: "Gebärdensprache" },
    ],
  },
];

const COMM_OPTIONS: { value: CommunicationType; label: string }[] = [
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
  const [loading, setLoading] = useState(true);
  const [decrypting, setDecrypting] = useState(false);
  const [expandedSection, setExpandedSection] = useState<string | null>("stammdaten");
  const [saving, setSaving] = useState(false);
  const [isEditing, setIsEditing] = useState(false);

  const [editName, setEditName] = useState("");
  const [editBirthYear, setEditBirthYear] = useState("");
  const [editCareLevel, setEditCareLevel] = useState("");
  const [editInsurance, setEditInsurance] = useState("");
  const [editInsuranceNr, setEditInsuranceNr] = useState("");
  const [editDiagnoses, setEditDiagnoses] = useState<DiagnosisType[]>([]);
  const [editDiagnosisSubChips, setEditDiagnosisSubChips] = useState<string[]>([]);
  const [editAssistanceNeeds, setEditAssistanceNeeds] = useState<string[]>([]);
  const [editComm, setEditComm] = useState<CommunicationType[]>([]);
  const [editNotes, setEditNotes] = useState("");
  const [editAvatar, setEditAvatar] = useState("");
  const [showAvatarPicker, setShowAvatarPicker] = useState(false);
  const [editCareNeeds, setEditCareNeeds] = useState<CareNeedType[]>([]);
  const [editRequiredQuals, setEditRequiredQuals] = useState<string[]>([]);
  const [editRequiredSkills, setEditRequiredSkills] = useState<string[]>([]);

  useEffect(() => {
    if (authLoading) return;
    if (!user) { navigate("/auth"); return; }
    if (!id) return;
    fetchChild();
  }, [user, authLoading, id]);

  const fetchChild = async () => {
    if (!id || !user) return;
    setLoading(true);
    const [childRes, needsRes, qualsRes, skillsRes] = await Promise.all([
      supabase.from("children").select("*").eq("id", id).eq("parent_id", user.id).single(),
      supabase.from("child_care_needs").select("care_need_type").eq("child_id", id),
      supabase.from("child_required_qualifications").select("qualification_key").eq("child_id", id),
      supabase.from("child_required_skills").select("skill_key").eq("child_id", id),
    ]);
    if (childRes.data) {
      const c = childRes.data as ChildData;
      // Decrypt insurance_number if encrypted
      const rawInsNr = c.insurance_number ?? "";
      if (isEncrypted(rawInsNr)) setDecrypting(true);
      const decInsNr = rawInsNr && user ? await decryptField(rawInsNr, user.id) : rawInsNr;
      const decChild = { ...c, insurance_number: decInsNr ?? "🔒 Gesichert" };
      setChild(decChild);
      setEditName(decChild.first_name);
      setEditBirthYear(decChild.birth_year?.toString() || "");
      setEditCareLevel(decChild.care_level?.toString() || "");
      setEditInsurance(decChild.health_insurance || "");
      setEditInsuranceNr(decChild.insurance_number || "");
      setEditDiagnoses(decChild.diagnoses || []);
      setEditComm(decChild.communication_methods || []);
      setEditNotes(decChild.notes || "");
      setEditAvatar(decChild.avatar_url || "🐻");
      const allNeeds = decChild.physical_medical_needs || [];
      const allAssistanceIds = ASSISTANCE_GROUPS.flatMap(g => g.items.map(i => i.id));
      setEditAssistanceNeeds(allNeeds.filter(n => allAssistanceIds.includes(n)));
      setEditDiagnosisSubChips(allNeeds.filter(n => !allAssistanceIds.includes(n)));
      setDecrypting(false);
    }
    if (needsRes.data) {
      setEditCareNeeds(needsRes.data.map((n) => n.care_need_type) as CareNeedType[]);
    }
    if (qualsRes.data) {
      setEditRequiredQuals(qualsRes.data.map((q) => q.qualification_key));
    }
    if (skillsRes.data) {
      setEditRequiredSkills(skillsRes.data.map((s) => s.skill_key));
    }
    setLoading(false);
  };

  const handleSave = async () => {
    if (!child || !user || !id) return;
    setSaving(true);
    const allPhysicalNeeds = [...editDiagnosisSubChips, ...editAssistanceNeeds];
    // Encrypt insurance_number before saving
    const encInsNr = editInsuranceNr && user ? await encryptField(editInsuranceNr, user.id) : editInsuranceNr || null;
    const { error } = await supabase
      .from("children")
      .update({
        first_name: editName.trim() || child.first_name,
        birth_year: editBirthYear ? parseInt(editBirthYear) : null,
        care_level: editCareLevel ? parseInt(editCareLevel) : null,
        health_insurance: editInsurance || null,
        insurance_number: encInsNr,
        diagnoses: editDiagnoses,
        communication_methods: editComm,
        notes: editNotes || null,
        avatar_url: editAvatar,
        physical_medical_needs: allPhysicalNeeds,
      })
      .eq("id", id)
      .eq("parent_id", user.id);
    if (error) { toast.error("Fehler beim Speichern"); setSaving(false); return; }
    await supabase.from("child_care_needs").delete().eq("child_id", id);
    if (editCareNeeds.length > 0) {
      await supabase.from("child_care_needs").insert(
        editCareNeeds.map((need) => ({ child_id: id, care_need_type: need }))
      );
    }
    await supabase.from("child_required_qualifications").delete().eq("child_id", id);
    if (editRequiredQuals.length > 0) {
      await supabase.from("child_required_qualifications").insert(
        editRequiredQuals.map((q) => ({ child_id: id, qualification_key: q }))
      );
    }
    await supabase.from("child_required_skills").delete().eq("child_id", id);
    if (editRequiredSkills.length > 0) {
      await supabase.from("child_required_skills").insert(
        editRequiredSkills.map((s) => ({ child_id: id, skill_key: s }))
      );
    }
    toast.success("Gespeichert");
    setSaving(false);
    setIsEditing(false);
    fetchChild();
  };

  const toggleSection = (s: string) => setExpandedSection(expandedSection === s ? null : s);

  const toggleDiagnosis = (d: DiagnosisType) => {
    if (!isEditing) return;
    setEditDiagnoses((prev) => {
      const next = prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d];
      if (prev.includes(d)) {
        const cat = DIAGNOSIS_CATEGORIES.find(c => c.mappedDiagnosis === d);
        if (cat) setEditDiagnosisSubChips(prev2 => prev2.filter(s => !cat.subChips.includes(s)));
      }
      return next;
    });
  };

  const toggleSubChip = (chip: string) => {
    if (!isEditing) return;
    setEditDiagnosisSubChips((prev) => prev.includes(chip) ? prev.filter((x) => x !== chip) : [...prev, chip]);
  };

  const toggleAssistance = (itemId: string) => {
    if (!isEditing) return;
    setEditAssistanceNeeds((prev) => prev.includes(itemId) ? prev.filter((x) => x !== itemId) : [...prev, itemId]);
  };

  const toggleComm = (c: CommunicationType) => {
    if (!isEditing) return;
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

  return (
    <AppShell backTo="/eltern/profil" title={child.first_name}>
      <div className="px-4 pt-4 pb-6 max-w-lg mx-auto space-y-4">
        {/* Header */}
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="flex items-center gap-4 mb-2">
          <button
            onClick={() => isEditing && setShowAvatarPicker(!showAvatarPicker)}
            className="w-16 h-16 rounded-2xl bg-white shadow-lg border-2 border-slate-100 flex items-center justify-center text-3xl hover:scale-105 transition-transform"
          >
            {editAvatar}
          </button>
          <div className="flex-1">
            <input
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              disabled={!isEditing}
              className="text-xl font-black text-slate-800 tracking-tight bg-transparent outline-none border-b-2 border-transparent focus:border-slate-800 w-full disabled:opacity-100"
              placeholder="Name"
            />
          </div>
          <button
            onClick={() => setIsEditing(!isEditing)}
            className={`p-3 rounded-2xl transition-all ${isEditing ? "bg-slate-900 text-white" : "bg-slate-50 text-slate-400 hover:bg-slate-100"}`}
          >
            <Pencil className="w-5 h-5" />
          </button>
        </motion.div>

        {/* Avatar picker */}
        <AnimatePresence>
          {showAvatarPicker && isEditing && (
            <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
              <div className="grid grid-cols-8 gap-2 p-3 bg-slate-50 rounded-2xl">
                {CHILD_AVATARS.map((emoji) => (
                  <button key={emoji} onClick={() => { setEditAvatar(emoji); setShowAvatarPicker(false); }}
                    className={`w-10 h-10 rounded-xl flex items-center justify-center text-xl hover:scale-110 transition-transform ${editAvatar === emoji ? "bg-slate-800 shadow-lg" : "bg-white hover:bg-slate-100"}`}
                  >{emoji}</button>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Stammdaten */}
        <SectionCard label="Stammdaten" icon={<Baby className="w-5 h-5" />} iconColor="text-blue-500" expanded={expandedSection === "stammdaten"} onToggle={() => toggleSection("stammdaten")}>
          <div className="p-5 space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[10px] font-black uppercase text-slate-400 ml-2">Geburtsjahr</label>
                <input type="number" disabled={!isEditing} value={editBirthYear} onChange={(e) => setEditBirthYear(e.target.value)} className="w-full p-3 bg-slate-50 border-2 border-transparent focus:border-slate-800 rounded-xl font-bold outline-none text-sm disabled:opacity-60" placeholder="z.B. 2018" />
              </div>
              <div>
                <label className="text-[10px] font-black uppercase text-slate-400 ml-2">Pflegegrad</label>
                <select disabled={!isEditing} value={editCareLevel} onChange={(e) => setEditCareLevel(e.target.value)} className="w-full p-3 bg-slate-50 border-2 border-transparent focus:border-slate-800 rounded-xl font-bold outline-none text-sm disabled:opacity-60">
                  <option value="">Kein PG</option>
                  {[1, 2, 3, 4, 5].map((l) => <option key={l} value={l}>Pflegegrad {l}</option>)}
                </select>
              </div>
            </div>
          </div>
        </SectionCard>

        {/* Versicherung */}
        <SectionCard label="Versicherung" icon={<Shield className="w-5 h-5" />} iconColor="text-violet-500" expanded={expandedSection === "versicherung"} onToggle={() => toggleSection("versicherung")}>
          <div className="p-5 space-y-3">
            <div>
              <label className="text-[10px] font-black uppercase text-slate-400 ml-2">Krankenkasse</label>
              <input disabled={!isEditing} value={editInsurance} onChange={(e) => setEditInsurance(e.target.value)} className="w-full p-3 bg-slate-50 border-2 border-transparent focus:border-slate-800 rounded-xl font-bold outline-none text-sm disabled:opacity-60" placeholder="z.B. AOK" />
            </div>
            <div>
              <div className="flex items-center gap-1.5 ml-2">
                <label className="text-[10px] font-black uppercase text-slate-400">Versicherungsnummer</label>
                <ShieldCheck className="w-3 h-3 text-emerald-500" />
              </div>
              {decrypting ? (
                <Skeleton className="h-11 w-full rounded-xl" />
              ) : (
                <input disabled={!isEditing} value={editInsuranceNr} onChange={(e) => setEditInsuranceNr(e.target.value)} className="w-full p-3 bg-slate-50 border-2 border-transparent focus:border-slate-800 rounded-xl font-bold outline-none text-sm disabled:opacity-60" placeholder="Versicherungsnummer" />
              )}
            </div>
          </div>
        </SectionCard>

        {/* Diagnosen – Chip-Cloud mit Sub-Chips */}
        <SectionCard label="Diagnosen" icon={<Heart className="w-5 h-5" />} iconColor="text-rose-500" expanded={expandedSection === "diagnosen"} onToggle={() => toggleSection("diagnosen")}>
          <div className="p-5 space-y-4">
            <div className="flex flex-wrap gap-2">
              {DIAGNOSIS_CATEGORIES.map((cat) => {
                const active = editDiagnoses.includes(cat.mappedDiagnosis);
                return (
                  <button
                    key={cat.key}
                    onClick={() => toggleDiagnosis(cat.mappedDiagnosis)}
                    disabled={!isEditing}
                    className={`px-4 py-2 rounded-2xl text-sm font-black transition-all border-2 disabled:cursor-default ${
                      active
                        ? `${cat.activeBg} ${cat.activeBorder} text-white shadow-md`
                        : `bg-white border-slate-100 text-slate-500 ${isEditing ? cat.hoverBorder : ""}`
                    }`}
                  >
                    {cat.label}
                  </button>
                );
              })}
            </div>

            <AnimatePresence>
              {DIAGNOSIS_CATEGORIES.filter(cat => editDiagnoses.includes(cat.mappedDiagnosis)).map((cat) => (
                <motion.div key={cat.key} initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                  <div className="p-4 bg-slate-50 rounded-2xl space-y-2">
                    <p className="text-[10px] font-black uppercase text-slate-400 tracking-widest">{cat.label} – Spezifizierung</p>
                    <div className="flex flex-wrap gap-2">
                      {cat.subChips.map((sub) => {
                        const subActive = editDiagnosisSubChips.includes(sub);
                        return (
                          <button key={sub} onClick={() => toggleSubChip(sub)} disabled={!isEditing}
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all border-2 disabled:cursor-default ${
                              subActive
                                ? `${cat.activeBg} ${cat.activeBorder} text-white`
                                : `bg-white border-slate-100 text-slate-500 ${isEditing ? "hover:border-slate-300" : ""}`
                            }`}
                          >{sub}</button>
                        );
                      })}
                    </div>
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        </SectionCard>

        {/* Pflege- & Assistenzbedarf */}
        <SectionCard label="Pflege- & Assistenzbedarf" icon={<Accessibility className="w-5 h-5" />} iconColor="text-emerald-500" expanded={expandedSection === "pflege"} onToggle={() => toggleSection("pflege")}>
          <div className="p-5 space-y-5">
            {ASSISTANCE_GROUPS.map((group) => {
              const GroupIcon = group.icon;
              return (
                <div key={group.key} className="space-y-2">
                  <div className="flex items-center gap-2 ml-1">
                    <GroupIcon className={`w-4 h-4 ${group.color}`} />
                    <p className="text-[10px] font-black uppercase text-slate-400 tracking-widest">{group.label}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {group.items.map((item) => {
                      const active = editAssistanceNeeds.includes(item.id);
                      return (
                        <button key={item.id} onClick={() => toggleAssistance(item.id)} disabled={!isEditing}
                          className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl text-sm font-bold transition-all border-2 disabled:cursor-default ${
                            active
                              ? `${group.activeBg} border-transparent text-white shadow-md`
                              : `bg-white border-slate-100 text-slate-500 ${isEditing ? "hover:border-slate-300" : ""}`
                          }`}
                        >
                          <GroupIcon className="w-4 h-4" />
                          {item.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </SectionCard>

        {/* Benötigte Qualifikation */}
        <SectionCard label="Benötigte Qualifikation" icon={<ShieldCheck className="w-5 h-5" />} iconColor="text-blue-500" expanded={expandedSection === "qualifikation"} onToggle={() => toggleSection("qualifikation")}>
          <div className="p-5">
            <p className="text-[10px] font-black uppercase text-slate-400 tracking-widest mb-3">Welche Ausbildung soll die Fachkraft haben?</p>
            <div className="flex flex-wrap gap-2">
              {QUALIFICATION_OPTIONS.map((q) => {
                const active = editRequiredQuals.includes(q.key);
                return (
                  <button key={q.key} onClick={() => {
                    if (!isEditing) return;
                    setEditRequiredQuals(prev => active ? prev.filter(x => x !== q.key) : [...prev, q.key]);
                  }} disabled={!isEditing}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all border-2 disabled:cursor-default ${
                      active ? "bg-blue-500 border-blue-500 text-white shadow-md" : `bg-white border-slate-100 text-slate-500 ${isEditing ? "hover:border-blue-200" : ""}`
                    }`}
                  >{q.label}</button>
                );
              })}
            </div>
          </div>
        </SectionCard>

        {/* Benötigte Spezial-Skills */}
        <SectionCard label="Benötigte Spezial-Skills" icon={<Accessibility className="w-5 h-5" />} iconColor="text-violet-500" expanded={expandedSection === "spezialskills"} onToggle={() => toggleSection("spezialskills")}>
          <div className="p-5">
            <p className="text-[10px] font-black uppercase text-slate-400 tracking-widest mb-3">Welche besonderen Fähigkeiten braucht die Fachkraft?</p>
            <div className="flex flex-wrap gap-2">
              {SPECIAL_SKILLS_OPTIONS.map((s) => {
                const active = editRequiredSkills.includes(s.key);
                return (
                  <button key={s.key} onClick={() => {
                    if (!isEditing) return;
                    setEditRequiredSkills(prev => active ? prev.filter(x => x !== s.key) : [...prev, s.key]);
                  }} disabled={!isEditing}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all border-2 disabled:cursor-default ${
                      active ? "bg-violet-500 border-violet-500 text-white shadow-md" : `bg-white border-slate-100 text-slate-500 ${isEditing ? "hover:border-violet-200" : ""}`
                    }`}
                  >{s.label}</button>
                );
              })}
            </div>
          </div>
        </SectionCard>

        {/* Kommunikation */}
        <SectionCard label="Kommunikation" icon={<MessageCircle className="w-5 h-5" />} iconColor="text-amber-500" expanded={expandedSection === "kommunikation"} onToggle={() => toggleSection("kommunikation")}>
          <div className="p-5">
            <div className="flex flex-wrap gap-2">
              {COMM_OPTIONS.map((c) => {
                const active = editComm.includes(c.value);
                return (
                  <button key={c.value} onClick={() => toggleComm(c.value)} disabled={!isEditing}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all border-2 disabled:cursor-default ${
                      active
                        ? "bg-amber-500 border-amber-500 text-white"
                        : `bg-white border-slate-100 text-slate-500 ${isEditing ? "hover:border-amber-200" : ""}`
                    }`}
                  >{c.label}</button>
                );
              })}
            </div>
          </div>
        </SectionCard>

        {/* Notizen */}
        <SectionCard label="Notizen" icon={<StickyNote className="w-5 h-5" />} iconColor="text-sky-500" expanded={expandedSection === "notizen"} onToggle={() => toggleSection("notizen")}>
          <div className="p-5">
            <textarea
              value={editNotes}
              onChange={(e) => setEditNotes(e.target.value)}
              disabled={!isEditing}
              rows={4}
              className="w-full p-3 bg-slate-50 border-2 border-transparent focus:border-slate-800 rounded-xl font-bold outline-none text-sm resize-none disabled:opacity-60"
              placeholder="Besondere Hinweise, Routinen, Vorlieben…"
            />
          </div>
        </SectionCard>

        {/* Save button */}
        <AnimatePresence>
          {isEditing && (
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 20 }}>
              <button onClick={handleSave} disabled={saving}
                className="w-full bg-slate-900 text-white py-4 rounded-2xl font-black text-base hover:bg-slate-800 transition-all disabled:opacity-50 flex items-center justify-center gap-2 shadow-xl"
              >
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                Änderungen speichern
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </AppShell>
  );
};

/* ─── Section Card ─── */

function SectionCard({ label, icon, iconColor, expanded, onToggle, children }: {
  label: string; icon: React.ReactNode; iconColor: string; expanded: boolean; onToggle: () => void; children: React.ReactNode;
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
