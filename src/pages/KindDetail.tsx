import DsgvoNotice from "@/components/DsgvoNotice";
import { useState, useEffect, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import AppShell from "@/components/AppShell";
import {
  Loader2,
  Heart,
  MessageCircle,
  Shield,
  Save,
  ChevronDown,
  ChevronUp,
  StickyNote,
  Baby,
  Pencil,
  Check,
  ChevronsUpDown,
  X,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import type { Database } from "@/integrations/supabase/types";
import DiagnosisSelector from "@/components/DiagnosisSelector";
import { CRITICAL_DIAGNOSES, type CareNeedType } from "@/lib/diagnosisCategories";
import { getCareNeedLabel } from "@/lib/diagnosisHelpers";
import { encryptField, decryptField, isEncrypted } from "@/lib/encryption";
import { logAccess } from "@/lib/auditLog";
import HealthDataConsentDialog from "@/components/HealthDataConsentDialog";
import { useHealthDataConsent } from "@/hooks/useHealthDataConsent";
import { revokeChildHealthConsent } from "@/lib/dsgvo";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import LanguagePicker from "@/components/LanguagePicker";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { INSURANCE_CONTACTS } from "@/lib/insuranceContacts";
import { cn } from "@/lib/utils";
import { ChildSkillsPicker } from "@/components/SpecialSkillsPicker";
import { normalizeSkillKeys, SPECIAL_SKILL_LABELS, type SpecialSkillKey } from "@/lib/matchingCatalog";

type CommunicationType = Database["public"]["Enums"]["communication_type"];

const COMM_OPTIONS: { value: CommunicationType; label: string }[] = [
  { value: "nonverbal", label: "Nonverbal" },
  { value: "verbal", label: "Verbal" },
  { value: "talker", label: "Talker" },
  { value: "gebaerden", label: "Gebärden" },
];

const CHILD_AVATARS = ["🦊", "🐻", "🐰", "🐱", "🐶", "🦁", "🐸", "🐧", "🦄", "🐼", "🐨", "🐯", "🦋", "🐢", "🐙", "🦖"];



interface ChildData {
  id: string;
  first_name: string;
  birth_year: number | null;
  care_level: number | null;
  communication_methods: CommunicationType[];
  health_insurance: string | null;
  insurance_number: string | null;
  notes: string | null;
  avatar_url: string | null;
  allergic_to_pets?: boolean;
  smoke_sensitive?: boolean;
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
  const [showConsentDialog, setShowConsentDialog] = useState(false);
  const [showRevokeDialog, setShowRevokeDialog] = useState(false);
  const [revoking, setRevoking] = useState(false);
  const { hasConsent, isLoading: consentLoading, refresh: refreshConsent } = useHealthDataConsent(id ?? null);

  const [editName, setEditName] = useState("");
  const [editBirthYear, setEditBirthYear] = useState("");
  const [editCareLevel, setEditCareLevel] = useState("");
  const [editInsurance, setEditInsurance] = useState("");
  const [insuranceOpen, setInsuranceOpen] = useState(false);
  const [showManualInsurance, setShowManualInsurance] = useState(false);
  const [editInsuranceNr, setEditInsuranceNr] = useState("");
  const [editComm, setEditComm] = useState<CommunicationType[]>([]);
  const [editNotes, setEditNotes] = useState("");
  const [editAvatar, setEditAvatar] = useState("");
  const [showAvatarPicker, setShowAvatarPicker] = useState(false);
  const [editCareNeeds, setEditCareNeeds] = useState<CareNeedType[]>([]);
  const [editRequiredSkills, setEditRequiredSkills] = useState<SpecialSkillKey[]>([]);
  const [editSeverity, setEditSeverity] = useState<Record<string, "mild" | "moderate" | "intensive" | null>>({});
  const [editNativeLanguages, setEditNativeLanguages] = useState<string[]>([]);
  const [editLanguages, setEditLanguages] = useState<string[]>([]);
  const [editAllergicToPets, setEditAllergicToPets] = useState(false);
  const [editSmokeSensitive, setEditSmokeSensitive] = useState(false);

  const nameInputRef = useRef<HTMLInputElement>(null);
  const avatarButtonRef = useRef<HTMLButtonElement>(null);
  const prevIsEditingRef = useRef(false);

  useEffect(() => {
    const prev = prevIsEditingRef.current;
    if (!prev && isEditing) {
      // Entered edit mode → focus name
      requestAnimationFrame(() => {
        nameInputRef.current?.focus();
        nameInputRef.current?.select();
      });
    } else if (prev && !isEditing) {
      // Left edit mode (save or cancel) → focus avatar
      requestAnimationFrame(() => {
        avatarButtonRef.current?.focus();
      });
    }
    prevIsEditingRef.current = isEditing;
  }, [isEditing]);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      navigate("/auth");
      return;
    }
    if (!id) return;
    // DSGVO Art. 9: Per-Kind-Consent (Zweckbindung) muss bei JEDEM
    // Health-Data-View geprüft werden. Widerruf → Dialog erneut anzeigen.
    if (consentLoading || hasConsent === null) return;
    if (!hasConsent) {
      setShowConsentDialog(true);
      setLoading(false);
      return;
    }
    setShowConsentDialog(false);
    fetchChild();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, authLoading, id, hasConsent, consentLoading]);

  const fetchChild = async () => {
    if (!id || !user) return;
    setLoading(true);
    const [childRes, needsRes, skillsRes] = await Promise.all([
      supabase.from("children").select("*").eq("id", id).eq("parent_id", user.id).single(),
      supabase.from("child_care_needs").select("care_need_type, severity").eq("child_id", id),
      supabase.from("child_required_skills").select("skill_key").eq("child_id", id),
    ]);
    if (childRes.data) {
      const c = childRes.data as ChildData;
      const rawInsNr = c.insurance_number ?? "";
      const rawInsurance = c.health_insurance ?? "";
      const rawNotes = c.notes ?? "";
      if (isEncrypted(rawInsNr) || isEncrypted(rawInsurance) || isEncrypted(rawNotes)) setDecrypting(true);
      const [decInsNr, decInsurance, decNotes] = await Promise.all([
        rawInsNr ? decryptField(rawInsNr, user.id) : Promise.resolve(rawInsNr),
        rawInsurance ? decryptField(rawInsurance, user.id) : Promise.resolve(rawInsurance),
        rawNotes ? decryptField(rawNotes, user.id) : Promise.resolve(rawNotes),
      ]);
      const decChild = {
        ...c,
        insurance_number: decInsNr ?? "🔒 Gesichert",
        health_insurance: decInsurance ?? "🔒 Gesichert",
        notes: decNotes ?? "🔒 Gesichert",
      };
      setChild(decChild);
      setEditName(decChild.first_name);
      setEditBirthYear(decChild.birth_year?.toString() || "");
      setEditCareLevel(decChild.care_level?.toString() || "");
      setEditInsurance(decChild.health_insurance || "");
      const ins = decChild.health_insurance || "";
      setShowManualInsurance(!!ins && !INSURANCE_CONTACTS.some((c) => c.label === ins));
      setEditInsuranceNr(decChild.insurance_number || "");
      setEditComm(decChild.communication_methods || []);
      setEditNotes(decChild.notes || "");
      setEditAvatar(decChild.avatar_url || "🐻");
      setEditNativeLanguages((decChild as any).native_languages || []);
      setEditLanguages((decChild as any).languages || []);
      setEditAllergicToPets(!!(decChild as any).allergic_to_pets);
      setEditSmokeSensitive(!!(decChild as any).smoke_sensitive);
      setDecrypting(false);
      logAccess("view_child_diagnosis", "child", decChild.id, {
        has_insurance_nr: !!decInsNr,
        has_notes: !!decNotes,
      });
    }
    if (needsRes.data) {
      setEditCareNeeds(needsRes.data.map((n) => n.care_need_type) as CareNeedType[]);
      const sev: Record<string, "mild" | "moderate" | "intensive" | null> = {};
      for (const n of needsRes.data as any[]) {
        if (n.severity) sev[n.care_need_type] = n.severity;
      }
      setEditSeverity(sev);
    }
    if (skillsRes.data) {
      setEditRequiredSkills(normalizeSkillKeys(skillsRes.data.map((r) => r.skill_key)));
    }
    setLoading(false);
  };

  const handleSave = async () => {
    if (!child || !user || !id) return;
    setSaving(true);
    const [encInsNr, encInsurance, encNotes] = await Promise.all([
      editInsuranceNr ? encryptField(editInsuranceNr, user.id) : Promise.resolve(null),
      editInsurance ? encryptField(editInsurance, user.id) : Promise.resolve(null),
      editNotes ? encryptField(editNotes, user.id) : Promise.resolve(null),
    ]);
    const { error } = await supabase
      .from("children")
      .update({
        first_name: editName.trim() || child.first_name,
        birth_year: editBirthYear ? parseInt(editBirthYear) : null,
        care_level: editCareLevel ? parseInt(editCareLevel) : null,
        health_insurance: encInsurance,
        insurance_number: encInsNr,
        communication_methods: editComm,
        notes: encNotes,
        avatar_url: editAvatar,
        native_languages: editNativeLanguages,
        languages: editLanguages,
        allergic_to_pets: editAllergicToPets,
        smoke_sensitive: editSmokeSensitive,
      } as any)
      .eq("id", id)
      .eq("parent_id", user.id);
    if (error) {
      toast.error("Fehler beim Speichern");
      setSaving(false);
      return;
    }
    await supabase.from("child_care_needs").delete().eq("child_id", id);
    if (editCareNeeds.length > 0) {
      await supabase
        .from("child_care_needs")
        .insert(
          editCareNeeds.map((need) => ({
            child_id: id,
            care_need_type: need,
            severity: editSeverity[need] ?? null,
          })) as any,
        );
    }
    // #76: Fähigkeiten aus demselben Katalog wie bei den Sitter.
    const { error: skillsDelError } = await supabase.from("child_required_skills").delete().eq("child_id", id);
    const { error: skillsInsError } =
      !skillsDelError && editRequiredSkills.length > 0
        ? await supabase
            .from("child_required_skills")
            .insert(editRequiredSkills.map((skill_key) => ({ child_id: id, skill_key })))
        : { error: null };
    if (skillsDelError || skillsInsError) {
      toast.error("Fähigkeiten konnten nicht gespeichert werden");
      setSaving(false);
      fetchChild();
      return;
    }
    toast.success("Gespeichert ✅");
    setSaving(false);
    setIsEditing(false);
    fetchChild();
  };

  const toggleSection = (s: string) => setExpandedSection(expandedSection === s ? null : s);

  const toggleComm = (c: CommunicationType) => {
    if (!isEditing) return;
    setEditComm((prev) => (prev.includes(c) ? prev.filter((x) => x !== c) : [...prev, c]));
  };

  if (authLoading || loading) {
    return (
      <AppShell bgClassName="bg-[#FBF9F3]" backTo="/eltern/profil" title="Kind">
        <div className="flex items-center justify-center min-h-[60vh]">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      </AppShell>
    );
  }

  // Consent fehlt → nur Dialog zeigen, keine Health-Daten rendern.
  if (showConsentDialog && !child) {
    return (
      <AppShell bgClassName="bg-[#FBF9F3]" backTo="/eltern/profil" title="Einwilligung erforderlich">
        <div className="px-4 pt-8 text-center space-y-3">
          <Shield className="w-10 h-10 text-emerald-600 mx-auto" />
          <p className="font-bold text-slate-700">
            Zur Anzeige der Gesundheitsdaten dieses Kindes benötigen wir deine Einwilligung
            gemäß Art. 9 Abs. 2 lit. a DSGVO.
          </p>
          <p className="text-sm text-muted-foreground">
            Die Einwilligung kannst du jederzeit hier auf der Seite deines Kindes widerrufen.
          </p>
        </div>
        <HealthDataConsentDialog
          open={showConsentDialog}
          userId={user?.id || ""}
          childId={id ?? null}
          onConsent={() => {
            setShowConsentDialog(false);
            refreshConsent();
          }}
          onCancel={() => {
            setShowConsentDialog(false);
            navigate("/eltern/profil");
          }}
        />
      </AppShell>
    );
  }

  if (!child) {
    return (
      <AppShell bgClassName="bg-[#FBF9F3]" backTo="/eltern/profil">
        <div className="px-4 pt-8 text-center">
          <p className="text-muted-foreground">Kind nicht gefunden.</p>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell bgClassName="bg-[#FBF9F3]" backTo="/eltern/profil" title={child.first_name}>
      <div className="px-4 pt-4 pb-6 max-w-lg mx-auto space-y-4">
        {/* ── HEADER ── */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-center gap-4 mb-2"
        >
          <button
            ref={avatarButtonRef}
            onClick={() => isEditing && setShowAvatarPicker(!showAvatarPicker)}
            className={`w-16 h-16 rounded-full bg-white shadow-lg border-2 ring-2 ring-slate-100 flex items-center justify-center text-3xl transition-all ${
              isEditing
                ? "border-emerald-400 hover:scale-105 ring-emerald-200 cursor-pointer"
                : "border-slate-100"
            }`}
          >
            <span className="relative">
              {editAvatar}
              {isEditing && (
                <span className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-emerald-500 flex items-center justify-center text-xs text-white font-bold shadow-sm">
                  ✎
                </span>
              )}
            </span>
          </button>
          <div className="flex-1">
            <input
              ref={nameInputRef}
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              disabled={!isEditing}
              readOnly={!isEditing}
              className={`text-xl font-bold text-slate-800 tracking-tight bg-transparent outline-none border-b-2 w-full transition-colors ${
                isEditing
                  ? "border-slate-300 focus:border-slate-800"
                  : "border-transparent cursor-default"
              }`}
              placeholder="Name"
            />
          </div>
          <button
            onClick={() => {
              if (isEditing) {
                setIsEditing(false);
                fetchChild();
              } else {
                setIsEditing(true);
              }
            }}
            className={`p-3 rounded-2xl transition-all ${
              isEditing ? "bg-rose-500 text-white" : "bg-slate-50 text-slate-500 hover:bg-slate-100"
            }`}
          >
            {isEditing ? <X className="w-5 h-5" /> : <Pencil className="w-5 h-5" />}
          </button>
        </motion.div>

        {/* ── EDIT-MODE BANNER ── */}
        <AnimatePresence>
          {isEditing && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="flex items-center justify-between p-3 bg-slate-700 rounded-2xl text-white"
            >
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                <p className="text-xs font-bold">Bearbeitungsmodus</p>
              </div>
              <button
                onClick={handleSave}
                disabled={saving}
                className="px-4 py-1.5 rounded-xl text-xs font-bold bg-emerald-500 hover:bg-emerald-400 transition-colors flex items-center gap-1.5 disabled:opacity-50"
              >
                {saving
                  ? <Loader2 className="w-3 h-3 animate-spin" />
                  : <Save className="w-3 h-3" />
                }
                Speichern
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ── AVATAR PICKER ── */}
        <AnimatePresence>
          {showAvatarPicker && isEditing && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="overflow-hidden"
            >
              <div className="grid grid-cols-8 gap-2 p-3 bg-slate-50 rounded-2xl">
                {CHILD_AVATARS.map((emoji) => (
                  <button
                    key={emoji}
                    onClick={() => {
                      setEditAvatar(emoji);
                      setShowAvatarPicker(false);
                    }}
                    className={`w-10 h-10 rounded-xl flex items-center justify-center text-xl hover:scale-110 transition-transform ${
                      editAvatar === emoji ? "bg-slate-800 shadow-lg" : "bg-white hover:bg-slate-100"
                    }`}
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ── STAMMDATEN (inkl. Sprachen) ── */}
        <SectionCard
          label="Stammdaten"
          icon={<Baby className="w-5 h-5" />}
          iconBg="bg-sky-50"
          iconColor="text-sky-500"
          expanded={expandedSection === "stammdaten"}
          onToggle={() => toggleSection("stammdaten")}
          complete={!!editCareLevel && !!editInsurance && editNativeLanguages.length > 0}
        >
          <div className="p-5 space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold uppercase text-slate-500 ml-2">Geburtsjahr</label>
                <input
                  type="number"
                  disabled={!isEditing}
                  value={editBirthYear}
                  onChange={(e) => setEditBirthYear(e.target.value)}
                  className="w-full p-3 bg-slate-50 border-2 border-transparent focus:border-slate-800 rounded-xl font-bold outline-none text-sm disabled:opacity-60"
                  placeholder="z.B. 2018"
                />
              </div>
              <div>
                <label className="text-xs font-bold uppercase text-slate-500 ml-2">Pflegegrad</label>
                <select
                  disabled={!isEditing}
                  value={editCareLevel}
                  onChange={(e) => setEditCareLevel(e.target.value)}
                  className="w-full p-3 bg-slate-50 border-2 border-transparent focus:border-slate-800 rounded-xl font-bold outline-none text-sm disabled:opacity-60"
                >
                  <option value="">Kein PG</option>
                  {[1, 2, 3, 4, 5].map((l) => (
                    <option key={l} value={l}>
                      Pflegegrad {l}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Krankenkasse */}
            <div>
              <label className="text-xs font-bold uppercase text-slate-500 ml-2">Krankenkasse</label>
              {showManualInsurance ? (
                <>
                  <input
                    disabled={!isEditing}
                    value={editInsurance}
                    onChange={(e) => setEditInsurance(e.target.value)}
                    className="w-full p-3 bg-slate-50 border-2 border-transparent focus:border-slate-800 rounded-xl font-bold outline-none text-sm disabled:opacity-60"
                    placeholder="Name deiner Krankenkasse"
                  />
                  {isEditing && (
                    <button
                      type="button"
                      onClick={() => {
                        setShowManualInsurance(false);
                        setEditInsurance("");
                      }}
                      className="mt-1.5 ml-2 text-xs font-bold text-sky-600 hover:text-sky-700"
                    >
                      ← Aus Liste wählen
                    </button>
                  )}
                </>
              ) : (
                <>
                  <Popover open={insuranceOpen} onOpenChange={(o) => isEditing && setInsuranceOpen(o)}>
                    <PopoverTrigger asChild>
                      <button
                        type="button"
                        disabled={!isEditing}
                        role="combobox"
                        aria-expanded={insuranceOpen}
                        className="w-full flex items-center justify-between gap-2 p-3 bg-slate-50 border-2 border-transparent focus:border-slate-800 rounded-xl font-bold outline-none text-sm disabled:opacity-60 disabled:cursor-not-allowed"
                      >
                        <span className={cn("truncate text-left", !editInsurance && "text-slate-500 font-medium")}>
                          {editInsurance || "Krankenkasse wählen…"}
                        </span>
                        {isEditing && <ChevronsUpDown className="w-4 h-4 opacity-50 shrink-0" />}
                      </button>
                    </PopoverTrigger>
                    <PopoverContent
                      className="p-0 rounded-2xl w-[--radix-popover-trigger-width] min-w-[260px]"
                      align="start"
                    >
                      <Command>
                        <CommandInput placeholder="Kasse suchen…" className="h-10" />
                        <CommandList>
                          <CommandEmpty className="py-4 text-xs text-slate-500">Keine Kasse gefunden.</CommandEmpty>
                          <CommandGroup>
                            {INSURANCE_CONTACTS.map((c) => (
                              <CommandItem
                                key={c.key}
                                value={c.label}
                                onSelect={() => {
                                  setEditInsurance(c.label);
                                  setInsuranceOpen(false);
                                }}
                                className="rounded-xl text-sm"
                              >
                                <Check
                                  className={cn(
                                    "mr-2 h-4 w-4",
                                    editInsurance === c.label ? "opacity-100" : "opacity-0",
                                  )}
                                />
                                {c.label}
                              </CommandItem>
                            ))}
                          </CommandGroup>
                        </CommandList>
                      </Command>
                    </PopoverContent>
                  </Popover>
                  {isEditing && (
                    <button
                      type="button"
                      onClick={() => setShowManualInsurance(true)}
                      className="mt-1.5 ml-2 text-xs font-bold text-sky-600 hover:text-sky-700"
                    >
                      Andere Kasse eingeben →
                    </button>
                  )}
                </>
              )}
            </div>

            {/* Versicherungsnummer */}
            <div>
              <div className="flex items-center gap-1.5 ml-2">
                <label className="text-xs font-bold uppercase text-slate-500">Versicherungsnummer</label>
                <Shield className="w-3 h-3 text-emerald-500" />
              </div>
              {decrypting ? (
                <Skeleton className="h-11 w-full rounded-xl" />
              ) : (
                <input
                  disabled={!isEditing}
                  value={editInsuranceNr}
                  onChange={(e) => setEditInsuranceNr(e.target.value)}
                  className="w-full p-3 bg-slate-50 border-2 border-transparent focus:border-slate-800 rounded-xl font-bold outline-none text-sm disabled:opacity-60"
                  placeholder="Versicherungsnummer"
                />
              )}
            </div>

            {/* Sprachen — jetzt in Stammdaten */}
            <div className="space-y-2 pt-1">
              <label className="text-xs font-bold uppercase text-slate-500 ml-2">Sprachen</label>
              <LanguagePicker
                label="Muttersprache(n)"
                selected={editNativeLanguages}
                onChange={setEditNativeLanguages}
                badgeClassName="bg-emerald-500 text-white"
                disabled={!isEditing}
              />
              <LanguagePicker
                label="Weitere Sprachen"
                selected={editLanguages}
                onChange={setEditLanguages}
                disabled={!isEditing}
              />
            </div>

            {/* Empfindlichkeiten — Matching-relevant */}
            <div className="space-y-2 pt-1">
              <label className="text-xs font-bold uppercase text-slate-500 ml-2">
                Empfindlichkeiten (Matching-Filter)
              </label>
              <div className="space-y-2">
                <label
                  className={cn(
                    "flex items-start gap-3 p-3 rounded-xl border transition-colors",
                    editAllergicToPets ? "bg-amber-50 border-amber-200" : "bg-white border-slate-200",
                    !isEditing && "opacity-70 cursor-not-allowed",
                  )}
                >
                  <input
                    type="checkbox"
                    checked={editAllergicToPets}
                    disabled={!isEditing}
                    onChange={(e) => setEditAllergicToPets(e.target.checked)}
                    className="mt-0.5 w-4 h-4 accent-amber-500"
                  />
                  <div className="flex-1">
                    <p className="text-sm font-semibold text-slate-800">🐾 Allergisch gegen Tierhaare</p>
                    <p className="text-xs text-slate-500">Sitter mit Haustieren werden nicht angezeigt.</p>
                  </div>
                </label>

                <label
                  className={cn(
                    "flex items-start gap-3 p-3 rounded-xl border transition-colors",
                    editSmokeSensitive ? "bg-amber-50 border-amber-200" : "bg-white border-slate-200",
                    !isEditing && "opacity-70 cursor-not-allowed",
                  )}
                >
                  <input
                    type="checkbox"
                    checked={editSmokeSensitive}
                    disabled={!isEditing}
                    onChange={(e) => setEditSmokeSensitive(e.target.checked)}
                    className="mt-0.5 w-4 h-4 accent-amber-500"
                  />
                  <div className="flex-1">
                    <p className="text-sm font-semibold text-slate-800">🚭 Empfindlich gegen Rauch</p>
                    <p className="text-xs text-slate-500">Raucher-Sitter werden nicht angezeigt.</p>
                  </div>
                </label>
              </div>
            </div>
          </div>
        </SectionCard>

        {/* ── DIAGNOSEN & KOMMUNIKATION ── */}
        <SectionCard
          label="Diagnosen & Bedürfnisse"
          icon={<Heart className="w-5 h-5" />}
          iconBg="bg-rose-50"
          iconColor="text-rose-500"
          expanded={expandedSection === "diagnosen"}
          onToggle={() => toggleSection("diagnosen")}
          complete={editCareNeeds.length > 0 || editComm.length > 0 || editRequiredSkills.length > 0}
        >
          <div className="p-5 space-y-4">
            {/* Kommunikation — jetzt in Diagnosen */}
            <div>
              <p className="text-xs font-bold uppercase text-slate-500 mb-2">Kommunikation</p>
              <div className="flex flex-wrap gap-2">
                {COMM_OPTIONS.map((c) => {
                  const active = editComm.includes(c.value);
                  return (
                    <button
                      key={c.value}
                      onClick={() => toggleComm(c.value)}
                      disabled={!isEditing}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all border-2 disabled:cursor-default ${
                        active
                          ? "bg-sky-500 border-sky-500 text-white"
                          : `bg-white border-slate-100 text-slate-500 ${isEditing ? "hover:border-sky-200" : ""}`
                      }`}
                    >
                      {c.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Diagnosen */}
            <div>
              <p className="text-xs font-bold uppercase text-slate-500 mb-2">Diagnosen</p>
              {isEditing ? (
                <DiagnosisSelector
                  selected={editCareNeeds}
                  onChange={(next) => {
                    setEditCareNeeds(next);
                    // Drop severity for unselected needs
                    setEditSeverity((prev) => {
                      const out: typeof prev = {};
                      for (const k of next) if (prev[k]) out[k] = prev[k];
                      return out;
                    });
                  }}
                  severityMap={editSeverity}
                  onSeverityChange={(key, sev) =>
                    setEditSeverity((p) => ({ ...p, [key]: sev }))
                  }
                />
              ) : (
                <div className="space-y-2">
                  {editCareNeeds.length === 0 ? (
                    <p className="text-sm text-muted-foreground">Noch keine Diagnosen hinterlegt.</p>
                  ) : (
                    <>
                      <div className="flex flex-wrap gap-2">
                        {editCareNeeds.map((need) => {
                          const sev = editSeverity[need];
                          const label = getCareNeedLabel(need);
                          const sevLabel =
                            sev === "mild"
                              ? "mild"
                              : sev === "moderate"
                              ? "moderat"
                              : sev === "intensive"
                              ? "intensiv"
                              : null;
                          return (
                            <span
                              key={need}
                              className="px-3 py-1.5 rounded-xl text-xs font-bold bg-primary/10 text-primary border border-primary/20"
                            >
                              {label}
                              {sevLabel && (
                                <span className="ml-1.5 text-[10px] font-semibold opacity-70">· {sevLabel}</span>
                              )}
                            </span>
                          );
                        })}
                      </div>
                      {editCareNeeds.some((n) => CRITICAL_DIAGNOSES.includes(n)) && (
                        <div className="mt-3 p-3 rounded-2xl bg-amber-50 border border-amber-200 flex items-start gap-2">
                          <span className="text-sm shrink-0">⚠️</span>
                          <p className="text-xs text-amber-800 leading-snug">
                            Für Kinder mit Epilepsie, Diabetes Typ 1, Anaphylaxie oder Beatmungs-Bedürfnissen muss ein schriftlicher Notfallplan vorliegen und der Sitter muss vor dem ersten Einsatz informiert werden.
                          </p>
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>

            {/* #76: gleiche Liste und Reihenfolge wie im Sitter-Profil */}
            <div>
              <p className="text-xs font-bold uppercase text-slate-500 mb-1">Unser Kind braucht …</p>
              <p className="text-xs text-slate-500 mb-2">
                Wählt aus, was euer Kind braucht. Die Suche zeigt euch nur Sitter, die das können.
              </p>
              {isEditing ? (
                <ChildSkillsPicker selected={editRequiredSkills} onChange={setEditRequiredSkills} />
              ) : editRequiredSkills.length === 0 ? (
                <p className="text-sm text-muted-foreground">Noch nichts ausgewählt.</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {editRequiredSkills.map((k) => (
                    <span
                      key={k}
                      className="px-3 py-1.5 rounded-xl text-xs font-bold bg-sky-50 text-sky-700 border border-sky-100"
                    >
                      {SPECIAL_SKILL_LABELS[k]}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        </SectionCard>

        {/* ── NOTIZEN ── */}
        <SectionCard
          label="Notizen"
          icon={<StickyNote className="w-5 h-5" />}
          iconBg="bg-amber-50"
          iconColor="text-amber-500"
          expanded={expandedSection === "notizen"}
          onToggle={() => toggleSection("notizen")}
        >
          <div className="p-5">
            {!isEditing && !editNotes.trim() ? (
              <div className="p-3 rounded-xl bg-slate-50 text-slate-500 text-sm italic">
                Keine Notizen hinterlegt.
              </div>
            ) : (
              <textarea
                value={editNotes}
                onChange={(e) => setEditNotes(e.target.value)}
                disabled={!isEditing}
                rows={4}
                className={`w-full p-3 rounded-xl font-bold outline-none text-sm resize-none transition-colors ${
                  isEditing
                    ? "bg-slate-50 border-2 border-slate-200 focus:border-slate-800"
                    : "bg-transparent border-2 border-transparent"
                }`}
                placeholder="Besondere Hinweise, Routinen, Vorlieben…"
              />
            )}
          </div>
        </SectionCard>

        {/* Matching-CTA entfernt – redundant zur globalen Suche */}

        {!isEditing && editCareNeeds.length === 0 && (
          <div className="p-4 bg-amber-50 border-2 border-amber-200 rounded-pill text-center">
            <p className="text-sm font-bold text-amber-700">Diagnosen fehlen noch</p>
            <p className="text-xs text-amber-600 mt-1 leading-relaxed">
              Trage die Bedürfnisse von {child.first_name} ein damit wir passende Fachkräfte finden können.
            </p>
            <button
              onClick={() => {
                setIsEditing(true);
                setExpandedSection("diagnosen");
              }}
              className="mt-3 px-4 py-2 bg-amber-500 text-white rounded-xl text-xs font-bold hover:bg-amber-600 transition-colors"
            >
              Jetzt eintragen →
            </button>
          </div>
        )}

        {hasConsent && (
          <div className="pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setShowRevokeDialog(true)}
              className="w-full text-sm text-rose-600 hover:text-rose-700 font-semibold py-2"
            >
              Einwilligung &amp; Gesundheitsdaten widerrufen
            </button>
            <p className="text-xs text-muted-foreground text-center mt-1 leading-relaxed">
              Löscht Krankenkasse, Versichertennummer, Diagnosen, Förderbedarfe,
              Pflegegrad und Notizen dieses Kindes (DSGVO Art. 17).
            </p>
          </div>
        )}

        <AlertDialog open={showRevokeDialog} onOpenChange={setShowRevokeDialog}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Einwilligung widerrufen?</AlertDialogTitle>
              <AlertDialogDescription>
                Die Einwilligung zur Verarbeitung der Gesundheitsdaten von{" "}
                <strong>{child.first_name}</strong> wird widerrufen und alle
                gespeicherten Gesundheitsdaten (Krankenkasse,
                Versichertennummer, Diagnosen, Förderbedarfe, Pflegegrad, Notizen) werden unwiderruflich
                gelöscht (DSGVO Art. 17).
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={revoking}>Abbrechen</AlertDialogCancel>
              <AlertDialogAction
                disabled={revoking}
                onClick={async (e) => {
                  e.preventDefault();
                  if (!user || !id) return;
                  setRevoking(true);
                  const { error, healthDataDeleted } =
                    await revokeChildHealthConsent(user.id, id);
                  setRevoking(false);
                  if (error) {
                    toast.error(
                      "Widerruf fehlgeschlagen: " + (error.message ?? "Unbekannter Fehler"),
                    );
                    return;
                  }
                  if (healthDataDeleted) {
                    toast.success(
                      "Einwilligung widerrufen. Gesundheitsdaten wurden gelöscht.",
                    );
                  } else {
                    toast.success("Einwilligung widerrufen.");
                  }
                  setShowRevokeDialog(false);
                  refreshConsent();
                  navigate("/eltern/profil");
                }}
                className="bg-rose-600 hover:bg-rose-700"
              >
                {revoking ? "Wird widerrufen…" : "Endgültig widerrufen"}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        <DsgvoNotice />
      </div>
    </AppShell>
  );
};

/* ── SectionCard ── */
function SectionCard({
  label,
  icon,
  iconColor,
  iconBg = "bg-white",
  expanded,
  onToggle,
  children,
  complete,
}: {
  label: string;
  icon: React.ReactNode;
  iconColor: string;
  iconBg?: string;
  expanded: boolean;
  onToggle: () => void;
  children: React.ReactNode;
  complete?: boolean;
}) {
  return (
    <div>
      <button
        onClick={onToggle}
        className={`w-full flex items-center justify-between p-5 rounded-pill border-[3px] transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 ${
          expanded ? "border-emerald-300 bg-white shadow-lg" : "border-slate-100 bg-white/60"
        }`}
      >
        <div className="flex items-center gap-4">
          <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shadow-sm ${iconBg} ${iconColor}`}>
            {icon}
          </div>
          <div className="flex items-center gap-2">
            <span className="font-bold text-slate-700 text-base whitespace-nowrap">{label}</span>
            {complete !== undefined && (
              <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${complete ? "bg-emerald-400" : "bg-amber-300"}`} />
            )}
          </div>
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

export default KindDetail;
