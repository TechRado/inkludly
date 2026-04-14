import DsgvoNotice from "@/components/DsgvoNotice";
import HealthDataConsentDialog from "@/components/HealthDataConsentDialog";
import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import {
  User,
  Baby,
  X,
  Plus,
  ChevronDown,
  ChevronUp,
  Languages,
  Search,
  Check,
  LogOut,
  Wallet,
  PawPrint,
  Cigarette,
  Camera,
  Save,
  ChevronRight,
  Receipt,
  Info,
  Sparkles,
  ShieldCheck,
} from "lucide-react";
import AppShell from "@/components/AppShell";
import { motion, AnimatePresence } from "framer-motion";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";

import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogDescription } from "@/components/ui/dialog";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Switch } from "@/components/ui/switch";
import confetti from "canvas-confetti";
import type { Database } from "@/integrations/supabase/types";
import { encryptField } from "@/lib/encryption";
import { migrateChildEncryption } from "@/lib/encryptionMigration";

type Profile = Database["public"]["Tables"]["profiles"]["Row"];
type Child = Database["public"]["Tables"]["children"]["Row"];

const COMMON_LANGUAGES = [
  "Deutsch", "Englisch", "Französisch", "Spanisch", "Italienisch", "Türkisch",
  "Arabisch", "Polnisch", "Russisch", "Portugiesisch", "Niederländisch", "Griechisch",
  "Rumänisch", "Bulgarisch", "Kroatisch", "Serbisch", "Albanisch", "Kurdisch",
  "Persisch (Farsi)", "Ukrainisch", "Chinesisch", "Vietnamesisch", "Japanisch",
  "Gebärdensprache", "Leichte Sprache",
];

const CHILD_AVATARS = ["🦊", "🐻", "🐰", "🐱", "🐶", "🦁", "🐸", "🐧", "🦄", "🐼", "🐨", "🐯", "🦋", "🐢", "🐙", "🦖"];

const ElternProfile = () => {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();

  const [profile, setProfile] = useState<Profile | null>(null);
  const [children, setChildren] = useState<Child[]>([]);
  const [expandedSection, setExpandedSection] = useState<string | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [selectedLanguages, setSelectedLanguages] = useState<string[]>([]);
  const [langSearch, setLangSearch] = useState("");
  const [langPopoverOpen, setLangPopoverOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [showBoostModal, setShowBoostModal] = useState(false);

  const [editPostalCode, setEditPostalCode] = useState("");
  const [editCity, setEditCity] = useState("");
  const [editBio, setEditBio] = useState("");
  const [bioChanged, setBioChanged] = useState(false);

  const [showAddChild, setShowAddChild] = useState(false);
  const [newChildName, setNewChildName] = useState("");
  const [newChildBirthYear, setNewChildBirthYear] = useState("");
  const [newChildCareLevel, setNewChildCareLevel] = useState("");
  const [newChildInsuranceNumber, setNewChildInsuranceNumber] = useState("");
  const [newChildHealthInsurance, setNewChildHealthInsurance] = useState("");
  const [newChildAvatar, setNewChildAvatar] = useState("🦊");

  const [avatarPickerChildId, setAvatarPickerChildId] = useState<string | null>(null);
  const [completedTotal, setCompletedTotal] = useState(0);
  const [editExternalSpent, setEditExternalSpent] = useState("");
  const [boostActive, setBoostActive] = useState(false);
  const [hasHealthConsent, setHasHealthConsent] = useState(false);
  const [showConsentDialog, setShowConsentDialog] = useState(false);

  useEffect(() => {
    if (user) fetchData();
  }, [user]);

  const fetchData = async () => {
    if (!user) return;
    setLoading(true);
    const [profileRes, childrenRes, bookingsRes] = await Promise.all([
      supabase.from("profiles").select("*").eq("user_id", user.id).single(),
      supabase.from("children").select("*").eq("parent_id", user.id).order("created_at"),
      supabase.from("bookings").select("total_price").eq("parent_id", user.id).eq("status", "completed"),
    ]);
    if (profileRes.data) {
      const p = profileRes.data;
      setProfile(p);
      setEditPostalCode(p.postal_code || "");
      setEditCity(p.city || "");
      setEditBio(p.bio || "");
      setBioChanged(false);
      setEditExternalSpent(String((p as any).external_spent ?? 0));
      setBoostActive((p as any).budget_boost_active ?? false);
      setSelectedLanguages((p as any).languages ?? []);
    }
    if (childrenRes.data) {
      setChildren(childrenRes.data);
      // Lazy-migrate: encrypt any unencrypted child fields in background
      migrateChildEncryption(user.id).catch(() => {});
      // Check health data consent
      supabase.from("health_data_consents")
        .select("revoked_at")
        .eq("user_id", user.id)
        .eq("consent_type", "health_data_processing")
        .maybeSingle()
        .then(({ data }) => {
          setHasHealthConsent(!!data && !data.revoked_at);
        });
    }
    if (bookingsRes.data) {
      setCompletedTotal(bookingsRes.data.reduce((sum, b) => sum + (b.total_price || 0), 0));
    }
    setLoading(false);
  };

  const handleSaveProfile = async () => {
    if (!user || !profile) return;
    const extSpent = parseFloat(editExternalSpent) || 0;
    const { error } = await supabase
      .from("profiles")
      .update({
        postal_code: editPostalCode,
        city: editCity,
        bio: editBio,
        external_spent: extSpent,
        budget_boost_active: boostActive,
        languages: selectedLanguages,
      } as any)
      .eq("user_id", user.id);
    if (error) {
      toast.error("Fehler beim Speichern");
    } else {
      toast.success("Profil gespeichert");
      setIsEditing(false);
      setBioChanged(false);
      fetchData();
    }
  };

  const handleBoostToggle = async (newVal: boolean) => {
    if (!user || !profile) return;
    setBoostActive(newVal);
    const { error } = await supabase
      .from("profiles")
      .update({ budget_boost_active: newVal } as any)
      .eq("user_id", user.id);
    if (error) {
      toast.error("Fehler beim Speichern");
      setBoostActive(!newVal);
      return;
    }
    if (newVal) {
      confetti({ particleCount: 80, spread: 70, origin: { y: 0.6 }, colors: ["#4A7FB5", "#8FAE7E", "#F4A261"] });
      toast.success("Glückwunsch! Dein Budget wurde auf 2.499 € erhöht.");
    } else {
      toast("Budget-Boost deaktiviert. Basis-Budget: 1.612 €");
    }
  };

  const handleToggle = async (field: "has_pets" | "is_smoker", currentValue: boolean) => {
    if (!user || !profile) return;
    const newValue = !currentValue;
    const updateData = field === "has_pets" ? { has_pets: newValue } : { is_smoker: newValue };
    const { error } = await supabase.from("profiles").update(updateData).eq("user_id", user.id);
    if (error) {
      toast.error("Fehler beim Speichern");
    } else {
      setProfile({ ...profile, [field]: newValue });
    }
  };

  const handleSaveBio = async () => {
    if (!user || !profile) return;
    const { error } = await supabase.from("profiles").update({ bio: editBio }).eq("user_id", user.id);
    if (error) {
      toast.error("Fehler beim Speichern");
    } else {
      toast.success("Gespeichert");
      setBioChanged(false);
      setProfile({ ...profile, bio: editBio });
    }
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    const path = `${user.id}/${Date.now()}-${file.name}`;
    const { error: uploadError } = await supabase.storage.from("avatars").upload(path, file, { upsert: true });
    if (uploadError) {
      toast.error("Upload fehlgeschlagen");
      return;
    }
    const { data: urlData } = supabase.storage.from("avatars").getPublicUrl(path);
    await supabase.from("profiles").update({ avatar_url: urlData.publicUrl }).eq("user_id", user.id);
    toast.success("Profilbild aktualisiert");
    fetchData();
  };

  const handleChildAvatarSelect = async (childId: string, emoji: string) => {
    const { error } = await supabase.from("children").update({ avatar_url: emoji }).eq("id", childId);
    if (error) {
      toast.error("Fehler beim Speichern");
    } else {
      setChildren((prev) => prev.map((c) => (c.id === childId ? { ...c, avatar_url: emoji } : c)));
      setAvatarPickerChildId(null);
    }
  };

  const handleAddChild = async () => {
    if (!user || !newChildName.trim()) return;
    // Encrypt insurance_number before saving
    const [encInsNr, encInsurance] = await Promise.all([
      newChildInsuranceNumber ? encryptField(newChildInsuranceNumber, user.id) : Promise.resolve(null),
      newChildHealthInsurance ? encryptField(newChildHealthInsurance, user.id) : Promise.resolve(null),
    ]);
    const { error } = await supabase.from("children").insert({
      parent_id: user.id,
      first_name: newChildName.trim(),
      birth_year: newChildBirthYear ? parseInt(newChildBirthYear) : null,
      care_level: newChildCareLevel ? parseInt(newChildCareLevel) : null,
      insurance_number: encInsNr,
      health_insurance: encInsurance,
      avatar_url: newChildAvatar,
    });
    if (error) {
      toast.error("Fehler beim Hinzufügen");
    } else {
      toast.success("Kind hinzugefügt");
      setShowAddChild(false);
      setNewChildName("");
      setNewChildBirthYear("");
      setNewChildCareLevel("");
      setNewChildInsuranceNumber("");
      setNewChildHealthInsurance("");
      setNewChildAvatar("🦊");
      fetchData();
    }
  };

  const toggleSection = (id: string) => setExpandedSection(expandedSection === id ? null : id);

  const BUDGET_BASE = 1612;
  const BUDGET_BOOST = 887;
  const budgetTotal = boostActive ? BUDGET_BASE + BUDGET_BOOST : BUDGET_BASE;
  const externalSpent = parseFloat(editExternalSpent) || 0;
  const budgetUsed = externalSpent + completedTotal;
  const budgetRemaining = Math.max(0, budgetTotal - budgetUsed);
  const budgetPercent = budgetTotal > 0 ? Math.min((budgetUsed / budgetTotal) * 100, 110) : 0;
  const barColor = budgetPercent >= 100 ? "bg-rose-500" : budgetPercent >= 90 ? "bg-amber-500" : "bg-emerald-500";
  const barTextColor = budgetPercent >= 100 ? "text-rose-600" : budgetPercent >= 90 ? "text-amber-600" : "text-emerald-600";

  if (loading) {
    return (
      <AppShell>
        <div className="flex items-center justify-center min-h-[60vh]">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="space-y-6 max-w-2xl mx-auto p-4 pb-6">
        {/* HEADER */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-4">
            <div className="relative group">
              {profile?.avatar_url ? (
                <img src={profile.avatar_url} alt="Avatar" className="w-16 h-16 rounded-2xl object-cover shadow-lg" />
              ) : (
                <div className="w-16 h-16 rounded-2xl bg-slate-100 flex items-center justify-center shadow-lg">
                  <User className="w-7 h-7 text-slate-400" />
                </div>
              )}
              <label className="absolute inset-0 flex items-center justify-center bg-black/30 rounded-2xl opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer">
                <Camera className="w-5 h-5 text-white" />
                <input type="file" accept="image/*" className="hidden" onChange={handleAvatarUpload} />
              </label>
            </div>
            <div>
              <h2 className="text-2xl font-black text-slate-800 tracking-tight">Familienprofil</h2>
              <p className="text-sm text-slate-400 font-medium">{profile?.full_name || "Name nicht gesetzt"}</p>
            </div>
          </div>
          <button
            onClick={() => signOut()}
            className="p-3 rounded-2xl bg-slate-50 text-slate-400 hover:bg-red-50 hover:text-red-500 transition-all"
          >
            <LogOut className="w-5 h-5" />
          </button>
        </div>

        {/* SEKTION: FAMILIE */}
        <Section
          id="familie"
          label="Familie"
          icon={<Baby className="w-5 h-5" />}
          iconColor="text-rose-500"
          expanded={expandedSection === "familie"}
          onToggle={() => toggleSection("familie")}
        >
          <div className="p-6 space-y-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-black uppercase text-slate-400 tracking-widest">Allgemeine Infos</span>
              <button
                onClick={() => (isEditing ? handleSaveProfile() : setIsEditing(true))}
                className={`px-4 py-2 rounded-xl text-xs font-black transition-all ${isEditing ? "bg-emerald-500 text-white" : "bg-slate-100 text-slate-500"}`}
              >
                {isEditing ? (
                  <span className="flex items-center gap-1">
                    <Save className="w-3 h-3" /> Speichern
                  </span>
                ) : (
                  "Bearbeiten"
                )}
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[10px] font-black uppercase text-slate-400 ml-2">PLZ</label>
                <input
                  disabled={!isEditing}
                  value={editPostalCode}
                  onChange={(e) => setEditPostalCode(e.target.value)}
                  className="w-full p-3 bg-slate-50 border-2 border-transparent focus:border-slate-800 rounded-xl font-bold outline-none disabled:opacity-60 text-sm"
                  placeholder="z.B. 10115"
                />
              </div>
              <div>
                <label className="text-[10px] font-black uppercase text-slate-400 ml-2">Stadt</label>
                <input
                  disabled={!isEditing}
                  value={editCity}
                  onChange={(e) => setEditCity(e.target.value)}
                  className="w-full p-3 bg-slate-50 border-2 border-transparent focus:border-slate-800 rounded-xl font-bold outline-none disabled:opacity-60 text-sm"
                  placeholder="z.B. Berlin"
                />
              </div>
            </div>

            <div className="flex gap-3">
              <ToggleChip
                icon={<PawPrint className="w-4 h-4" />}
                label="Haustiere"
                active={profile?.has_pets ?? false}
                onToggle={() => handleToggle("has_pets", profile?.has_pets ?? false)}
              />
              <ToggleChip
                icon={<Cigarette className="w-4 h-4" />}
                label="Raucher"
                active={profile?.is_smoker ?? false}
                onToggle={() => handleToggle("is_smoker", profile?.is_smoker ?? false)}
              />
            </div>

            {/* Sprachen */}
            <div>
              <label className="text-[10px] font-black uppercase text-slate-400 ml-2 flex items-center gap-1">
                <Languages className="w-3 h-3" /> Sprachen
              </label>
              <div className="flex flex-wrap gap-2 mt-1">
                {selectedLanguages.map((lang) => (
                  <span
                    key={lang}
                    className="inline-flex items-center gap-1 px-3 py-1.5 bg-slate-900 text-white rounded-xl text-xs font-bold"
                  >
                    {lang}
                    <button onClick={() => setSelectedLanguages((prev) => prev.filter((l) => l !== lang))}>
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
                <Popover open={langPopoverOpen} onOpenChange={setLangPopoverOpen}>
                  <PopoverTrigger asChild>
                    <button className="inline-flex items-center gap-1 px-3 py-1.5 bg-slate-100 text-slate-500 rounded-xl text-xs font-bold hover:bg-slate-200 transition-colors">
                      <Plus className="w-3 h-3" /> Hinzufügen
                    </button>
                  </PopoverTrigger>
                  <PopoverContent className="w-64 p-2" align="start">
                    <div className="flex items-center gap-2 px-2 py-1 border-b border-slate-100 mb-1">
                      <Search className="w-3 h-3 text-slate-400" />
                      <input
                        value={langSearch}
                        onChange={(e) => setLangSearch(e.target.value)}
                        className="w-full text-sm outline-none bg-transparent"
                        placeholder="Suchen…"
                        autoFocus
                      />
                    </div>
                    <div className="max-h-[250px] overflow-y-auto p-1">
                      {COMMON_LANGUAGES.filter((l) => l.toLowerCase().includes(langSearch.toLowerCase())).map(
                        (lang) => (
                          <div
                            key={lang}
                            onClick={() => {
                              setSelectedLanguages((prev) =>
                                prev.includes(lang) ? prev.filter((l) => l !== lang) : [...prev, lang]
                              );
                            }}
                            className="flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-slate-50 cursor-pointer text-sm"
                          >
                            <div
                              className={`w-4 h-4 rounded border-2 flex items-center justify-center ${
                                selectedLanguages.includes(lang)
                                  ? "bg-slate-900 border-slate-900"
                                  : "border-slate-300"
                              }`}
                            >
                              {selectedLanguages.includes(lang) && <Check className="w-3 h-3 text-white" />}
                            </div>
                            {lang}
                          </div>
                        )
                      )}
                    </div>
                  </PopoverContent>
                </Popover>
              </div>
            </div>

            <div>
              <label className="text-[10px] font-black uppercase text-slate-400 ml-2">Über uns</label>
              <textarea
                value={editBio}
                onChange={(e) => {
                  setEditBio(e.target.value);
                  setBioChanged(e.target.value !== (profile?.bio || ""));
                }}
                rows={3}
                className="w-full p-3 bg-slate-50 border-2 border-transparent focus:border-slate-800 rounded-xl font-bold outline-none text-sm resize-none"
                placeholder="Erzähle etwas über eure Familie…"
              />
              {bioChanged && (
                <button
                  onClick={handleSaveBio}
                  className="mt-1 px-4 py-2 rounded-xl text-xs font-black bg-emerald-500 text-white hover:bg-emerald-600 transition-all"
                >
                  <span className="flex items-center gap-1">
                    <Save className="w-3 h-3" /> Speichern
                  </span>
                </button>
              )}
            </div>
          </div>
        </Section>

        {/* SEKTION: KINDER */}
        <Section
          id="kinder"
          label="Kind"
          icon={<Baby className="w-5 h-5" />}
          iconColor="text-blue-500"
          expanded={expandedSection === "kinder"}
          onToggle={() => toggleSection("kinder")}
        >
          <div className="p-6 space-y-4">
            {children.length === 0 && (
              <p className="text-sm text-slate-400 font-medium text-center py-4">Noch kein Kind hinterlegt.</p>
            )}
            {children.map((child) => (
              <div key={child.id} className="w-full p-4 bg-slate-50 rounded-2xl group">
                <div className="flex items-center gap-3">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setAvatarPickerChildId(avatarPickerChildId === child.id ? null : child.id);
                    }}
                    className="w-12 h-12 rounded-2xl bg-white shadow-sm flex items-center justify-center text-2xl hover:scale-105 transition-transform shrink-0"
                  >
                    {child.avatar_url || "🐻"}
                  </button>

                  <button onClick={() => navigate(`/kind/${child.id}`)} className="flex-1 text-left">
                    <p className="font-black text-slate-700">{child.first_name}</p>
                  </button>

                  <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-slate-500 shrink-0" />
                </div>

                <AnimatePresence>
                  {avatarPickerChildId === child.id && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      className="overflow-hidden"
                    >
                      <div className="grid grid-cols-8 gap-2 mt-3 pt-3 border-t border-slate-100">
                        {CHILD_AVATARS.map((emoji) => (
                          <button
                            key={emoji}
                            onClick={() => handleChildAvatarSelect(child.id, emoji)}
                            className={`w-10 h-10 rounded-xl flex items-center justify-center text-xl hover:scale-110 transition-transform ${child.avatar_url === emoji ? "bg-slate-800 shadow-lg" : "bg-white hover:bg-slate-100"}`}
                          >
                            {emoji}
                          </button>
                        ))}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            ))}

            {/* Consent dialog for health data */}
            <HealthDataConsentDialog
              open={showConsentDialog}
              userId={user?.id || ""}
              onConsent={() => {
                setShowConsentDialog(false);
                setHasHealthConsent(true);
                setShowAddChild(true);
              }}
              onCancel={() => setShowConsentDialog(false)}
            />

            <Dialog open={showAddChild} onOpenChange={setShowAddChild}>
              <DialogTrigger asChild>
                <button
                  onClick={(e) => {
                    if (!hasHealthConsent && children.length === 0) {
                      e.preventDefault();
                      setShowConsentDialog(true);
                    }
                  }}
                  className="w-full flex items-center justify-center gap-2 p-4 border-2 border-dashed border-slate-200 rounded-2xl text-slate-400 font-bold text-sm hover:border-slate-400 hover:text-slate-600 transition-all"
                >
                  <Plus className="w-4 h-4" /> Kind hinzufügen
                </button>
              </DialogTrigger>
              <DialogContent className="rounded-[1.5rem]">
                <DialogHeader>
                  <DialogTitle className="font-black text-slate-800">Neues Kind hinzufügen</DialogTitle>
                </DialogHeader>
                <div className="space-y-3 pt-2">
                  <div>
                    <label className="text-[10px] font-black uppercase text-slate-400 ml-2">Avatar</label>
                    <div className="grid grid-cols-8 gap-2 mt-1">
                      {CHILD_AVATARS.map((emoji) => (
                        <button
                          key={emoji}
                          type="button"
                          onClick={() => setNewChildAvatar(emoji)}
                          className={`w-10 h-10 rounded-xl flex items-center justify-center text-xl hover:scale-110 transition-transform ${newChildAvatar === emoji ? "bg-slate-800 shadow-lg" : "bg-slate-50 hover:bg-slate-100"}`}
                        >
                          {emoji}
                        </button>
                      ))}
                    </div>
                  </div>
                  <input
                    value={newChildName}
                    onChange={(e) => setNewChildName(e.target.value)}
                    className="w-full p-3 bg-slate-50 border-2 border-transparent focus:border-slate-800 rounded-xl font-bold outline-none text-sm"
                    placeholder="Vorname *"
                  />
                  <div className="grid grid-cols-2 gap-3">
                    <input
                      type="number"
                      value={newChildBirthYear}
                      onChange={(e) => setNewChildBirthYear(e.target.value)}
                      className="w-full p-3 bg-slate-50 border-2 border-transparent focus:border-slate-800 rounded-xl font-bold outline-none text-sm"
                      placeholder="Geburtsjahr"
                    />
                    <select
                      value={newChildCareLevel}
                      onChange={(e) => setNewChildCareLevel(e.target.value)}
                      className="w-full p-3 bg-slate-50 border-2 border-transparent focus:border-slate-800 rounded-xl font-bold outline-none text-sm"
                    >
                      <option value="">Pflegegrad</option>
                      {[1, 2, 3, 4, 5].map((l) => (
                        <option key={l} value={l}>
                          Pflegegrad {l}
                        </option>
                      ))}
                    </select>
                  </div>
                  <input
                    value={newChildHealthInsurance}
                    onChange={(e) => setNewChildHealthInsurance(e.target.value)}
                    className="w-full p-3 bg-slate-50 border-2 border-transparent focus:border-slate-800 rounded-xl font-bold outline-none text-sm"
                    placeholder="Krankenkasse"
                  />
                  <div className="relative">
                    <input
                      value={newChildInsuranceNumber}
                      onChange={(e) => setNewChildInsuranceNumber(e.target.value)}
                      className="w-full p-3 pr-10 bg-slate-50 border-2 border-transparent focus:border-slate-800 rounded-xl font-bold outline-none text-sm"
                      placeholder="Versicherungsnummer"
                    />
                    <ShieldCheck className="absolute right-3 top-1/2 -translate-y-1/2 w-3 h-3 text-emerald-500" />
                  </div>
                  <button
                    onClick={handleAddChild}
                    disabled={!newChildName.trim()}
                    className="w-full bg-slate-900 text-white py-3 rounded-2xl font-black hover:scale-[1.02] transition-transform disabled:opacity-40"
                  >
                    Kind speichern
                  </button>
                </div>
              </DialogContent>
            </Dialog>
          </div>
        </Section>

        {/* DSGVO Notice + Widerruf */}
        <DsgvoNotice />
        {hasHealthConsent && (
          <button
            onClick={async () => {
              if (!user) return;
              await supabase.from("health_data_consents").update({ revoked_at: new Date().toISOString() })
                .eq("user_id", user.id).eq("consent_type", "health_data_processing");
              setHasHealthConsent(false);
              toast.success("Einwilligung widerrufen. Gesundheitsdaten werden nicht mehr verarbeitet.");
            }}
            className="w-full text-xs text-rose-500 font-bold py-2 hover:text-rose-700 transition-colors"
          >
            Einwilligung zur Verarbeitung von Gesundheitsdaten widerrufen
          </button>
        )}

        {/* SEKTION: ABRECHNUNGSTOOL */}
        <Section
          id="billing"
          label="Abrechnungstool"
          icon={<Wallet className="w-5 h-5" />}
          iconColor="text-emerald-500"
          expanded={expandedSection === "billing"}
          onToggle={() => toggleSection("billing")}
        >
          <div className="p-6 space-y-5">
            {/* Budget Monitor */}
            <div className="p-5 bg-slate-50 rounded-[2.5rem] border-[3px] border-slate-200">
              <div className="flex items-center justify-between mb-1">
                <p className="text-[10px] font-black uppercase text-slate-500 tracking-widest">
                  Verhinderungspflege – Jahresbudget
                </p>
                {boostActive && (
                  <span className="text-[10px] font-black uppercase text-blue-500 flex items-center gap-1">
                    <Sparkles className="w-3 h-3" /> Boost aktiv
                  </span>
                )}
              </div>
              <div className="flex items-end justify-between mt-2">
                <p className={`text-2xl font-black ${barTextColor}`}>
                  {budgetRemaining.toFixed(2).replace(".", ",")} €
                </p>
                <p className="text-xs font-bold text-slate-400">
                  von {budgetTotal.toFixed(2).replace(".", ",")} €
                </p>
              </div>
              <div className="mt-3 h-3 bg-slate-200 rounded-full overflow-hidden">
                <motion.div
                  className={`h-full ${barColor} rounded-full`}
                  initial={{ width: 0 }}
                  animate={{ width: `${Math.min(100, budgetPercent)}%` }}
                  transition={{ duration: 0.8, ease: "easeOut" }}
                />
              </div>
              <div className="flex justify-between mt-2">
                <p className="text-[10px] font-bold text-slate-500">
                  Verbraucht: {budgetUsed.toFixed(2).replace(".", ",")} €
                </p>
                <p className={`text-[10px] font-bold ${barTextColor}`}>
                  Verfügbar: {budgetRemaining.toFixed(2).replace(".", ",")} €
                </p>
              </div>
              {externalSpent > 0 && (
                <p className="text-[10px] font-medium text-slate-400 mt-1">
                  Davon extern abgerechnet: {externalSpent.toFixed(2).replace(".", ",")} €
                </p>
              )}
            </div>

            {/* Budget-Boost Toggle */}
            <div className="p-4 rounded-[2.5rem] border-[3px] border-slate-200 bg-white flex items-center justify-between">
              <div className="flex items-center gap-3 flex-1">
                <div className="p-2 bg-blue-50 rounded-xl">
                  <Sparkles className="w-5 h-5 text-blue-500" />
                </div>
                <div className="flex-1">
                  <p className="font-black text-slate-700 text-sm">Budget-Boost: Kurzzeitpflege</p>
                  <p className="text-[10px] text-slate-400 font-medium">+887 € aus § 42 SGB XI</p>
                </div>
                <button
                  onClick={() => setShowBoostModal(true)}
                  className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center hover:bg-blue-50 transition-colors mr-2"
                >
                  <Info className="w-4 h-4 text-slate-400" />
                </button>
              </div>
              <Switch checked={boostActive} onCheckedChange={handleBoostToggle} />
            </div>

            {/* Budget-Einstellungen (Edit-Modus) */}
            {isEditing && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                className="p-4 rounded-[2.5rem] border-[3px] border-dashed border-slate-200 bg-slate-50/50 space-y-3"
              >
                <p className="text-[10px] font-black uppercase text-slate-400 tracking-widest ml-2">
                  Budget-Einstellungen
                </p>
                <div>
                  <label className="text-[10px] font-black uppercase text-slate-400 ml-2">
                    Bereits extern genutzt (€)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={editExternalSpent}
                    onChange={(e) => setEditExternalSpent(e.target.value)}
                    className="w-full p-3 bg-white border-2 border-transparent focus:border-slate-800 rounded-xl font-bold outline-none text-sm"
                    placeholder="z.B. 250.00"
                  />
                  <p className="text-[10px] text-slate-400 font-medium ml-2 mt-1">
                    Betrag, den du dieses Jahr schon außerhalb der App abgerechnet hast.
                  </p>
                </div>
              </motion.div>
            )}

            <button
              onClick={() => navigate("/abrechnung")}
              className="w-full flex items-center justify-center gap-2 py-4 bg-slate-900 text-white rounded-[2.5rem] font-black text-base hover:bg-slate-800 transition-all hover:scale-[1.02]"
            >
              <Receipt className="w-5 h-5" />
              Abrechnung →
            </button>
          </div>
        </Section>

        {/* Boost Info Modal */}
        <Dialog open={showBoostModal} onOpenChange={setShowBoostModal}>
          <DialogContent className="rounded-[2.5rem] border-[3px] border-slate-200 max-w-md">
            <DialogHeader>
              <DialogTitle className="font-black text-slate-800 text-lg flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-blue-500" />
                So sicherst du dir 887 € extra
              </DialogTitle>
              <DialogDescription className="text-slate-500 text-sm leading-relaxed pt-3">
                Wusstest du, dass du 50 % deines ungenutzten Kurzzeitpflege-Budgets (§ 42 SGB XI) für deine Sitter
                zu Hause nutzen kannst? Wir verrechnen dies automatisch für dich, sodass dein Budget von 1.612 € auf
                2.499 € steigt.
              </DialogDescription>
            </DialogHeader>
            <div className="p-4 bg-blue-50 rounded-2xl mt-2">
              <p className="text-xs font-bold text-blue-700">
                Unser Tool fügt den nötigen Antragstext direkt in dein PDF ein – du musst nichts extra formulieren.
              </p>
            </div>
            <button
              onClick={() => {
                setShowBoostModal(false);
                if (!boostActive) handleBoostToggle(true);
              }}
              className="w-full py-3 bg-slate-900 text-white rounded-2xl font-black text-sm hover:bg-slate-800 transition-all mt-2"
            >
              {boostActive ? "Verstanden" : "Budget-Boost jetzt aktivieren"}
            </button>
          </DialogContent>
        </Dialog>
        {/* DSGVO Notice + Widerruf */}
        <DsgvoNotice />
        {hasHealthConsent && (
          <button
            onClick={async () => {
              if (!user) return;
              await supabase.from("health_data_consents").update({ revoked_at: new Date().toISOString() })
                .eq("user_id", user.id).eq("consent_type", "health_data_processing");
              setHasHealthConsent(false);
              toast.success("Einwilligung widerrufen. Gesundheitsdaten werden nicht mehr verarbeitet.");
            }}
            className="w-full text-xs text-rose-500 font-bold py-2 hover:text-rose-700 transition-colors"
          >
            Einwilligung zur Verarbeitung von Gesundheitsdaten widerrufen
          </button>
        )}
      </div>
    </AppShell>
  );
};

/* ─── Shared sub-components ────────────────────────── */

function Section({
  id,
  label,
  icon,
  iconColor,
  expanded,
  onToggle,
  children,
}: {
  id: string;
  label: string;
  icon: React.ReactNode;
  iconColor: string;
  expanded: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}) {
  return (
    <div>
      <button
        onClick={onToggle}
        className={`w-full flex items-center justify-between p-5 rounded-[2.5rem] border-[3px] transition-all ${expanded ? "border-slate-800 bg-white shadow-xl" : "border-slate-50 bg-slate-50/50"}`}
      >
        <div className="flex items-center gap-4">
          <div className={`w-12 h-12 rounded-2xl flex items-center justify-center bg-white shadow-sm ${iconColor}`}>
            {icon}
          </div>
          <span className="font-black text-slate-700 text-lg">{label}</span>
        </div>
        {expanded ? <ChevronUp className="text-slate-400" /> : <ChevronDown className="text-slate-400" />}
      </button>
      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
          >
            {children}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function ToggleChip({
  icon,
  label,
  active,
  onToggle,
}: {
  icon: React.ReactNode;
  label: string;
  active: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      onClick={onToggle}
      className={`flex-1 flex items-center justify-center gap-2 p-3 rounded-2xl text-sm font-bold transition-all border-2 ${active ? "bg-slate-900 border-slate-900 text-white" : "bg-white border-slate-100 text-slate-400"}`}
    >
      {icon}
      {label}: {active ? "Ja" : "Nein"}
    </button>
  );
}

export default ElternProfile;
