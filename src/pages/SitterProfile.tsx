import DsgvoNotice from "@/components/DsgvoNotice";
import VerifiedBadge from "@/components/VerifiedBadge";
import { Camera } from "lucide-react";
import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { loadProfilePrivate, saveProfilePrivate, loadSitterPrivate, saveSitterPrivate, SITTER_QUALIFICATION_LABEL, type SitterQualificationCategory } from "@/lib/privateProfile";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import AppShell from "@/components/AppShell";
import TrustScore from "@/components/TrustScore";
import { motion, AnimatePresence } from "framer-motion";
import {
  Shield,
  Upload,
  CheckCircle2,
  FileText,
  Sparkles,
  Star,
  AlertTriangle,
  Loader2,
  CalendarDays,
  Trash2,
  Clock,
  ChevronDown,
  User as UserIcon,
  FileBadge,
  Award,
  CalendarCheck,
  LogOut,
  ClipboardList,
  Heart,
  Info,
  Check,
  Circle,
  Languages,
  Cigarette,
  PawPrint,
  Search,
  X,
  Home,
  MapPin,
  Smile,
  Euro,
  ChevronRight,
  Archive,
  Pen,
  ShieldCheck,
} from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import type { Database } from "@/integrations/supabase/types";
import BookingManager from "@/components/BookingManager";
import SignatureSectionSitter from "@/components/SignatureSectionSitter";
import CompletedBookingsList from "@/components/CompletedBookingsList";
import CareNeedsSelector, { type CareNeedType } from "@/components/CareNeedsSelector";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import AiSkillSuggestions from "@/components/AiSkillSuggestions";
import { aiVerificationEnabled } from "@/config/flags";
import {
  FUEHRUNGSZEUGNIS_HEADING,
  FUEHRUNGSZEUGNIS_HINT,
  FUEHRUNGSZEUGNIS_STATUS_NONE,
  FUEHRUNGSZEUGNIS_STATUS_WAITING,
  FUEHRUNGSZEUGNIS_UPLOAD,
  MANUAL_REVIEW_LABEL,
  fuehrungszeugnisSitterStatusLabel,
} from "@/lib/verificationCopy";
import LanguagePicker from "@/components/LanguagePicker";
import ManualTrackingDialog from "@/components/ManualTrackingDialog";
import PendingTrackingsList from "@/components/PendingTrackingsList";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Progress } from "@/components/ui/progress";
import { fromPending } from "@/lib/pendingTables";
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
import { resizeImage } from "@/lib/imageResize";
import {
  validateBasics,
  validateAvailability,
  validateBilling,
  firstTabWithError,
  FIELD_TO_TAB,
} from "@/lib/sitterProfileValidation";


// Typen & Konstanten
type TimeSlotValue = "vormittags" | "nachmittags" | "abends" | "nachts";


const EDUCATION_OPTIONS = [
  { value: "integrationshelfer", label: "Integrationshelfer/in" },
  { value: "sonderpaedagogik", label: "Sonderpädagogik" },
  { value: "heilpaedagogik", label: "Heilpädagogik" },
  { value: "heilerziehungspflege", label: "Heilerziehungspflege" },
  { value: "fruehfoerderung", label: "Frühförderung" },
  { value: "erzieher", label: "Erzieher/in" },
  { value: "pflegefachkraft", label: "Pflegefachkraft" },
  { value: "ergotherapie", label: "Ergotherapie" },
  { value: "logopaedie", label: "Logopädie" },
  { value: "physiotherapie", label: "Physiotherapie" },
  { value: "sonstiges", label: "Sonstiges" },
];

const DAYS = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"];
const HOURS: { label: string; range: string; value: TimeSlotValue }[] = [
  { label: "Vormittags", range: "07:00 - 12:00", value: "vormittags" },
  { label: "Nachmittags", range: "12:00 - 17:00", value: "nachmittags" },
  { label: "Abends", range: "17:00 - 23:00", value: "abends" },
  { label: "Nachts", range: "23:00 - 07:00 (Folgetag)", value: "nachts" },
];

const COMMON_LANGUAGES = [
  "Deutsch", "Englisch", "Französisch", "Spanisch", "Italienisch", "Türkisch",
  "Arabisch", "Polnisch", "Russisch", "Portugiesisch", "Niederländisch",
  "Griechisch", "Rumänisch", "Bulgarisch", "Kroatisch", "Serbisch", "Albanisch",
  "Kurdisch", "Persisch (Farsi)", "Ukrainisch", "Chinesisch", "Vietnamesisch",
  "Japanisch", "Gebärdensprache", "Leichte Sprache",
].sort();

const SETTING_OPTIONS = [
  { value: "home", label: "Unterstützung zu Hause", icon: <Home className="w-5 h-5" /> },
  { value: "escort", label: "Begleitung zu Terminen", icon: <MapPin className="w-5 h-5" /> },
  { value: "leisure", label: "Freizeit & Ausflüge", icon: <Smile className="w-5 h-5" /> },
];

// Collapsible section wrapper with soft bg, icon bubble, and hover animation
interface SectionCollapsibleProps {
  icon: React.ReactNode;
  iconBg: string;
  sectionBg: string;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  defaultOpen?: boolean;
}

const SectionCollapsible = ({ icon, iconBg, sectionBg, title, subtitle, children, defaultOpen }: SectionCollapsibleProps) => (
  <Collapsible defaultOpen={defaultOpen} className={`rounded-2xl overflow-hidden border-0 ${sectionBg}`}>
    <motion.div whileHover={{ y: -2 }} transition={{ duration: 0.2 }}>
      <CollapsibleTrigger className="flex items-center justify-between w-full p-4 lg:p-5 transition-colors group cursor-pointer">
        <div className="flex items-center gap-3">
          <div className={`w-10 h-10 rounded-2xl flex items-center justify-center shadow-sm ${iconBg}`}>
            {icon}
          </div>
          <div className="text-left">
            <h2 className="font-bold text-slate-800 text-base lg:text-lg">{title}</h2>
            {subtitle && (
              <p className="text-xs text-slate-500 font-bold uppercase tracking-widest">{subtitle}</p>
            )}
          </div>
        </div>
        <ChevronDown className="w-5 h-5 text-slate-500 group-data-[state=open]:rotate-180 transition-transform" />
      </CollapsibleTrigger>
    </motion.div>
    <CollapsibleContent className="px-4 lg:px-5 pb-4 lg:pb-5">
      {children}
    </CollapsibleContent>
  </Collapsible>
);


const SitterProfile = () => {
  const { user, profile, roles, loading: authLoading, signOut } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  const [sitterProfile, setSitterProfile] = useState<any>(null);
  const [fuehrungszeugnisCurrent, setFuehrungszeugnisCurrent] = useState(false);
  const [fuehrungszeugnisViewedOn, setFuehrungszeugnisViewedOn] = useState<string | null>(null);
  const fzFileRef = useRef<HTMLInputElement>(null);
  const [documents, setDocuments] = useState<any[]>([]);
  const [careCompetencies, setCareCompetencies] = useState<CareNeedType[]>([]);
  const [verifiedCompetencies, setVerifiedCompetencies] = useState<Set<string>>(new Set());
  const [aiSuggestions, setAiSuggestions] = useState<CareNeedType[]>([]);
  const [timeSlots, setTimeSlots] = useState<{ day: number; slot: TimeSlotValue }[]>([]);
  const [educations, setEducations] = useState<{ id: string; education_type: string; label: string }[]>([]);
  
  const [selectedUploadEducation, setSelectedUploadEducation] = useState<string>("");
  const [isCareerChanger, setIsCareerChanger] = useState(false);

  const [selectedLanguages, setSelectedLanguages] = useState<string[]>([]);
  const [selectedNativeLanguages, setSelectedNativeLanguages] = useState<string[]>([]);
  const [settingPreference, setSettingPreference] = useState<string[]>([]);
  const [isSmoker, setIsSmoker] = useState<string>("no");
  const [isPetFriendly, setIsPetFriendly] = useState<string>("yes");
  const [langSearch, setLangSearch] = useState("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [showTrackingDialog, setShowTrackingDialog] = useState(false);
  const [trackingKey, setTrackingKey] = useState(0);

  const [fullName, setFullName] = useState("");
  const [lastName, setLastName] = useState("");
  const [bio, setBio] = useState("");
  const [city, setCity] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [experienceYears, setExperienceYears] = useState(0);
  const [hourlyRate, setHourlyRate] = useState("");
  const [maxRadius, setMaxRadius] = useState(10);
  const [signatureData, setSignatureData] = useState<string | null>(null);

  // Daten für Pflegekassen-Abrechnung (sitter_profiles_private)
  const [billingStreet, setBillingStreet] = useState("");
  const [billingHouseNumber, setBillingHouseNumber] = useState("");
  const [billingPostalCode, setBillingPostalCode] = useState("");
  const [billingCity, setBillingCity] = useState("");
  const [billingPhone, setBillingPhone] = useState("");
  const [billingEmail, setBillingEmail] = useState("");
  const [billingBirthDate, setBillingBirthDate] = useState<string>("");
  const [billingTaxId, setBillingTaxId] = useState("");
  const [billingQualCategory, setBillingQualCategory] = useState<SitterQualificationCategory>("");
  const [billingQualDescription, setBillingQualDescription] = useState("");

  // Tabs / validation / completion / dirty tracking
  const [activeTab, setActiveTab] = useState<string>(() => {
    if (typeof window === "undefined") return "profil";
    return localStorage.getItem("sitter-profile-tab") || "profil";
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [dirty, setDirty] = useState(false);
  const initialLoadDone = useRef(false);
  const [deleteDocId, setDeleteDocId] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined") localStorage.setItem("sitter-profile-tab", activeTab);
  }, [activeTab]);

  // Mark form dirty when relevant state changes after the initial load.
  useEffect(() => {
    if (!initialLoadDone.current) return;
    setDirty(true);
  }, [
    fullName, lastName, bio, city, postalCode, experienceYears, hourlyRate, maxRadius,
    selectedLanguages, selectedNativeLanguages, settingPreference, isSmoker, isPetFriendly,
    isCareerChanger, timeSlots, careCompetencies,
    billingStreet, billingHouseNumber, billingPostalCode, billingCity, billingPhone,
    billingEmail, billingBirthDate, billingTaxId, billingQualCategory, billingQualDescription,
  ]);

  // Warn before leaving with unsaved changes.
  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (!dirty) return;
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty]);

  useEffect(() => {
    if (!user) return;
    loadProfilePrivate(user.id).then((p) => setSignatureData(p.signature_data));
    loadSitterPrivate(user.id).then((sp) => {
      setBillingStreet(sp.street ?? "");
      setBillingHouseNumber(sp.house_number ?? "");
      setBillingPostalCode(sp.postal_code ?? "");
      setBillingCity(sp.city ?? "");
      setBillingPhone(sp.phone ?? "");
      setBillingEmail(sp.email ?? "");
      setBillingBirthDate(sp.birth_date ?? "");
      setBillingTaxId(sp.tax_id ?? "");
      setBillingQualCategory(sp.qualification_category ?? "");
      setBillingQualDescription(sp.qualification_description ?? "");
    });
  }, [user]);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      navigate("/auth");
      return;
    }
    fetchData();
  }, [user, authLoading]);

  const fetchData = async () => {
    if (!user || !profile) return;
    setLoading(true);

    const { data: sp } = await supabase.from("sitter_profiles").select("*").eq("profile_id", profile.id).single();

    if (sp) {
      const sitterData = sp as any;
      setSitterProfile(sitterData);
      const { data: release } = await fromPending("sitter_verification_effective")
        .select("is_verified, viewed_at")
        .eq("sitter_profile_id", sp.id)
        .maybeSingle();
      setFuehrungszeugnisCurrent(release?.is_verified === true);
      setFuehrungszeugnisViewedOn(release?.viewed_at ?? null);
      setExperienceYears(sitterData.experience_years ?? 0);
      setHourlyRate(sitterData.hourly_rate?.toString() ?? "");
      setMaxRadius(sitterData.max_radius_km ?? 10);
      setSelectedLanguages(sitterData.languages || []);
      setSelectedNativeLanguages(sitterData.native_languages || []);
      setSettingPreference(sitterData.setting_preference || []);
      setIsSmoker(sitterData.is_smoker ? "yes" : "no");
      setIsPetFriendly(sitterData.has_pets ? "yes" : "no");
      setIsCareerChanger(sitterData.is_career_changer ?? false);

      const { data: slots } = await supabase
        .from("sitter_time_slots")
        .select("day_of_week, time_slot")
        .eq("sitter_profile_id", sp.id);
      if (slots) setTimeSlots(slots.map((s) => ({ day: s.day_of_week, slot: s.time_slot as TimeSlotValue })));

      const { data: docs } = await supabase.from("sitter_documents").select("*").eq("sitter_profile_id", sp.id);
      if (docs) setDocuments(docs);

      const { data: comps } = await supabase
        .from("sitter_care_competencies")
        .select("care_need_type, is_ai_verified")
        .eq("sitter_profile_id", sp.id);
      if (comps) {
        setCareCompetencies(comps.map((c) => c.care_need_type as CareNeedType));
        setVerifiedCompetencies(new Set(comps.filter((c: any) => c.is_ai_verified).map((c) => c.care_need_type)));
      }

      const { data: suggestions } = await supabase
        .from("ai_skill_suggestions")
        .select("care_need_type")
        .eq("sitter_profile_id", sp.id)
        .eq("accepted", false);
      if (suggestions) setAiSuggestions(suggestions.map((s: any) => s.care_need_type as CareNeedType));

      const { data: edus } = await supabase
        .from("sitter_educations")
        .select("id, education_type, label")
        .eq("sitter_profile_id", sp.id);
      if (edus) setEducations(edus);
    }

    setFullName(profile.full_name || "");
    setLastName((profile as any).last_name || "");
    setBio(profile.bio || "");
    setCity(profile.city || "");
    setPostalCode(profile.postal_code || "");
    setAvatarUrl(profile.avatar_url || null);
    setLoading(false);
    // Allow dirty tracking after the initial state has been hydrated.
    setTimeout(() => { initialLoadDone.current = true; }, 0);
  };

  const toggleLanguage = (lang: string) => {
    if (selectedLanguages.includes(lang)) {
      setSelectedLanguages(selectedLanguages.filter((l) => l !== lang));
    } else {
      setSelectedLanguages([...selectedLanguages, lang]);
    }
  };

  const EXTRA_DOC_TYPES = [
    { value: "erste_hilfe_kind", label: "Erste Hilfe am Kind" },
    { value: "spezial_zertifikat", label: "Spezial-Zertifikat (PEG, UK, Autismus)" },
    { value: "fuehrungszeugnis", label: "Erweitertes Führungszeugnis" },
    { value: "arbeitszeugnis", label: "Arbeitszeugnis / Referenz" },
  ];

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>, forcedType?: string) => {
    const uploadType = forcedType || selectedUploadEducation;
    if (!e.target.files?.[0] || !user || !sitterProfile) return;
    if (!uploadType) {
      toast({ title: "Bitte wähle zuerst einen Dokumenttyp aus", variant: "destructive" });
      return;
    }

    const selectedEdu = forcedType ? undefined : educations.find((ed) => ed.id === uploadType);
    const selectedExtra = EXTRA_DOC_TYPES.find((d) => d.value === uploadType);

    if (!selectedEdu && !selectedExtra) return;

    const file = e.target.files[0];
    setUploadingDoc(true);
    const filePath = `${user.id}/${Date.now()}_${file.name}`;
    const { error: uploadError } = await supabase.storage.from("sitter-documents").upload(filePath, file);
    if (uploadError) {
      toast({ title: "Upload fehlgeschlagen", variant: "destructive" });
      setUploadingDoc(false);
      return;
    }

    const docType = selectedExtra ? selectedExtra.value : "qualification";
    const docLabel = selectedExtra ? selectedExtra.label : selectedEdu!.label;

    const { data: docData } = await supabase
      .from("sitter_documents")
      .insert({
        sitter_profile_id: sitterProfile.id,
        file_path: filePath,
        document_type: docType,
        education_id: selectedEdu?.id || null,
        education_label: docLabel,
      })
      .select("id")
      .single();

    if (docData) {
      const manual = !aiVerificationEnabled || docType === "fuehrungszeugnis";
      if (manual) {
        toast({
          title: docType === "fuehrungszeugnis" ? FUEHRUNGSZEUGNIS_STATUS_WAITING : MANUAL_REVIEW_LABEL,
        });
      } else {
        toast({
          title: "KI-Vorschlag wird erstellt…",
          description: "Das Ergebnis ist nur ein Vorschlag. Verifiziert wird das Profil erst nach Freigabe durch das Team.",
        });
      }
      supabase.functions.invoke("verify-certificate", {
        body: { document_id: docData.id },
      }).then(({ data, error }) => {
        if (!aiVerificationEnabled || data?.manual_review || docType === "fuehrungszeugnis") {
          fetchData();
          return;
        }
        if (error) {
          console.error("AI verification error:", error);
          toast({ title: "Prüfung fehlgeschlagen", variant: "destructive" });
          return;
        }
        if (data?.success) {
          const sugCount = data.suggested_competencies?.length || 0;
          if (sugCount > 0) {
            toast({
              title: "Mögliche Kompetenzen erkannt",
              description: `${sugCount} Kompetenz${sugCount !== 1 ? "en" : ""} als Vorschlag erkannt. Eine Verifizierung erfolgt erst durch das inkludly-Team.`,
            });
          } else {
            toast({
              title: "KI-Vorschlag gespeichert",
              description: `Qualifikation: ${data.data?.qualification_type || "–"} (Confidence: ${data.data?.confidence_score || 0}%). Noch nicht verifiziert.`,
            });
          }
          fetchData();
        }
      });
    }

    fetchData();
    setUploadingDoc(false);
    setSelectedUploadEducation("");
  };

  const handleAcceptSuggestion = async (skill: CareNeedType) => {
    if (!aiVerificationEnabled || !sitterProfile) return;
    if (!careCompetencies.includes(skill)) {
      setCareCompetencies([...careCompetencies, skill]);
    }
    setAiSuggestions((prev) => prev.filter((s) => s !== skill));
    await supabase.from("ai_skill_suggestions").update({ accepted: true })
      .eq("sitter_profile_id", sitterProfile.id).eq("care_need_type", skill);
  };

  const handleAcceptAllSuggestions = async () => {
    if (!aiVerificationEnabled || !sitterProfile) return;
    const newComps = [...careCompetencies];
    for (const skill of aiSuggestions) {
      if (!newComps.includes(skill)) newComps.push(skill);
    }
    setCareCompetencies(newComps);
    setAiSuggestions([]);
    await supabase.from("ai_skill_suggestions").update({ accepted: true })
      .eq("sitter_profile_id", sitterProfile.id).eq("accepted", false);
  };

  const handleToggleEducation = async (eduType: string, label: string) => {
    if (!sitterProfile) return;
    const existing = educations.find((e) => e.education_type === eduType);
    if (existing) {
      await supabase.from("sitter_educations").delete().eq("id", existing.id);
      setEducations(educations.filter((e) => e.id !== existing.id));
    } else {
      const { data } = await supabase
        .from("sitter_educations")
        .insert({ sitter_profile_id: sitterProfile.id, education_type: eduType, label })
        .select("id, education_type, label")
        .single();
      if (data) setEducations([...educations, data]);
    }
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files?.[0] || !user || !profile) return;
    const file = e.target.files[0];
    if (!file.type.startsWith("image/")) {
      toast({ title: "Bitte wähle ein Bild aus (JPG, PNG, WebP)", variant: "destructive" });
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast({ title: "Bild zu groß (max 5 MB)", variant: "destructive" });
      return;
    }
    setUploadingAvatar(true);
    try {
      // Client-side resize to 400x400 WebP keeps storage tiny.
      const resized = await resizeImage(file, 400, 400, 0.85);
      const filePath = `${user.id}/avatar.webp`;
      const { error: uploadError } = await supabase.storage
        .from("avatars")
        .upload(filePath, resized, { upsert: true, contentType: "image/webp" });
      if (uploadError) throw uploadError;
      const { data: urlData } = supabase.storage.from("avatars").getPublicUrl(filePath);
      const publicUrl = `${urlData.publicUrl}?t=${Date.now()}`;
      await supabase.from("profiles").update({ avatar_url: publicUrl }).eq("user_id", user.id);
      setAvatarUrl(publicUrl);
      setErrors((p) => { const c = { ...p }; delete c.avatar; return c; });
      toast({ title: "Profilbild aktualisiert ✓" });
    } catch (err: any) {
      toast({ title: "Upload fehlgeschlagen", description: err.message, variant: "destructive" });
    } finally {
      setUploadingAvatar(false);
      if (avatarInputRef.current) avatarInputRef.current.value = "";
    }
  };

  const handleSaveAll = async () => {
    if (!user || !sitterProfile) return;

    // Always save — validation only marks fields visually + shows a soft hint.
    const basics = validateBasics({ fullName, city, bio, avatarUrl });
    const availability = validateAvailability(timeSlots);
    const billing = validateBilling({
      street: billingStreet, houseNumber: billingHouseNumber, postalCode: billingPostalCode,
      city: billingCity, phone: billingPhone, email: billingEmail,
      birthDate: billingBirthDate, taxId: billingTaxId, qualCategory: billingQualCategory,
    });
    const merged = { ...basics.errors, ...availability.errors, ...billing.errors };
    setErrors(merged);

    setSaving(true);
    try {
      await supabase
        .from("profiles")
        .update({ full_name: fullName, last_name: lastName || null, bio, city, postal_code: postalCode })
        .eq("user_id", user.id);

      await saveSitterPrivate(user.id, sitterProfile.id, {
        street: billingStreet || null,
        house_number: billingHouseNumber || null,
        postal_code: billingPostalCode || null,
        city: billingCity || null,
        phone: billingPhone || null,
        email: billingEmail || null,
        birth_date: billingBirthDate || null,
        tax_id: billingTaxId || null,
        qualification_category: billingQualCategory,
        qualification_description: billingQualDescription || null,
      });

      const updateData: any = {
        experience_years: experienceYears,
        hourly_rate: hourlyRate ? parseFloat(hourlyRate) : null,
        languages: selectedLanguages,
        native_languages: selectedNativeLanguages,
        setting_preference: settingPreference,
        is_smoker: isSmoker === "yes",
        has_pets: isPetFriendly === "yes",
        max_radius_km: maxRadius,
        is_career_changer: isCareerChanger,
      };

      await supabase.from("sitter_profiles").update(updateData).eq("id", sitterProfile.id);

      await supabase.from("sitter_time_slots").delete().eq("sitter_profile_id", sitterProfile.id);
      if (timeSlots.length > 0) {
        await supabase
          .from("sitter_time_slots")
          .insert(
            timeSlots.map((s) => ({ sitter_profile_id: sitterProfile.id, day_of_week: s.day, time_slot: s.slot })),
          );
      }

      // is_ai_verified bleibt serverseitig erhalten: bestehende Zeilen nicht
      // loeschen und neu einfuegen, neue Kompetenzen ohne das Flag anlegen.
      const { data: existingComps, error: compLoadError } = await supabase
        .from("sitter_care_competencies")
        .select("id, care_need_type")
        .eq("sitter_profile_id", sitterProfile.id);
      if (compLoadError) throw compLoadError;

      const selectedCompetencies = new Set(careCompetencies);
      const existingTypes = new Set((existingComps ?? []).map((c) => c.care_need_type));
      const removeIds = (existingComps ?? [])
        .filter((c) => !selectedCompetencies.has(c.care_need_type))
        .map((c) => c.id);
      if (removeIds.length > 0) {
        const { error: delErr } = await supabase.from("sitter_care_competencies").delete().in("id", removeIds);
        if (delErr) throw delErr;
      }

      const toInsert = careCompetencies.filter((c) => !existingTypes.has(c));
      if (toInsert.length > 0) {
        const { error: insErr } = await supabase.from("sitter_care_competencies").insert(
          toInsert.map((c) => ({
            sitter_profile_id: sitterProfile.id,
            care_need_type: c,
          })),
        );
        if (insErr) throw insErr;
      }

      setDirty(false);
      const errorCount = Object.keys(merged).length;
      if (errorCount > 0) {
        const tab = firstTabWithError(merged);
        if (tab) setActiveTab(tab);
        toast({
          title: "Gespeichert — aber Profil noch unvollständig",
          description: `${errorCount} Feld(er) fehlen noch. Eltern sehen dein Profil erst, wenn alles ausgefüllt ist.`,
        });
      } else {
        toast({ title: "Alles sicher gespeichert! ✨" });
        setErrors({});
      }
    } catch (e) {
      toast({ title: "Fehler beim Speichern", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  // Inline field-error helpers (red border + message under the input).
  const errCls = (key: string) =>
    errors[key] ? "rounded-xl bg-white/70 border-rose-400 ring-1 ring-rose-200" : "rounded-xl bg-white/70";
  const ErrText = ({ k }: { k: string }) =>
    errors[k] ? <p className="text-xs text-rose-600 font-medium mt-1">{errors[k]}</p> : null;

  const hasName = !!fullName;
  const hasAvatar = !!avatarUrl;
  const hasBio = bio.length > 20;
  const hasDocs = documents.some((d) => d.validation_status === "validated");
  const trustScoreValue =
    (hasName ? 10 : 0) +
    (hasAvatar ? 10 : 0) +
    (hasBio ? 20 : 0) +
    (hasDocs ? 40 : 0) +
    Math.min(experienceYears * 4, 20);

  if (loading)
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <Loader2 className="w-10 h-10 animate-spin text-rose-400" />
      </div>
    );

  return (
    <AppShell bgClassName="bg-[#FBF9F3]">
      <div className="px-4 lg:px-6 pt-4 pb-36 max-w-5xl mx-auto">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 lg:gap-8">
          {/* MAIN CONTENT */}
          <div className="lg:col-span-2 space-y-8">
            {/* AVATAR & NAME */}
            <div className="flex flex-col items-center py-4 text-center">
              <div className="relative w-32 h-32 lg:w-48 lg:h-48">
                <input
                  ref={avatarInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleAvatarUpload}
                />
                <button
                  type="button"
                  onClick={() => avatarInputRef.current?.click()}
                  className="group w-full h-full rounded-full overflow-hidden shadow-xl ring-4 ring-white bg-gradient-to-br from-rose-100 to-amber-100 flex items-center justify-center relative cursor-pointer"
                  disabled={uploadingAvatar}
                >
                  {avatarUrl ? (
                    <img src={avatarUrl} className="w-full h-full object-cover" />
                  ) : (
                    <UserIcon className="w-20 h-20 text-white" />
                  )}
                  {/* Hover overlay */}
                  <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center rounded-full">
                    <div className="flex flex-col items-center gap-1 text-white">
                      <Camera className="w-6 h-6" />
                      <span className="text-xs font-medium">Foto ändern</span>
                    </div>
                  </div>
                  {/* Upload spinner */}
                  {uploadingAvatar && (
                    <div className="absolute inset-0 bg-black/50 flex items-center justify-center rounded-full">
                      <Loader2 className="w-8 h-8 text-white animate-spin" />
                    </div>
                  )}
                </button>
                {/* Verified Badge */}
                {fuehrungszeugnisCurrent && (
                  <div className="absolute -bottom-1 -right-1 z-10">
                    <VerifiedBadge
                      verificationStatus="manual_approved"
                      viewedOn={fuehrungszeugnisViewedOn}
                      fullName={fullName}
                      experienceYears={experienceYears}
                      size="lg"
                    />
                  </div>
                )}
              </div>
              <h2 className="text-2xl lg:text-3xl font-bold text-slate-800 mt-4 lg:mt-6 tracking-tight">{fullName || "Dein Name"}</h2>
              {(profile as any)?.is_pioneer && (
                <span className="inline-flex items-center gap-1 mt-2 bg-violet-100 text-violet-700 border border-violet-200 rounded-full px-3 py-1 text-xs font-bold">
                  🛡️ Pionier der ersten Stunde
                </span>
              )}
            </div>

            {/* ─── SEKTION: MANAGEMENT ─── */}
            <div className="space-y-3">
              <h3 className="text-xs font-bold text-slate-500 uppercase tracking-[0.2em] px-1">Management</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <SectionCollapsible
                  icon={<CalendarCheck className="w-5 h-5 text-amber-600" />}
                  iconBg="bg-amber-100"
                  sectionBg="bg-amber-50/40"
                  title="Offene Anfragen"
                >
                  <BookingManager sitterProfileId={sitterProfile?.id} />
                </SectionCollapsible>

              <SectionCollapsible
                  icon={<Archive className="w-5 h-5 text-slate-500" />}
                  iconBg="bg-slate-100"
                  sectionBg="bg-slate-50/60"
                  title="Einsatz-Archiv"
                >
                  <CompletedBookingsList role="sitter" id={sitterProfile?.id} />
                </SectionCollapsible>

                <SectionCollapsible
                  icon={<ClipboardList className="w-5 h-5 text-violet-600" />}
                  iconBg="bg-violet-100"
                  sectionBg="bg-violet-50/40"
                  title="Einsatz-Nacherfassungen"
                >
                  <PendingTrackingsList key={trackingKey} onUpdate={() => setTrackingKey((k) => k + 1)} />
                  <Button
                    variant="outline"
                    onClick={() => setShowTrackingDialog(true)}
                    className="w-full mt-4 rounded-2xl font-bold border-border"
                  >
                    <ClipboardList className="w-4 h-4 mr-2" />
                    Einsatz manuell nacherfassen
                  </Button>
                </SectionCollapsible>
              </div>
            </div>

            {/* ─── PROFIL TABS ─── */}
            {(() => {
              // Completion calculation: 8 required signals.
              const checks = [
                !!avatarUrl,
                !!fullName,
                bio.length >= 30,
                !!city,
                !!hourlyRate && parseFloat(hourlyRate) > 0,
                timeSlots.length > 0,
                careCompetencies.length > 0,
                !!(billingStreet && billingPostalCode && billingCity && billingPhone && billingEmail && billingBirthDate && billingQualCategory && lastName),
              ];
              const completion = Math.round((checks.filter(Boolean).length / checks.length) * 100);
              const errorTabs = new Set(Object.keys(errors).map((k) => FIELD_TO_TAB[k]).filter(Boolean));
              const TabDot = ({ tab }: { tab: string }) =>
                errorTabs.has(tab) ? <span className="ml-1.5 inline-block w-1.5 h-1.5 rounded-full bg-rose-500" /> : null;
              return (
            <div className="space-y-4">
              <h3 className="text-xs font-bold text-slate-500 uppercase tracking-[0.2em] px-1">Dein öffentliches Profil</h3>

              {/* Profile completion */}
              <div className="rounded-2xl bg-white/70 p-4 border border-slate-100">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold text-slate-600 uppercase tracking-widest">Profil-Vollständigkeit</span>
                  <span className="text-sm font-bold text-emerald-600">{completion}%</span>
                </div>
                <Progress value={completion} className="h-2" />
                {dirty && (
                  <p className="text-xs text-amber-700 mt-2 font-medium">⚠ Du hast ungespeicherte Änderungen.</p>
                )}
              </div>

              <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
                <TabsList className="w-full overflow-x-auto flex-nowrap justify-start sm:justify-center bg-white/70 p-1 rounded-2xl">
                  <TabsTrigger value="profil" className="rounded-xl">Profil<TabDot tab="profil" /></TabsTrigger>
                  <TabsTrigger value="verfuegbarkeit" className="rounded-xl">Verfügbarkeit<TabDot tab="verfuegbarkeit" /></TabsTrigger>
                  <TabsTrigger value="erfahrungen" className="rounded-xl">Erfahrungen</TabsTrigger>
                  <TabsTrigger value="abrechnung" className="rounded-xl">Abrechnung<TabDot tab="abrechnung" /></TabsTrigger>
                  <TabsTrigger value="dokumente" className="rounded-xl">Dokumente</TabsTrigger>
                </TabsList>

              {/* Verfügbarkeit */}
              <TabsContent value="verfuegbarkeit" className="mt-4">
              <SectionCollapsible
                icon={<CalendarDays className="w-5 h-5 text-white" />}
                iconBg="bg-emerald-500"
                sectionBg="bg-emerald-50/40"
                title="Meine Verfügbarkeit"
                subtitle="Wann bist du bereit?"
                defaultOpen
              >
                <div className="-mx-4 lg:mx-0 overflow-x-auto">
                  <div className="px-4 lg:p-0 py-2">
                    <div className="min-w-[500px]">
                      <div className="grid grid-cols-8 mb-4">
                        <div className="h-8"></div>
                        {DAYS.map((d) => (
                          <div key={d} className="text-center text-xs font-bold text-slate-500 uppercase">
                            {d}
                          </div>
                        ))}
                      </div>
                      {HOURS.map((hour) => (
                        <div key={hour.value} className="grid grid-cols-8 h-16 border-t border-slate-100/50 first:border-0">
                          <div className="flex flex-col justify-center items-center text-center">
                            <span className="text-xs font-bold text-slate-500">{hour.label}</span>
                            <span className="text-xs text-slate-600 font-medium whitespace-nowrap">{hour.range}</span>
                          </div>
                          {[0, 1, 2, 3, 4, 5, 6].map((dayIndex) => {
                            const active = timeSlots.some((s) => s.day === dayIndex && s.slot === hour.value);
                            return (
                              <div
                                key={`${dayIndex}-${hour.value}`}
                                onClick={() => {
                                  if (active)
                                    setTimeSlots(timeSlots.filter((s) => !(s.day === dayIndex && s.slot === hour.value)));
                                  else setTimeSlots([...timeSlots, { day: dayIndex, slot: hour.value }]);
                                }}
                                className={`border-l border-slate-100/50 relative cursor-pointer transition-all hover:bg-slate-50/80 ${active ? "bg-emerald-50/50" : ""}`}
                              >
                                {active && (
                                  <div className="absolute inset-2 rounded-xl bg-emerald-500 shadow-sm flex items-center justify-center text-white scale-100 animate-in zoom-in-75">
                                    <Check className="w-4 h-4" strokeWidth={4} />
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      ))}
                    </div>
                    <p className="text-xs text-muted-foreground mt-3 text-center">
                      Die genauen Uhrzeiten werden individuell zwischen Sitter und Eltern abgesprochen.
                    </p>
                  </div>
                </div>
              </SectionCollapsible>
              </TabsContent>

              {/* Persönliche Daten */}
              <TabsContent value="profil" className="mt-4">
              <SectionCollapsible
                icon={<FileText className="w-5 h-5 text-white" />}
                iconBg="bg-sky-500"
                sectionBg="bg-sky-50/40"
                title="Persönliche Daten"
                defaultOpen
              >
                <div className="space-y-6">
                  <div className="grid sm:grid-cols-2 gap-5">
                    <div className="space-y-2">
                      <Label>Name</Label>
                      <Input value={fullName} onChange={(e) => setFullName(e.target.value)} className={errCls("fullName")} />
                      <ErrText k="fullName" />
                    </div>
                    <div className="space-y-2">
                      <Label>Stadt</Label>
                      <Input value={city} onChange={(e) => setCity(e.target.value)} className={errCls("city")} />
                      <ErrText k="city" />
                    </div>
                    <div className="space-y-2">
                      <Label className="flex items-center gap-2 font-bold text-slate-700">
                        <MapPin className="w-4 h-4 text-rose-500" /> Max. Fahrradius
                      </Label>
                      <Select value={String(maxRadius)} onValueChange={(v) => setMaxRadius(Number(v))}>
                        <SelectTrigger className="rounded-xl bg-white/70"><SelectValue /></SelectTrigger>
                        <SelectContent className="rounded-xl">
                          <SelectItem value="5">5 km</SelectItem>
                          <SelectItem value="10">10 km</SelectItem>
                          <SelectItem value="20">20 km</SelectItem>
                          <SelectItem value="50">50 km</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label>Stundensatz (€)</Label>
                      <Input type="number" step="0.50" value={hourlyRate} onChange={(e) => setHourlyRate(e.target.value)} className="rounded-xl bg-white/70" />
                    </div>
                    <div className="space-y-2">
                      <Label>Erfahrung (Jahre)</Label>
                      <Input type="number" value={experienceYears} onChange={(e) => setExperienceYears(parseInt(e.target.value) || 0)} className="rounded-xl bg-white/70" />
                    </div>
                  </div>

                  <div className="space-y-4">
                    <Label className="flex items-center gap-2 font-bold text-slate-700">
                      <Languages className="w-4 h-4 text-sky-500" /> Sprachen
                    </Label>
                    <LanguagePicker label="Muttersprache(n)" selected={selectedNativeLanguages} onChange={setSelectedNativeLanguages} badgeClassName="bg-emerald-500 text-white" />
                    <LanguagePicker label="Weitere Sprachen" selected={selectedLanguages} onChange={setSelectedLanguages} badgeClassName="bg-sky-50 text-sky-700 border border-sky-100" />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label className="flex items-center gap-2 font-bold text-slate-700">
                        <Cigarette className="w-4 h-4 text-slate-500" /> Raucher?
                      </Label>
                      <Select value={isSmoker} onValueChange={setIsSmoker}>
                        <SelectTrigger className="rounded-xl bg-white/70"><SelectValue /></SelectTrigger>
                        <SelectContent className="rounded-xl">
                          <SelectItem value="no">Nichtraucher</SelectItem>
                          <SelectItem value="yes">Raucher</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label className="flex items-center gap-2 font-bold text-slate-700">
                        <PawPrint className="w-4 h-4 text-emerald-500" /> Tierlieb?
                      </Label>
                      <Select value={isPetFriendly} onValueChange={setIsPetFriendly}>
                        <SelectTrigger className="rounded-xl bg-white/70"><SelectValue /></SelectTrigger>
                        <SelectContent className="rounded-xl">
                          <SelectItem value="yes">Haustiere sind okay</SelectItem>
                          <SelectItem value="no">Lieber keine Haustiere</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <Label className="flex items-center gap-2 font-bold text-slate-700">
                      <Sparkles className="w-4 h-4 text-rose-500" /> Einsatzbereiche
                    </Label>
                    <div className="grid gap-2">
                      {SETTING_OPTIONS.map((opt) => (
                        <label
                          key={opt.value}
                          className={`flex items-center justify-between p-3 rounded-xl border-2 cursor-pointer transition-all ${settingPreference.includes(opt.value) ? "border-rose-200 bg-rose-50/30" : "border-transparent bg-white/60 opacity-70"}`}
                        >
                          <div className="flex items-center gap-3">
                            <div className={`p-2 rounded-lg ${settingPreference.includes(opt.value) ? "bg-rose-500 text-white" : "bg-white text-slate-500"}`}>
                              {opt.icon}
                            </div>
                            <span className="font-bold text-slate-700 text-sm">{opt.label}</span>
                          </div>
                          <Checkbox
                            checked={settingPreference.includes(opt.value)}
                            onCheckedChange={(checked) => {
                              if (checked) setSettingPreference([...settingPreference, opt.value]);
                              else setSettingPreference(settingPreference.filter((v) => v !== opt.value));
                            }}
                          />
                        </label>
                      ))}
                    </div>
                  </div>
                  <div className="pt-2">
                    <Label className="font-bold text-slate-700">Über mich</Label>
                    <Textarea
                      value={bio}
                      onChange={(e) => setBio(e.target.value)}
                      rows={6}
                      placeholder="Erzähl was über dich. Wieso liegt dir Inklusion am Herzen?"
                      className={`${errCls("bio")} resize-none mt-2 leading-relaxed`}
                    />
                    <ErrText k="bio" />
                  </div>
                </div>
              </SectionCollapsible>
              </TabsContent>

              {/* Daten für Pflegekassen-Abrechnung */}
              <TabsContent value="abrechnung" className="mt-4 space-y-4">
              <SectionCollapsible
                icon={<FileBadge className="w-5 h-5 text-white" />}
                iconBg="bg-rose-500"
                sectionBg="bg-rose-50/40"
                title="Daten für Pflegekassen-Abrechnung"
                subtitle="§ 39 SGB XI – Verhinderungspflege"
                defaultOpen
              >
                <div className="space-y-5">
                  <div className="rounded-xl bg-white/70 p-3 text-xs text-slate-600 leading-relaxed">
                    Diese Angaben werden auf jedem Leistungsnachweis aufgeführt, den Eltern bei
                    ihrer Pflegekasse einreichen. Sie sind nur für dich, die jeweilige Familie
                    während eines aktiven Auftrags und Admins sichtbar.
                  </div>

                  <div className="grid sm:grid-cols-2 gap-5">
                    <div className="space-y-2">
                      <Label>Nachname *</Label>
                      <Input value={lastName} onChange={(e) => setLastName(e.target.value)} placeholder="z. B. Müller" className="rounded-xl bg-white/70" />
                    </div>
                    <div className="space-y-2">
                      <Label>Geburtsdatum *</Label>
                      <Input type="date" value={billingBirthDate} onChange={(e) => setBillingBirthDate(e.target.value)} className={errCls("billingBirthDate")} />
                      <ErrText k="billingBirthDate" />
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-3">
                    <div className="col-span-2 space-y-2">
                      <Label>Straße *</Label>
                      <Input value={billingStreet} onChange={(e) => setBillingStreet(e.target.value)} className={errCls("billingStreet")} />
                      <ErrText k="billingStreet" />
                    </div>
                    <div className="space-y-2">
                      <Label>Nr. *</Label>
                      <Input value={billingHouseNumber} onChange={(e) => setBillingHouseNumber(e.target.value)} className={errCls("billingHouseNumber")} />
                      <ErrText k="billingHouseNumber" />
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-3">
                    <div className="space-y-2">
                      <Label>PLZ *</Label>
                      <Input value={billingPostalCode} onChange={(e) => setBillingPostalCode(e.target.value)} className={errCls("billingPostalCode")} />
                      <ErrText k="billingPostalCode" />
                    </div>
                    <div className="col-span-2 space-y-2">
                      <Label>Ort *</Label>
                      <Input value={billingCity} onChange={(e) => setBillingCity(e.target.value)} className={errCls("billingCity")} />
                      <ErrText k="billingCity" />
                    </div>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-5">
                    <div className="space-y-2">
                      <Label>Telefon *</Label>
                      <Input type="tel" value={billingPhone} onChange={(e) => setBillingPhone(e.target.value)} placeholder="+49 …" className={errCls("billingPhone")} />
                      <ErrText k="billingPhone" />
                    </div>
                    <div className="space-y-2">
                      <Label>E-Mail *</Label>
                      <Input type="email" value={billingEmail} onChange={(e) => setBillingEmail(e.target.value)} className={errCls("billingEmail")} />
                      <ErrText k="billingEmail" />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label>Steuer-ID (optional)</Label>
                    <Input value={billingTaxId} onChange={(e) => setBillingTaxId(e.target.value)} placeholder="11-stellig" className={errCls("billingTaxId")} />
                    <ErrText k="billingTaxId" />
                    <p className="text-xs text-slate-500">Wird für die steuerliche Zuordnung deiner Honorare benötigt.</p>
                  </div>

                  <div className="space-y-2">
                    <Label>Qualifikations-Kategorie *</Label>
                    <Select value={billingQualCategory || undefined} onValueChange={(v) => setBillingQualCategory(v as SitterQualificationCategory)}>
                      <SelectTrigger className={errCls("billingQualCategory")}><SelectValue placeholder="Bitte auswählen" /></SelectTrigger>
                      <SelectContent className="rounded-xl">
                        {Object.entries(SITTER_QUALIFICATION_LABEL).map(([k, label]) => (
                          <SelectItem key={k} value={k}>{label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <ErrText k="billingQualCategory" />
                    <p className="text-xs text-slate-500">Entscheidet, welcher Stundensatz von der Pflegekasse als plausibel akzeptiert wird.</p>
                  </div>

                  <div className="space-y-2">
                    <Label>Kurzbeschreibung deiner Qualifikation</Label>
                    <Textarea value={billingQualDescription} onChange={(e) => setBillingQualDescription(e.target.value)} rows={3} placeholder="z. B. Examinierte Pflegefachkraft mit 5 Jahren Erfahrung in der Kinderpflege." className="rounded-xl bg-white/70 resize-none leading-relaxed" />
                  </div>
                </div>
              </SectionCollapsible>

              {/* Digitale Unterschrift (gehört thematisch zur Abrechnung) */}
              <SectionCollapsible
                icon={<Pen className="w-5 h-5 text-white" />}
                iconBg="bg-violet-500"
                sectionBg="bg-violet-50/40"
                title="Digitale Unterschrift"
                defaultOpen
              >
                <SignatureSectionSitter />
              </SectionCollapsible>
              </TabsContent>

              {/* Erfahrungen + Ausbildung */}
              <TabsContent value="erfahrungen" className="mt-4 space-y-4">
              <SectionCollapsible
                icon={<Heart className="w-5 h-5 text-white" />}
                iconBg="bg-amber-500"
                sectionBg="bg-amber-50/40"
                title="Erfahrungen"
                defaultOpen
              >
                <div className="space-y-4">
                  <AnimatePresence>
                    {aiVerificationEnabled && aiSuggestions.length > 0 && (
                      <AiSkillSuggestions
                        suggestions={aiSuggestions}
                        onAccept={handleAcceptSuggestion}
                        onAcceptAll={handleAcceptAllSuggestions}
                      />
                    )}
                  </AnimatePresence>
                  <CareNeedsSelector selected={careCompetencies} onChange={setCareCompetencies} verifiedSkills={verifiedCompetencies} />

                  {/* Pflicht-Zertifikatshinweis für medizinische Bedürfnisse */}
                  {(() => {
                    const MED_REQUIRED: CareNeedType[] = ["epilepsie", "diabetes_typ1"];
                    const MED_LABELS: Record<string, string> = {
                      epilepsie: "Epilepsie (Notfallmedikation)",
                      diabetes_typ1: "Diabetes Typ 1",
                    };
                    const missingCerts = MED_REQUIRED.filter(
                      (n) => careCompetencies.includes(n) && !verifiedCompetencies.has(n),
                    );
                    if (missingCerts.length === 0) return null;
                    return (
                      <motion.div
                        initial={{ opacity: 0, y: -8 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="rounded-2xl border-2 border-amber-300 bg-amber-50 p-4"
                      >
                        <div className="flex items-start gap-3">
                          <div className="w-9 h-9 rounded-xl bg-amber-500 flex items-center justify-center flex-shrink-0 shadow-sm shadow-amber-200">
                            <ShieldCheck className="w-4 h-4 text-white" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-bold text-amber-900">
                              Zertifikatsnachweis erforderlich
                            </p>
                            <p className="text-xs text-amber-700 mt-1 leading-relaxed">
                              Für{" "}
                              <span className="font-bold">
                                {missingCerts.map((c) => MED_LABELS[c]).join(" & ")}
                              </span>{" "}
                              ist eine spezifische Schulung Pflicht (z. B. Diabetes- oder
                              Notfallschulung). Bitte lade dein Zertifikat im Bereich{" "}
                              <span className="font-bold">Dokumente</span> hoch — bis zur
                              Bestätigung wird diese Kompetenz im Matching nicht angezeigt.
                            </p>
                          </div>
                        </div>
                      </motion.div>
                    );
                  })()}

                  {/* Career Changer Info-Card */}
                  <motion.div
                    className={`flex items-center gap-4 p-4 rounded-2xl transition-all ${isCareerChanger ? "bg-gradient-to-r from-amber-50 to-orange-50 shadow-sm" : "bg-white/60"}`}
                    whileHover={{ scale: 1.01 }}
                    transition={{ duration: 0.2 }}
                  >
                    <div className={`w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0 ${isCareerChanger ? "bg-amber-500 shadow-md shadow-amber-200/50" : "bg-slate-100"}`}>
                      <Heart className={`w-5 h-5 ${isCareerChanger ? "text-white" : "text-slate-500"}`} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold text-slate-700">Quereinsteiger/in mit Herz</p>
                      <p className="text-xs text-slate-500 mt-0.5">Praxiserfahrung zählt — wird im Matching positiv berücksichtigt</p>
                    </div>
                    <Switch
                      checked={isCareerChanger}
                      onCheckedChange={setIsCareerChanger}
                    />
                  </motion.div>
                </div>
              </SectionCollapsible>

              {/* Ausbildung */}
              <SectionCollapsible
                icon={<Award className="w-5 h-5 text-white" />}
                iconBg="bg-teal-500"
                sectionBg="bg-teal-50/40"
                title="Ausbildung"
                subtitle="Welche Qualifikationen hast du?"
                defaultOpen
              >
                <div className="space-y-3">
                  {EDUCATION_OPTIONS.map((edu) => {
                    const isSelected = educations.some((e) => e.education_type === edu.value);
                    return (
                      <label
                        key={edu.value}
                        className={`flex items-center gap-3 p-3 rounded-xl cursor-pointer transition-all ${isSelected ? "bg-teal-100/60 border border-teal-200" : "bg-white/60 border border-transparent opacity-80"}`}
                      >
                        <Checkbox checked={isSelected} onCheckedChange={() => handleToggleEducation(edu.value, edu.label)} />
                        <span className="text-sm font-bold text-slate-700">{edu.label}</span>
                      </label>
                    );
                  })}
                </div>
              </SectionCollapsible>
              </TabsContent>

              {/* Dokumente: Zertifikate + Digitale Unterschrift */}
              <TabsContent value="dokumente" className="mt-4 space-y-4">
              <section className="rounded-2xl border border-slate-200 bg-white/80 p-5 space-y-3">
                <h2 className="text-lg font-bold text-slate-800">{FUEHRUNGSZEUGNIS_HEADING}</h2>
                <p id="fuehrungszeugnis-hint" className="text-sm text-slate-600">
                  {FUEHRUNGSZEUGNIS_HINT}
                </p>
                <p className="text-sm font-semibold text-slate-800" aria-live="polite">
                  {(() => {
                    const submitted = documents.some((doc) =>
                      doc.document_type === "fuehrungszeugnis"
                      || String(doc.education_label || "").toLowerCase().includes("führungszeugnis")
                      || String(doc.education_label || "").toLowerCase().includes("fuehrungszeugnis"),
                    );
                    if (!submitted) return FUEHRUNGSZEUGNIS_STATUS_NONE;
                    if (fuehrungszeugnisViewedOn) return fuehrungszeugnisSitterStatusLabel(fuehrungszeugnisViewedOn);
                    return FUEHRUNGSZEUGNIS_STATUS_WAITING;
                  })()}
                </p>
                <Button
                  type="button"
                  variant="outline"
                  aria-describedby="fuehrungszeugnis-hint"
                  disabled={uploadingDoc}
                  onClick={() => fzFileRef.current?.click()}
                >
                  {FUEHRUNGSZEUGNIS_UPLOAD}
                </Button>
                <input
                  ref={fzFileRef}
                  type="file"
                  accept="application/pdf,image/jpeg,image/png"
                  className="hidden"
                  onChange={(e) => handleFileUpload(e, "fuehrungszeugnis")}
                />
              </section>
              {/* Zertifikate */}
              <SectionCollapsible
                icon={<FileBadge className="w-5 h-5 text-white" />}
                iconBg="bg-indigo-500"
                sectionBg="bg-indigo-50/40"
                title="Zertifikate"
                defaultOpen
              >
                <div className="space-y-3">
                  {documents.map((doc) => (
                    <div
                      key={doc.id}
                      className="flex items-center justify-between p-4 bg-white/70 rounded-2xl mb-1"
                    >
                      <div className="flex items-center gap-3">
                        <FileText className="w-4 h-4 text-slate-500" />
                        <span className="text-[14px] font-semibold text-slate-700">
                          {(doc as any).education_label || doc.file_path.split("/").pop()}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span
                          className={`text-xs font-bold px-3 py-1.5 rounded-full ${doc.validation_status === "validated" ? "bg-emerald-100 text-emerald-700" : doc.validation_status === "rejected" ? "bg-red-100 text-red-700" : "bg-amber-100 text-amber-700"}`}
                        >
                          {doc.validation_status === "validated" ? "Geprüft ✓" : doc.validation_status === "rejected" ? "Abgelehnt" : "In Prüfung"}
                        </span>
                        <button
                          onClick={() => setDeleteDocId(doc.id)}
                          className="p-1.5 rounded-lg hover:bg-red-50 text-slate-600 hover:text-red-500 transition-colors"
                          title="Zertifikat löschen"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}

                  <Select value={selectedUploadEducation} onValueChange={setSelectedUploadEducation}>
                    <SelectTrigger className="rounded-xl bg-white/70">
                      <SelectValue placeholder="Welches Dokument möchtest du hochladen?" />
                    </SelectTrigger>
                    <SelectContent className="rounded-xl">
                      {educations.length > 0 && (
                        <>
                          <SelectItem value="__header_edu" disabled className="text-xs font-bold text-slate-500 uppercase tracking-widest">Ausbildungsnachweise</SelectItem>
                          {educations.map((edu) => (
                            <SelectItem key={edu.id} value={edu.id}>{edu.label}</SelectItem>
                          ))}
                        </>
                      )}
                      <SelectItem value="__header_extra" disabled className="text-xs font-bold text-slate-500 uppercase tracking-widest mt-2">Weitere Dokumente</SelectItem>
                      <SelectItem value="erste_hilfe_kind">Erste Hilfe am Kind</SelectItem>
                      <SelectItem value="spezial_zertifikat">Spezial-Zertifikat (PEG, UK, Autismus)</SelectItem>
                      <SelectItem value="arbeitszeugnis">Arbeitszeugnis / Referenz</SelectItem>
                    </SelectContent>
                  </Select>
                  <label className={`flex flex-col items-center justify-center gap-3 p-8 border-2 border-dashed rounded-2xl cursor-pointer group ${selectedUploadEducation ? "border-slate-200 bg-white/50 hover:bg-white/70" : "border-slate-100 bg-white/30 opacity-50 cursor-not-allowed"}`}>
                    <div className="w-12 h-12 rounded-full bg-white shadow-sm flex items-center justify-center group-hover:scale-110 transition-transform">
                      {uploadingDoc ? (
                        <Loader2 className="w-5 h-5 animate-spin text-indigo-500" />
                      ) : (
                        <Upload className="w-5 h-5 text-indigo-500" />
                      )}
                    </div>
                    <span className="text-[15px] font-semibold text-slate-600">Dokument hochladen (PDF, JPG)</span>
                    <input type="file" className="hidden" onChange={handleFileUpload} disabled={!selectedUploadEducation} />
                  </label>
                </div>
              </SectionCollapsible>
              </TabsContent>
              </Tabs>
            </div>
              );
            })()}

            <DsgvoNotice />
          </div>

          {/* SIDEBAR — Trust Score */}
          <div className="lg:col-span-1">
            <div className="lg:sticky lg:top-20 space-y-4">
              <div className="bg-white rounded-2xl p-5 lg:p-6 shadow-[0_10px_30px_rgb(0,0,0,0.04)] text-center">
                <h3 className="font-heading font-extrabold text-slate-800 text-lg mb-4 text-left">Dein Trust-Score</h3>
                <Dialog>
                  <DialogTrigger asChild>
                    <button className="group flex flex-col items-center cursor-pointer outline-none w-full active:scale-95 transition-transform">
                      <div className="group-hover:drop-shadow-xl transition-all">
                        <TrustScore score={trustScoreValue} size="lg" />
                      </div>
                      <div className="flex items-center gap-1.5 mt-4 text-rose-500 font-bold text-xs uppercase tracking-widest bg-rose-50 px-4 py-2 rounded-full hover:bg-rose-100 transition-colors">
                        <Info className="w-3.5 h-3.5" /> Details ansehen
                      </div>
                    </button>
                  </DialogTrigger>
                  <DialogContent className="rounded-2xl max-w-md bg-white p-5 lg:p-8">
                    <DialogHeader className="mb-6">
                      <DialogTitle className="text-2xl font-bold text-slate-800">Checkliste für 100%</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-3">
                      {[
                        { label: "Name", points: 10, done: hasName },
                        { label: "Profilbild", points: 10, done: hasAvatar },
                        { label: "Bio (>20 Zeichen)", points: 20, done: hasBio },
                        { label: "Dokument geprüft", points: 40, done: hasDocs },
                        { label: "Erfahrung", points: 20, done: experienceYears > 0 },
                      ].map((item) => (
                        <div
                          key={item.label}
                          className={`flex items-center justify-between p-4 rounded-2xl border ${item.done ? "bg-emerald-50 border-emerald-100" : "bg-slate-50 opacity-60"}`}
                        >
                          <div className="flex items-center gap-3">
                            {item.done ? (
                              <Check className="w-5 h-5 text-emerald-500" strokeWidth={3} />
                            ) : (
                              <Circle className="w-5 h-5 text-slate-600" />
                            )}
                            <span className="text-sm font-bold text-slate-700">{item.label}</span>
                          </div>
                          <span className="text-xs font-bold text-slate-500">+{item.points}</span>
                        </div>
                      ))}
                    </div>
                  </DialogContent>
                </Dialog>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ─── STICKY ACTION BAR ─── */}
      <div className="fixed bottom-16 left-0 right-0 z-40 bg-white/80 backdrop-blur-xl border-t border-white/50 shadow-[0_-4px_20px_rgba(0,0,0,0.06)]">
        <div className="max-w-5xl mx-auto px-4 lg:px-6 py-3 flex items-center justify-center">
          <Button
            onClick={handleSaveAll}
            disabled={saving}
            className="w-full sm:w-auto px-8 py-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold shadow-md active:scale-[0.98] transition-all"
          >
            {saving ? <Loader2 className="w-5 h-5 animate-spin mr-2" /> : null}
            {saving ? "Speichert…" : "Persönliche Daten speichern"}
          </Button>
        </div>
      </div>
      <ManualTrackingDialog
        open={showTrackingDialog}
        onOpenChange={setShowTrackingDialog}
        onCreated={() => setTrackingKey((k) => k + 1)}
      />
      <AlertDialog open={!!deleteDocId} onOpenChange={(o) => !o && setDeleteDocId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Zertifikat wirklich löschen?</AlertDialogTitle>
            <AlertDialogDescription>
              Das Dokument wird dauerhaft entfernt. Eltern sehen es nicht mehr und die KI-Verifizierung geht verloren.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Abbrechen</AlertDialogCancel>
            <AlertDialogAction
              onClick={async () => {
                const id = deleteDocId;
                if (!id) return;
                const doc = documents.find((d) => d.id === id);
                if (!doc) { setDeleteDocId(null); return; }
                await supabase.storage.from("sitter-documents").remove([doc.file_path]);
                await supabase.from("sitter_documents").delete().eq("id", id);
                setDocuments(documents.filter((d) => d.id !== id));
                setDeleteDocId(null);
                toast({ title: "Zertifikat gelöscht" });
              }}
              className="bg-rose-600 hover:bg-rose-700"
            >
              Löschen
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AppShell>
  );
};

export default SitterProfile;
