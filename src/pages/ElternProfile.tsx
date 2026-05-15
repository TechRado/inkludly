import DsgvoNotice from "@/components/DsgvoNotice";
import HealthDataConsentDialog from "@/components/HealthDataConsentDialog";
import { checkHealthConsent, revokeHealthConsent } from "@/lib/dsgvo";
import { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
  User,
  Baby,
  Plus,
  ChevronDown,
  ChevronUp,
  Languages,
  LogOut,
  PawPrint,
  Cigarette,
  Camera,
  Save,
  ChevronRight,
  ShieldCheck,
  Pen,
} from "lucide-react";
import SignaturePad from "@/components/SignaturePad";
import SignatureLegalHint from "@/components/SignatureLegalHint";
import AppShell from "@/components/AppShell";
import { motion, AnimatePresence } from "framer-motion";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { loadProfilePrivate, saveProfilePrivate } from "@/lib/privateProfile";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import type { Database } from "@/integrations/supabase/types";
import { encryptField } from "@/lib/encryption";
import { migrateChildEncryption } from "@/lib/encryptionMigration";
import LanguagePicker from "@/components/LanguagePicker";

type Profile = Database["public"]["Tables"]["profiles"]["Row"];
type Child = Database["public"]["Tables"]["children"]["Row"];

const CHILD_AVATARS = ["🦊", "🐻", "🐰", "🐱", "🐶", "🦁", "🐸", "🐧", "🦄", "🐼", "🐨", "🐯", "🦋", "🐢", "🐙", "🦖"];

const ElternProfile = () => {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();

  const [profile, setProfile] = useState<Profile | null>(null);
  const [signatureData, setSignatureData] = useState<string | null>(null);
  const [children, setChildren] = useState<Child[]>([]);
  const [expandedSection, setExpandedSection] = useState<string | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [selectedLanguages, setSelectedLanguages] = useState<string[]>([]);
  const [selectedNativeLanguages, setSelectedNativeLanguages] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  const [editPostalCode, setEditPostalCode] = useState("");
  const [editCity, setEditCity] = useState("");
  const [editBio, setEditBio] = useState("");
  const [bioChanged, setBioChanged] = useState(false);

  // Pflichtdaten für Pflegekassen-Antrag (§ 39 SGB XI)
  const [editLastName, setEditLastName] = useState("");
  const [editStreet, setEditStreet] = useState("");
  const [editHouseNumber, setEditHouseNumber] = useState("");

  const [showAddChild, setShowAddChild] = useState(false);
  const [newChildName, setNewChildName] = useState("");
  const [newChildBirthYear, setNewChildBirthYear] = useState("");
  const [newChildCareLevel, setNewChildCareLevel] = useState("");
  const [newChildInsuranceNumber, setNewChildInsuranceNumber] = useState("");
  const [newChildHealthInsurance, setNewChildHealthInsurance] = useState("");
  const [newChildAvatar, setNewChildAvatar] = useState("🦊");

  const [avatarPickerChildId, setAvatarPickerChildId] = useState<string | null>(null);
  const [hasHealthConsent, setHasHealthConsent] = useState(false);
  const [showConsentDialog, setShowConsentDialog] = useState(false);

  useEffect(() => {
    if (user) fetchData();
  }, [user]);

  const fetchData = async () => {
    if (!user) return;
    setLoading(true);
    const [profileRes, childrenRes] = await Promise.all([
      supabase.from("profiles").select("*").eq("user_id", user.id).single(),
      supabase.from("children").select("*").eq("parent_id", user.id).order("created_at"),
    ]);
    if (profileRes.data) {
      const p = profileRes.data;
      setProfile(p);
      setEditPostalCode(p.postal_code || "");
      setEditCity(p.city || "");
      setEditBio(p.bio || "");
      setBioChanged(false);
      setSelectedLanguages((p as any).languages ?? []);
      setSelectedNativeLanguages((p as any).native_languages ?? []);
      // Nachname: separat in profiles.last_name; Fallback aus full_name (letzter Token)
      const existingLast = (p as any).last_name as string | null;
      if (existingLast && existingLast.trim()) {
        setEditLastName(existingLast);
      } else if (p.full_name) {
        const tokens = p.full_name.trim().split(/\s+/);
        setEditLastName(tokens.length > 1 ? tokens[tokens.length - 1] : "");
      } else {
        setEditLastName("");
      }
      loadProfilePrivate(user.id).then((pp) => {
        setSignatureData(pp.signature_data);
        setEditStreet(pp.street ?? "");
        setEditHouseNumber(pp.house_number ?? "");
      });
    }
    if (childrenRes.data) {
      setChildren(childrenRes.data);
      migrateChildEncryption(user.id).catch(() => {});
      checkHealthConsent(user.id).then(setHasHealthConsent);
      // Auto-open Kinder section if no children
      if (childrenRes.data.length === 0) {
        setExpandedSection("kinder");
      }
    }
    setLoading(false);
  };

  // Profil-Vollständigkeit
  const hasFullAddress = !!(editStreet && editHouseNumber && profile?.postal_code && profile?.city);
  const completenessScore = useMemo(() => {
    let score = 0;
    if (profile?.postal_code) score += 15;
    if (profile?.city) score += 5;
    if (children.length > 0) score += 15;
    if (children[0]?.care_level) score += 15;
    if (profile?.full_name) score += 5;
    if (editLastName) score += 10;
    if (editStreet && editHouseNumber) score += 15;
    if ((profile as any)?.languages?.length > 0) score += 10;
    if (profile?.bio) score += 10;
    return Math.min(100, score);
  }, [profile, children, editLastName, editStreet, editHouseNumber]);

  const completenessHint = useMemo(() => {
    if (children.length === 0) return "👶 Füge dein Kind hinzu um Fachkräfte zu finden.";
    if (!children[0]?.care_level) return "📋 Trage den Pflegegrad ein — er ist für das Matching nötig.";
    if (!profile?.postal_code) return "📍 PLZ fehlt — ohne sie finden wir keine Fachkräfte in deiner Nähe.";
    if (!editLastName) return "✍️ Nachname fehlt — wird für den Verhinderungspflege-Antrag benötigt.";
    if (!editStreet || !editHouseNumber) return "🏠 Straße & Hausnummer fehlen — werden für den Antrag benötigt.";
    return "Vervollständige dein Profil für bessere Matches.";
  }, [profile, children, editLastName, editStreet, editHouseNumber]);

  const handleSaveProfile = async () => {
    if (!user || !profile) return;
    // Vor- und Nachname zusammensetzen, Vorname = full_name minus letzter Token (falls vorhanden)
    const trimmedLast = editLastName.trim();
    const currentTokens = (profile.full_name || "").trim().split(/\s+/).filter(Boolean);
    const previousLast = ((profile as any).last_name as string | null)?.trim() || (currentTokens.length > 1 ? currentTokens[currentTokens.length - 1] : "");
    const firstName = (() => {
      if (currentTokens.length === 0) return "";
      // Wenn full_name bisher first+last enthielt, Vorname = alles bis auf letzten Token
      if (previousLast && currentTokens.length > 1 && currentTokens[currentTokens.length - 1] === previousLast) {
        return currentTokens.slice(0, -1).join(" ");
      }
      return profile.full_name || "";
    })();
    const composedFullName = trimmedLast
      ? `${firstName} ${trimmedLast}`.trim()
      : (profile.full_name || "");

    const { error } = await supabase
      .from("profiles")
      .update({
        postal_code: editPostalCode,
        city: editCity,
        bio: editBio,
        languages: selectedLanguages,
        native_languages: selectedNativeLanguages,
        last_name: trimmedLast || null,
        full_name: composedFullName,
      } as any)
      .eq("user_id", user.id);

    // Adresse in profiles_private (RLS: nur Owner)
    const { error: privErr } = await saveProfilePrivate(user.id, profile.id, {
      street: editStreet.trim(),
      house_number: editHouseNumber.trim(),
    });

    if (error || privErr) {
      toast.error("Fehler beim Speichern");
    } else {
      toast.success("Profil gespeichert");
      setIsEditing(false);
      setBioChanged(false);
      fetchData();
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
      toast.success("Kind hinzugefügt 🎉");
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

  if (loading) {
    return (
      <AppShell bgClassName="bg-gradient-to-br from-amber-50 via-white to-rose-50">
        <div className="flex items-center justify-center min-h-[60vh]">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell bgClassName="bg-gradient-to-br from-amber-50 via-white to-rose-50">
      <div className="space-y-5 max-w-2xl mx-auto p-4 pb-6">
        {/* ── HEADER ── */}
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-4">
            <div className="relative group">
              {profile?.avatar_url ? (
                <img src={profile.avatar_url} alt="Avatar" className="w-16 h-16 rounded-2xl object-cover shadow-lg" />
              ) : (
                <div className="w-16 h-16 rounded-2xl bg-slate-100 flex items-center justify-center shadow-lg">
                  <User className="w-7 h-7 text-slate-500" />
                </div>
              )}
              <label className="absolute inset-0 flex items-center justify-center bg-black/30 rounded-2xl opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer">
                <Camera className="w-5 h-5 text-white" />
                <input type="file" accept="image/*" className="hidden" onChange={handleAvatarUpload} />
              </label>
            </div>
            <div>
              <h2 className="text-2xl font-bold text-slate-800 tracking-tight">Familienprofil</h2>
              <p className="text-sm text-slate-500 font-medium">{profile?.full_name || "Name nicht gesetzt"}</p>
              {(profile as any)?.is_pioneer && (
                <span className="inline-flex items-center gap-1 mt-1 bg-violet-100 text-violet-700 border border-violet-200 rounded-full px-3 py-1 text-xs font-bold">
                  🛡️ Pionier der ersten Stunde
                </span>
              )}
            </div>
          </div>
        </div>

        {/* ── PROFIL-VOLLSTÄNDIGKEIT ── */}
        <div className="p-4 bg-white rounded-pill border-2 border-slate-100">
          <div className="flex items-center justify-between mb-2">
            <p className="text-xs font-bold text-slate-600">Profil-Vollständigkeit</p>
            <p className="text-xs font-bold text-emerald-600">{completenessScore}%</p>
          </div>
          <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${completenessScore}%` }}
              transition={{ duration: 0.6, ease: "easeOut" }}
              className="h-full bg-gradient-to-r from-emerald-400 to-sky-400 rounded-full"
            />
          </div>
          {completenessScore < 70 && <p className="text-xs text-slate-500 mt-2">{completenessHint}</p>}
          {completenessScore >= 100 && (
            <p className="text-xs text-emerald-600 font-bold mt-2">✅ Perfekt! Dein Profil ist vollständig.</p>
          )}
        </div>

        {/* ── SEKTION: FAMILIE ── */}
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
              <span className="text-xs font-bold uppercase text-slate-500 tracking-widest">Allgemeine Infos</span>
              <button
                onClick={() => (isEditing ? handleSaveProfile() : setIsEditing(true))}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                  isEditing ? "bg-emerald-500 text-white" : "bg-slate-100 text-slate-500"
                }`}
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

            <div>
              <label className="text-xs font-bold uppercase text-slate-500 ml-2">Nachname *</label>
              <input
                disabled={!isEditing}
                value={editLastName}
                onChange={(e) => setEditLastName(e.target.value)}
                className="w-full p-3 bg-slate-50 border-2 border-transparent focus:border-slate-800 rounded-xl font-bold outline-none disabled:opacity-60 text-sm"
                placeholder="z.B. Müller"
              />
            </div>

            <div className="grid grid-cols-[1fr_90px] gap-3">
              <div>
                <label className="text-xs font-bold uppercase text-slate-500 ml-2">Straße *</label>
                <input
                  disabled={!isEditing}
                  value={editStreet}
                  onChange={(e) => setEditStreet(e.target.value)}
                  className="w-full p-3 bg-slate-50 border-2 border-transparent focus:border-slate-800 rounded-xl font-bold outline-none disabled:opacity-60 text-sm"
                  placeholder="z.B. Hauptstraße"
                />
              </div>
              <div>
                <label className="text-xs font-bold uppercase text-slate-500 ml-2">Nr. *</label>
                <input
                  disabled={!isEditing}
                  value={editHouseNumber}
                  onChange={(e) => setEditHouseNumber(e.target.value)}
                  className="w-full p-3 bg-slate-50 border-2 border-transparent focus:border-slate-800 rounded-xl font-bold outline-none disabled:opacity-60 text-sm"
                  placeholder="12a"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold uppercase text-slate-500 ml-2">PLZ *</label>
                <input
                  disabled={!isEditing}
                  value={editPostalCode}
                  onChange={(e) => setEditPostalCode(e.target.value)}
                  className="w-full p-3 bg-slate-50 border-2 border-transparent focus:border-slate-800 rounded-xl font-bold outline-none disabled:opacity-60 text-sm"
                  placeholder="z.B. 10115"
                />
              </div>
              <div>
                <label className="text-xs font-bold uppercase text-slate-500 ml-2">Stadt *</label>
                <input
                  disabled={!isEditing}
                  value={editCity}
                  onChange={(e) => setEditCity(e.target.value)}
                  className="w-full p-3 bg-slate-50 border-2 border-transparent focus:border-slate-800 rounded-xl font-bold outline-none disabled:opacity-60 text-sm"
                  placeholder="z.B. Berlin"
                />
              </div>
            </div>

            <div className="text-xs leading-relaxed text-sky-700 bg-sky-50 border border-sky-100 rounded-xl p-2.5">
              ℹ️ Diese Daten werden für jeden Verhinderungspflege-Antrag (§ 39 SGB XI) automatisch eingefügt — du musst sie nur einmal pflegen.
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

            <div className="space-y-3">
              <label className="text-xs font-bold uppercase text-slate-500 ml-2 flex items-center gap-1">
                <Languages className="w-3 h-3" /> Sprachen
              </label>
              <LanguagePicker
                label="Muttersprache(n)"
                selected={selectedNativeLanguages}
                onChange={setSelectedNativeLanguages}
                badgeClassName="bg-emerald-500 text-white"
              />
              <LanguagePicker label="Weitere Sprachen" selected={selectedLanguages} onChange={setSelectedLanguages} />
            </div>

            <div>
              <label className="text-xs font-bold uppercase text-slate-500 ml-2">Über uns</label>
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
                  className="mt-1 px-4 py-2 rounded-xl text-xs font-bold bg-emerald-500 text-white hover:bg-emerald-600 transition-all"
                >
                  <span className="flex items-center gap-1">
                    <Save className="w-3 h-3" /> Speichern
                  </span>
                </button>
              )}
            </div>
          </div>
        </Section>

        {/* ── SEKTION: KINDER ── */}
        <Section
          id="kinder"
          label="Kind"
          icon={<Baby className="w-5 h-5" />}
          iconColor="text-sky-500"
          expanded={expandedSection === "kinder"}
          onToggle={() => toggleSection("kinder")}
        >
          <div className="p-6 space-y-4">
            {children.length === 0 && (
              <div className="text-center py-4">
                <p className="text-sm text-slate-500 font-medium">Noch kein Kind hinterlegt.</p>
                <p className="text-xs text-slate-600 mt-1">Füge dein Kind hinzu um passende Fachkräfte zu finden.</p>
              </div>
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
                    <p className="font-bold text-slate-700">{child.first_name}</p>
                    {/* Status-Badges */}
                    <div className="flex items-center gap-2 mt-1 flex-wrap">
                      {child.care_level ? (
                        <span className="text-xs font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full">
                          PG {child.care_level}
                        </span>
                      ) : (
                        <span className="text-xs font-bold text-amber-600 bg-amber-50 px-2 py-0.5 rounded-full">
                          ⚠️ Pflegegrad fehlt
                        </span>
                      )}
                      <span className="text-xs text-slate-500 font-medium">Diagnosen & Bedürfnisse →</span>
                    </div>
                  </button>

                  <ChevronRight className="w-4 h-4 text-slate-600 group-hover:text-slate-500 shrink-0" />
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
                            className={`w-10 h-10 rounded-xl flex items-center justify-center text-xl hover:scale-110 transition-transform ${
                              child.avatar_url === emoji ? "bg-slate-800 shadow-lg" : "bg-white hover:bg-slate-100"
                            }`}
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

            {/* Consent dialog */}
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
                    // FIX: Consent immer prüfen, nicht nur beim ersten Kind
                    if (!hasHealthConsent) {
                      e.preventDefault();
                      setShowConsentDialog(true);
                    }
                  }}
                  className="w-full flex items-center justify-center gap-2 p-4 border-2 border-dashed border-slate-200 rounded-2xl text-slate-500 font-bold text-sm hover:border-slate-400 hover:text-slate-600 transition-all"
                >
                  <Plus className="w-4 h-4" /> Kind hinzufügen
                </button>
              </DialogTrigger>
              <DialogContent className="rounded-card">
                <DialogHeader>
                  <DialogTitle className="font-bold text-slate-800">Neues Kind hinzufügen</DialogTitle>
                </DialogHeader>
                <div className="space-y-3 pt-2">
                  <div>
                    <label className="text-xs font-bold uppercase text-slate-500 ml-2">Avatar</label>
                    <div className="grid grid-cols-8 gap-2 mt-1">
                      {CHILD_AVATARS.map((emoji) => (
                        <button
                          key={emoji}
                          type="button"
                          onClick={() => setNewChildAvatar(emoji)}
                          className={`w-10 h-10 rounded-xl flex items-center justify-center text-xl hover:scale-110 transition-transform ${
                            newChildAvatar === emoji ? "bg-slate-800 shadow-lg" : "bg-slate-50 hover:bg-slate-100"
                          }`}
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
                    className="w-full bg-slate-900 text-white py-3 rounded-2xl font-bold hover:scale-[1.02] transition-transform disabled:opacity-40"
                  >
                    Kind speichern
                  </button>
                </div>
              </DialogContent>
            </Dialog>
          </div>
        </Section>

        {/* ── SEKTION: SIGNATUR ── */}
        <Section
          id="signatur"
          label="Deine Unterschrift"
          icon={<Pen className="w-5 h-5" />}
          iconColor="text-violet-500"
          expanded={expandedSection === "signatur"}
          onToggle={() => toggleSection("signatur")}
        >
          <div className="p-6">
            <div className="bg-sky-50 border border-sky-200 rounded-xl p-3 text-sm text-sky-900 space-y-2 mb-4">
              <p>
                Für <span className="font-bold">Pflegekassen-Abrechnungen (§39 SGB XI)</span> ist eine Unterschrift beider Parteien erforderlich. Du hast zwei gleichwertige Optionen:
              </p>
              <p>
                <span className="font-bold">✓ Digital bestätigen (empfohlen)</span><br />
                Beim Abschicken jeder Abrechnung bestätigst du mit Name + Zeitstempel + IP + PDF-Hash. Das ist rechtsgültig — eine zusätzlich gezeichnete Unterschrift ist nicht nötig.
              </p>
              <p>
                <span className="font-bold">✍ Handschriftlich auf eigenen Belegen</span><br />
                Wenn du deine Unterschrift unten zeichnest, kannst du sie auf ausgedruckte Belege oder den DRV-V0060-Antrag übertragen (dort ist Handschrift Pflicht, §126a BGB).
              </p>
            </div>
            <SignatureLegalHint variant="full" className="mb-4" />
            {signatureData ? (
              <div className="space-y-3">
                <p className="text-xs font-bold uppercase text-slate-500 tracking-widest">Gespeicherte Unterschrift</p>
                <div className="bg-white border-2 border-slate-100 rounded-2xl p-4 inline-block">
                  <img src={signatureData} alt="Unterschrift" className="max-h-[80px]" />
                </div>
                <button
                  onClick={async () => {
                    if (!user || !profile) return;
                    const { error } = await saveProfilePrivate(user.id, profile.id, { signature_data: null });
                    if (!error) {
                      setSignatureData(null);
                      toast.success("Unterschrift gelöscht");
                    }
                  }}
                  className="inline-flex items-center min-h-11 px-3 -mx-3 text-xs font-bold text-rose-600 hover:text-rose-700 rounded-lg transition-colors"
                >
                  Unterschrift löschen & neu zeichnen
                </button>
              </div>
            ) : (
              <>
                <p className="text-xs font-bold uppercase text-slate-500 tracking-widest mb-2">
                  Unterschrift zeichnen (optional)
                </p>
                <SignaturePad
                  onSave={async (base64) => {
                    if (!user || !profile) return;
                    const { error } = await saveProfilePrivate(user.id, profile.id, { signature_data: base64 });
                    if (error) {
                      toast.error("Fehler beim Speichern");
                    } else {
                      setSignatureData(base64);
                      toast.success("Unterschrift gespeichert ✍️");
                    }
                  }}
                  initialValue={signatureData}
                />
              </>
            )}
          </div>
        </Section>

        {/* ── DSGVO ── */}
        <DsgvoNotice />
        {hasHealthConsent && (
          <button
            onClick={async () => {
              if (!user) return;
              await revokeHealthConsent(user.id);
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

/* ── Sub-components ── */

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
        className={`w-full flex items-center justify-between p-5 rounded-pill border-[3px] transition-all ${
          expanded ? "border-slate-800 bg-white shadow-xl" : "border-slate-50 bg-slate-50/50"
        }`}
      >
        <div className="flex items-center gap-4">
          <div
            className={`w-12 h-12 rounded-full flex items-center justify-center shadow-sm ${iconColor} ${
              iconColor.includes("rose")
                ? "bg-rose-100"
                : iconColor.includes("sky")
                  ? "bg-sky-100"
                  : iconColor.includes("violet")
                    ? "bg-violet-100"
                    : "bg-white"
            }`}
          >
            {icon}
          </div>
          <span className="font-bold text-slate-700 text-lg">{label}</span>
        </div>
        {expanded ? <ChevronUp className="text-slate-500" /> : <ChevronDown className="text-slate-500" />}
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
      className={`flex-1 flex items-center justify-center gap-2 p-3 rounded-2xl text-sm font-bold transition-all border-2 ${
        active ? "bg-slate-900 border-slate-900 text-white" : "bg-white border-slate-100 text-slate-500"
      }`}
    >
      {icon}
      {label}: {active ? "Ja" : "Nein"}
    </button>
  );
}

export default ElternProfile;
