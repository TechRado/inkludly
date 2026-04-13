import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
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
} from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import type { Database } from "@/integrations/supabase/types";
import BookingManager from "@/components/BookingManager";
import SignaturePad from "@/components/SignaturePad";
import { Pen } from "lucide-react";
import CompletedBookingsList from "@/components/CompletedBookingsList";
import CareNeedsSelector, { type CareNeedType } from "@/components/CareNeedsSelector";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

// Typen & Konstanten
type TimeSlotValue = "vormittags" | "nachmittags" | "abends";
type SpecType = Database["public"]["Enums"]["specialization_type"];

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
];

const COMMON_LANGUAGES = [
  "Deutsch",
  "Englisch",
  "Französisch",
  "Spanisch",
  "Italienisch",
  "Türkisch",
  "Arabisch",
  "Polnisch",
  "Russisch",
  "Portugiesisch",
  "Niederländisch",
  "Griechisch",
  "Rumänisch",
  "Bulgarisch",
  "Kroatisch",
  "Serbisch",
  "Albanisch",
  "Kurdisch",
  "Persisch (Farsi)",
  "Ukrainisch",
  "Chinesisch",
  "Vietnamesisch",
  "Japanisch",
  "Gebärdensprache",
  "Leichte Sprache",
].sort();

const SETTING_OPTIONS = [
  { value: "home", label: "Unterstützung zu Hause", icon: <Home className="w-5 h-5" /> },
  { value: "escort", label: "Begleitung zu Terminen", icon: <MapPin className="w-5 h-5" /> },
  { value: "leisure", label: "Freizeit & Ausflüge", icon: <Smile className="w-5 h-5" /> },
];

const SPECIALIZATIONS: { value: SpecType; label: string }[] = [
  { value: "autismus_buddy", label: "Autismus-Buddy" },
  { value: "gebaerdensprache", label: "Gebärdensprache" },
  { value: "rollstuhl", label: "Rollstuhl-erfahren" },
  { value: "pflege_erfahren", label: "Medizinische Begleitung" },
];

const SitterProfile = () => {
  const { user, profile, roles, loading: authLoading, signOut } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();

  const [sitterProfile, setSitterProfile] = useState<any>(null);
  const [documents, setDocuments] = useState<any[]>([]);
  const [specializations, setSpecializations] = useState<SpecType[]>([]);
  const [careCompetencies, setCareCompetencies] = useState<CareNeedType[]>([]);
  const [timeSlots, setTimeSlots] = useState<{ day: number; slot: TimeSlotValue }[]>([]);
  const [educations, setEducations] = useState<{ id: string; education_type: string; label: string }[]>([]);
  const [selectedUploadEducation, setSelectedUploadEducation] = useState<string>("");

  const [selectedLanguages, setSelectedLanguages] = useState<string[]>([]);
  const [settingPreference, setSettingPreference] = useState<string[]>([]);
  const [isSmoker, setIsSmoker] = useState<string>("no");
  const [isPetFriendly, setIsPetFriendly] = useState<string>("yes");
  const [langSearch, setLangSearch] = useState("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);

  const [fullName, setFullName] = useState("");
  const [bio, setBio] = useState("");
  const [city, setCity] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [experienceYears, setExperienceYears] = useState(0);
  const [hourlyRate, setHourlyRate] = useState("");
  const [maxRadius, setMaxRadius] = useState(10);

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
      setExperienceYears(sitterData.experience_years ?? 0);
      setHourlyRate(sitterData.hourly_rate?.toString() ?? "");
      setMaxRadius(sitterData.max_radius_km ?? 10);
      setSelectedLanguages(sitterData.languages || []);
      setSettingPreference(sitterData.setting_preference || []);
      setIsSmoker(sitterData.is_smoker ? "yes" : "no");
      setIsPetFriendly(sitterData.has_pets ? "yes" : "no");

      const { data: slots } = await supabase
        .from("sitter_time_slots")
        .select("day_of_week, time_slot")
        .eq("sitter_profile_id", sp.id);
      if (slots) setTimeSlots(slots.map((s) => ({ day: s.day_of_week, slot: s.time_slot as TimeSlotValue })));

      const { data: docs } = await supabase.from("sitter_documents").select("*").eq("sitter_profile_id", sp.id);
      if (docs) setDocuments(docs);

      const { data: specs } = await supabase
        .from("sitter_profile_specializations")
        .select("specialization")
        .eq("sitter_profile_id", sp.id);
      if (specs) setSpecializations(specs.map((s) => s.specialization));

      const { data: comps } = await supabase
        .from("sitter_care_competencies")
        .select("care_need_type")
        .eq("sitter_profile_id", sp.id);
      if (comps) setCareCompetencies(comps.map((c) => c.care_need_type as CareNeedType));

      const { data: edus } = await supabase
        .from("sitter_educations")
        .select("id, education_type, label")
        .eq("sitter_profile_id", sp.id);
      if (edus) setEducations(edus);
    }

    setFullName(profile.full_name || "");
    setBio(profile.bio || "");
    setCity(profile.city || "");
    setPostalCode(profile.postal_code || "");
    setAvatarUrl(profile.avatar_url || null);
    setLoading(false);
  };

  const toggleLanguage = (lang: string) => {
    if (selectedLanguages.includes(lang)) {
      setSelectedLanguages(selectedLanguages.filter((l) => l !== lang));
    } else {
      setSelectedLanguages([...selectedLanguages, lang]);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files?.[0] || !user || !sitterProfile) return;
    if (!selectedUploadEducation) {
      toast({ title: "Bitte wähle zuerst eine Ausbildung aus", variant: "destructive" });
      return;
    }
    const selectedEdu = educations.find((ed) => ed.id === selectedUploadEducation);
    if (!selectedEdu) return;

    const file = e.target.files[0];
    setUploadingDoc(true);
    const filePath = `${user.id}/${Date.now()}_${file.name}`;
    const { error: uploadError } = await supabase.storage.from("sitter-documents").upload(filePath, file);
    if (uploadError) {
      toast({ title: "Upload fehlgeschlagen", variant: "destructive" });
      setUploadingDoc(false);
      return;
    }
    const { data: docData } = await supabase
      .from("sitter_documents")
      .insert({
        sitter_profile_id: sitterProfile.id,
        file_path: filePath,
        document_type: "qualification",
        education_id: selectedEdu.id,
        education_label: selectedEdu.label,
      })
      .select("id")
      .single();

    if (docData) {
      toast({ title: "KI analysiert Zertifikat…", description: "Die Analyse läuft im Hintergrund." });
      supabase.functions.invoke("verify-certificate", {
        body: {
          document_id: docData.id,
          file_path: filePath,
          sitter_profile_id: sitterProfile.id,
          education_label: selectedEdu.label,
        },
      }).then(({ data, error }) => {
        if (error) {
          console.error("AI verification error:", error);
          toast({ title: "KI-Analyse fehlgeschlagen", variant: "destructive" });
        } else if (data?.success) {
          toast({
            title: "KI-Analyse abgeschlossen",
            description: `Qualifikation: ${data.data?.qualification_type || "–"} (Confidence: ${data.data?.confidence_score || 0}%)`,
          });
          fetchData();
        }
      });
    }

    fetchData();
    setUploadingDoc(false);
    setSelectedUploadEducation("");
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

  const handleSaveAll = async () => {
    if (!user || !sitterProfile) return;
    setSaving(true);
    try {
      await supabase
        .from("profiles")
        .update({ full_name: fullName, bio, city, postal_code: postalCode })
        .eq("id", user.id);

      const updateData: any = {
        experience_years: experienceYears,
        hourly_rate: hourlyRate ? parseFloat(hourlyRate) : null,
        languages: selectedLanguages,
        setting_preference: settingPreference,
        is_smoker: isSmoker === "yes",
        has_pets: isPetFriendly === "yes",
        max_radius_km: maxRadius,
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

      await supabase.from("sitter_profile_specializations").delete().eq("sitter_profile_id", sitterProfile.id);
      if (specializations.length > 0) {
        await supabase
          .from("sitter_profile_specializations")
          .insert(specializations.map((s) => ({ sitter_profile_id: sitterProfile.id, specialization: s })));
      }

      await supabase.from("sitter_care_competencies").delete().eq("sitter_profile_id", sitterProfile.id);
      if (careCompetencies.length > 0) {
        await supabase
          .from("sitter_care_competencies")
          .insert(careCompetencies.map((c) => ({ sitter_profile_id: sitterProfile.id, care_need_type: c })));
      }

      toast({ title: "Alles sicher gespeichert! ✨" });
    } catch (e) {
      toast({ title: "Fehler beim Speichern", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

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
    <AppShell>
      <div className="px-4 lg:px-6 pt-4 pb-6 max-w-5xl mx-auto">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 lg:gap-8">
          <div className="lg:col-span-2 space-y-6">
            {/* AVATAR & NAME */}
            <div className="flex flex-col items-center py-4 text-center">
              <div className="relative w-32 h-32 lg:w-48 lg:h-48">
                <div className="w-full h-full rounded-full overflow-hidden shadow-xl ring-4 ring-white bg-gradient-to-br from-rose-100 to-amber-100 flex items-center justify-center">
                  {avatarUrl ? (
                    <img src={avatarUrl} className="w-full h-full object-cover" />
                  ) : (
                    <UserIcon className="w-20 h-20 text-white" />
                  )}
                </div>
              </div>
              <h2 className="text-2xl lg:text-3xl font-black text-slate-800 mt-4 lg:mt-6 tracking-tight">{fullName || "Dein Name"}</h2>
            </div>

            {/* TERMINANFRAGEN */}
            <Collapsible
              defaultOpen
              className="bg-white rounded-[1.5rem] border border-slate-100 shadow-sm overflow-hidden"
            >
              <CollapsibleTrigger className="flex items-center justify-between w-full p-4 lg:p-6 hover:bg-slate-50 transition-colors group">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-orange-50 flex items-center justify-center text-orange-500">
                    <CalendarCheck className="w-5 h-5" />
                  </div>
                  <h2 className="font-bold text-slate-800 text-lg">Offene Terminanfragen</h2>
                </div>
                <ChevronDown className="w-5 h-5 text-slate-400 group-data-[state=open]:rotate-180 transition-transform" />
              </CollapsibleTrigger>
              <CollapsibleContent className="px-4 lg:px-6 pb-4 lg:pb-6">
                <BookingManager sitterProfileId={sitterProfile?.id} />
              </CollapsibleContent>
            </Collapsible>

            {/* VERFÜGBARKEIT */}
            <Collapsible
              defaultOpen
              className="bg-white rounded-[1.5rem] lg:rounded-[2rem] border border-slate-100 shadow-sm overflow-hidden"
            >
              <CollapsibleTrigger className="flex items-center justify-between w-full p-4 lg:p-6 bg-slate-50/50 hover:bg-slate-100 transition-colors group">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-emerald-500 text-white flex items-center justify-center shadow-sm">
                    <CalendarDays className="w-5 h-5" />
                  </div>
                  <div className="text-left">
                    <h2 className="font-bold text-slate-800 text-lg">Meine Verfügbarkeit</h2>
                    <p className="text-[11px] text-slate-400 font-bold uppercase tracking-widest">
                      Wann bist du bereit?
                    </p>
                  </div>
                </div>
                <ChevronDown className="w-5 h-5 text-slate-400 group-data-[state=open]:rotate-180 transition-transform" />
              </CollapsibleTrigger>
              <CollapsibleContent>
                <div className="-mx-4 lg:mx-0 overflow-x-auto">
                  <div className="px-4 lg:p-6 py-4">
                    <div className="min-w-[500px]">
                    <div className="grid grid-cols-8 mb-4">
                      <div className="h-8"></div>
                      {DAYS.map((d) => (
                        <div key={d} className="text-center text-[11px] font-black text-slate-400 uppercase">
                          {d}
                        </div>
                      ))}
                    </div>
                    {HOURS.map((hour) => (
                      <div key={hour.value} className="grid grid-cols-8 h-16 border-t border-slate-50 first:border-0">
                        <div className="flex flex-col justify-center pr-4">
                          <span className="text-[11px] font-bold text-slate-400">{hour.label}</span>
                          <span className="text-[9px] text-slate-300 font-medium whitespace-nowrap">{hour.range}</span>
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
                              className={`border-l border-slate-50 relative cursor-pointer transition-all hover:bg-slate-50/80 ${active ? "bg-emerald-50/50" : ""}`}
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
                  </div>
                </div>
              </CollapsibleContent>
            </Collapsible>

            {/* NEU: EINSATZBEREICHE (SETTINGS) */}
            <Collapsible
              defaultOpen
              className="bg-white rounded-[1.5rem] border border-slate-100 shadow-sm overflow-hidden"
            >
              <CollapsibleTrigger className="flex items-center justify-between w-full p-4 lg:p-6 hover:bg-slate-50 group">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-rose-50 flex items-center justify-center text-rose-500">
                    <Sparkles className="w-5 h-5" />
                  </div>
                  <h2 className="font-bold text-slate-800 text-lg">Einsatzbereiche</h2>
                </div>
                <ChevronDown className="w-5 h-5 text-slate-400 group-data-[state=open]:rotate-180 transition-transform" />
              </CollapsibleTrigger>
              <CollapsibleContent className="px-4 lg:px-6 pb-4 lg:pb-6">
                <div className="grid gap-3">
                  {SETTING_OPTIONS.map((opt) => (
                    <label
                      key={opt.value}
                      className={`flex items-center justify-between p-4 rounded-2xl border-2 cursor-pointer transition-all ${settingPreference.includes(opt.value) ? "border-rose-200 bg-rose-50/30" : "border-slate-50 bg-slate-50/50 opacity-70"}`}
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className={`p-2 rounded-lg ${settingPreference.includes(opt.value) ? "bg-rose-500 text-white" : "bg-white text-slate-400"}`}
                        >
                          {opt.icon}
                        </div>
                        <span className="font-bold text-slate-700">{opt.label}</span>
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
              </CollapsibleContent>
            </Collapsible>

            {/* PERSÖNLICHE DATEN */}
            <Collapsible
              defaultOpen
              className="bg-white rounded-[1.5rem] border border-slate-100 shadow-sm overflow-hidden"
            >
              <CollapsibleTrigger className="flex items-center justify-between w-full p-4 lg:p-6 hover:bg-slate-50 transition-colors group">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-sky-50 flex items-center justify-center text-sky-500">
                    <FileText className="w-5 h-5" />
                  </div>
                  <h2 className="font-bold text-slate-800 text-lg">Persönliche Daten</h2>
                </div>
                <ChevronDown className="w-5 h-5 text-slate-400 group-data-[state=open]:rotate-180 transition-transform" />
              </CollapsibleTrigger>
              <CollapsibleContent className="px-4 lg:px-6 pb-4 lg:pb-6 space-y-6">
                <div className="grid sm:grid-cols-2 gap-5">
                  <div className="space-y-2">
                    <Label>Name</Label>
                    <Input
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="rounded-xl bg-slate-50/50"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Stadt</Label>
                    <Input
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      className="rounded-xl bg-slate-50/50"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label className="flex items-center gap-2 font-bold text-slate-700">
                      <MapPin className="w-4 h-4 text-rose-500" /> Max. Fahrradius
                    </Label>
                    <Select value={String(maxRadius)} onValueChange={(v) => setMaxRadius(Number(v))}>
                      <SelectTrigger className="rounded-xl bg-slate-50/50">
                        <SelectValue />
                      </SelectTrigger>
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
                    <Input
                      type="number"
                      step="0.50"
                      value={hourlyRate}
                      onChange={(e) => setHourlyRate(e.target.value)}
                      className="rounded-xl bg-slate-50/50"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Erfahrung (Jahre)</Label>
                    <Input
                      type="number"
                      value={experienceYears}
                      onChange={(e) => setExperienceYears(parseInt(e.target.value) || 0)}
                      className="rounded-xl bg-slate-50/50"
                    />
                  </div>
                </div>

                <div className="space-y-3">
                  <Label className="flex items-center gap-2 font-bold text-slate-700">
                    <Languages className="w-4 h-4 text-sky-500" /> Gesprochene Sprachen
                  </Label>
                  <div className="flex flex-wrap gap-2 min-h-[40px]">
                    {selectedLanguages.map((lang) => (
                      <span
                        key={lang}
                        className="bg-sky-50 text-sky-700 text-[13px] font-bold px-3 py-1.5 rounded-full flex items-center gap-1.5 border border-sky-100"
                      >
                        {lang}{" "}
                        <X
                          className="w-3.5 h-3.5 cursor-pointer hover:text-rose-500"
                          onClick={() => toggleLanguage(lang)}
                        />
                      </span>
                    ))}
                  </div>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button
                        variant="outline"
                        className="w-full justify-between rounded-xl bg-slate-50/50 border-slate-200 font-medium"
                      >
                        Sprachen suchen... <Search className="w-4 h-4 opacity-40" />
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-[320px] p-0 rounded-2xl shadow-xl border-slate-100" align="start">
                      <div className="p-3 border-b border-slate-50">
                        <Input
                          placeholder="Sprache tippen..."
                          value={langSearch}
                          onChange={(e) => setLangSearch(e.target.value)}
                          className="h-9 rounded-lg border-slate-100"
                        />
                      </div>
                      <div className="max-h-[250px] overflow-y-auto p-1">
                        {COMMON_LANGUAGES.filter((l) => l.toLowerCase().includes(langSearch.toLowerCase())).map(
                          (lang) => (
                            <div
                              key={lang}
                              onClick={() => toggleLanguage(lang)}
                              className="flex items-center justify-between px-3 py-2.5 hover:bg-slate-50 rounded-lg cursor-pointer text-[14px] font-semibold text-slate-700"
                            >
                              {lang}{" "}
                              {selectedLanguages.includes(lang) && <Check className="w-4 h-4 text-emerald-500" />}
                            </div>
                          ),
                        )}
                      </div>
                    </PopoverContent>
                  </Popover>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label className="flex items-center gap-2 font-bold text-slate-700">
                      <Cigarette className="w-4 h-4 text-slate-400" /> Raucher?
                    </Label>
                    <Select value={isSmoker} onValueChange={setIsSmoker}>
                      <SelectTrigger className="rounded-xl bg-slate-50/50">
                        <SelectValue />
                      </SelectTrigger>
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
                      <SelectTrigger className="rounded-xl bg-slate-50/50">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="rounded-xl">
                        <SelectItem value="yes">Haustiere sind okay</SelectItem>
                        <SelectItem value="no">Lieber keine Haustiere</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="pt-2">
                  <Label className="font-bold text-slate-700">Über mich</Label>
                  <Textarea
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    rows={6}
                    placeholder="Erzähl was über dich. Wieso liegt dir Inklusion am Herzen?"
                    className="rounded-xl bg-slate-50/50 resize-none mt-2 leading-relaxed"
                  />
                </div>
              </CollapsibleContent>
            </Collapsible>

            {/* SKILLS & ERFAHRUNGEN */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <Collapsible
                defaultOpen
                className="bg-white rounded-[1.5rem] border border-slate-100 shadow-sm overflow-hidden"
              >
                <CollapsibleTrigger className="flex items-center justify-between w-full p-4 lg:p-6 hover:bg-slate-50 group">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-violet-50 flex items-center justify-center text-violet-500">
                      <Award className="w-5 h-5" />
                    </div>
                    <h2 className="font-bold text-slate-800 text-lg">Skills</h2>
                  </div>
                  <ChevronDown className="w-5 h-5 text-slate-400 group-data-[state=open]:rotate-180 transition-transform" />
                </CollapsibleTrigger>
                <CollapsibleContent className="px-4 lg:px-6 pb-4 lg:pb-6 space-y-3">
                  {SPECIALIZATIONS.map((spec) => (
                    <label
                      key={spec.value}
                      className={`flex items-center gap-3 p-3 rounded-xl border cursor-pointer transition-all ${specializations.includes(spec.value) ? "bg-violet-50 border-violet-200" : "bg-slate-50 border-slate-100 opacity-80"}`}
                    >
                      <Checkbox
                        checked={specializations.includes(spec.value)}
                        onCheckedChange={(checked) =>
                          checked
                            ? setSpecializations([...specializations, spec.value])
                            : setSpecializations(specializations.filter((s) => s !== spec.value))
                        }
                      />
                      <span className="text-sm font-bold text-slate-700">{spec.label}</span>
                    </label>
                  ))}
                </CollapsibleContent>
              </Collapsible>

              <Collapsible
                defaultOpen
                className="bg-white rounded-[1.5rem] border border-slate-100 shadow-sm overflow-hidden"
              >
                <CollapsibleTrigger className="flex items-center justify-between w-full p-4 lg:p-6 hover:bg-slate-50 group">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-amber-50 flex items-center justify-center text-amber-500">
                      <Heart className="w-5 h-5" />
                    </div>
                    <h2 className="font-bold text-slate-800 text-lg">Erfahrungen</h2>
                  </div>
                  <ChevronDown className="w-5 h-5 text-slate-400 group-data-[state=open]:rotate-180 transition-transform" />
                </CollapsibleTrigger>
                <CollapsibleContent className="px-4 lg:px-6 pb-4 lg:pb-6">
                  <CareNeedsSelector selected={careCompetencies} onChange={setCareCompetencies} />
                </CollapsibleContent>
              </Collapsible>
            </div>

            {/* AUSBILDUNG */}
            <Collapsible
              defaultOpen
              className="bg-white rounded-[1.5rem] border border-slate-100 shadow-sm overflow-hidden"
            >
              <CollapsibleTrigger className="flex items-center justify-between w-full p-4 lg:p-6 hover:bg-slate-50 group">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-teal-50 flex items-center justify-center text-teal-500">
                    <Award className="w-5 h-5" />
                  </div>
                  <div className="text-left">
                    <h2 className="font-bold text-slate-800 text-lg">Ausbildung</h2>
                    <p className="text-[11px] text-slate-400 font-bold uppercase tracking-widest">Welche Qualifikationen hast du?</p>
                  </div>
                </div>
                <ChevronDown className="w-5 h-5 text-slate-400 group-data-[state=open]:rotate-180 transition-transform" />
              </CollapsibleTrigger>
              <CollapsibleContent className="px-4 lg:px-6 pb-4 lg:pb-6 space-y-3">
                {EDUCATION_OPTIONS.map((edu) => {
                  const isSelected = educations.some((e) => e.education_type === edu.value);
                  return (
                    <label
                      key={edu.value}
                      className={`flex items-center gap-3 p-3 rounded-xl border cursor-pointer transition-all ${isSelected ? "bg-teal-50 border-teal-200" : "bg-slate-50 border-slate-100 opacity-80"}`}
                    >
                      <Checkbox
                        checked={isSelected}
                        onCheckedChange={() => handleToggleEducation(edu.value, edu.label)}
                      />
                      <span className="text-sm font-bold text-slate-700">{edu.label}</span>
                    </label>
                  );
                })}
              </CollapsibleContent>
            </Collapsible>

            {/* DOKUMENTE */}
            <Collapsible className="bg-white rounded-[1.5rem] border border-slate-100 shadow-sm overflow-hidden">
                <CollapsibleTrigger className="flex items-center justify-between w-full p-4 lg:p-6 hover:bg-slate-50 group">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-indigo-50 flex items-center justify-center text-indigo-500">
                    <FileBadge className="w-5 h-5" />
                  </div>
                  <h2 className="font-bold text-slate-800 text-lg">Zertifikate</h2>
                </div>
                <ChevronDown className="w-5 h-5 text-slate-400 group-data-[state=open]:rotate-180 transition-transform" />
              </CollapsibleTrigger>
              <CollapsibleContent className="px-4 lg:px-6 pb-4 lg:pb-6">
                {documents.map((doc) => (
                  <div
                    key={doc.id}
                    className="flex items-center justify-between p-4 bg-slate-50 rounded-2xl border border-slate-100 mb-3"
                  >
                    <div className="flex items-center gap-3">
                      <FileText className="w-4 h-4 text-slate-400" />
                      <span className="text-[14px] font-semibold text-slate-700">
                        {(doc as any).education_label || doc.file_path.split("/").pop()}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`text-[11px] font-bold px-3 py-1.5 rounded-full ${doc.validation_status === "validated" ? "bg-emerald-100 text-emerald-700" : doc.validation_status === "rejected" ? "bg-red-100 text-red-700" : "bg-amber-100 text-amber-700"}`}
                      >
                        {doc.validation_status === "validated" ? "Geprüft ✓" : doc.validation_status === "rejected" ? "Abgelehnt" : "In Prüfung"}
                      </span>
                      <button
                        onClick={async () => {
                          await supabase.storage.from("sitter-documents").remove([doc.file_path]);
                          await supabase.from("sitter_documents").delete().eq("id", doc.id);
                          setDocuments(documents.filter((d) => d.id !== doc.id));
                          toast({ title: "Zertifikat gelöscht" });
                        }}
                        className="p-1.5 rounded-lg hover:bg-red-50 text-slate-300 hover:text-red-500 transition-colors"
                        title="Zertifikat löschen"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}

                {educations.length === 0 ? (
                  <div className="p-6 text-center text-slate-400 text-sm">
                    <p className="font-semibold">Bitte gib zuerst deine Ausbildung(en) oben an,</p>
                    <p>bevor du Zertifikate hochladen kannst.</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <Select value={selectedUploadEducation} onValueChange={setSelectedUploadEducation}>
                      <SelectTrigger className="rounded-xl bg-slate-50/50">
                        <SelectValue placeholder="Wofür ist dieses Zertifikat?" />
                      </SelectTrigger>
                      <SelectContent className="rounded-xl">
                        {educations.map((edu) => (
                          <SelectItem key={edu.id} value={edu.id}>{edu.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <label className={`flex flex-col items-center justify-center gap-3 p-8 border-2 border-dashed rounded-[1.5rem] cursor-pointer group ${selectedUploadEducation ? "border-slate-200 bg-slate-50/50 hover:bg-slate-50" : "border-slate-100 bg-slate-50/30 opacity-50 cursor-not-allowed"}`}>
                      <div className="w-12 h-12 rounded-full bg-white shadow-sm flex items-center justify-center group-hover:scale-110 transition-transform">
                        {uploadingDoc ? (
                          <Loader2 className="w-5 h-5 animate-spin text-indigo-500" />
                        ) : (
                          <Upload className="w-5 h-5 text-indigo-500" />
                        )}
                      </div>
                      <span className="text-[15px] font-semibold text-slate-600">Urkunde hochladen (PDF, JPG)</span>
                      <input type="file" className="hidden" onChange={handleFileUpload} disabled={!selectedUploadEducation} />
                    </label>
                  </div>
                )}
              </CollapsibleContent>
            </Collapsible>

            {/* UNTERSCHRIFT */}
            <Collapsible className="bg-white rounded-[1.5rem] border border-slate-100 shadow-sm overflow-hidden">
              <CollapsibleTrigger className="flex items-center justify-between w-full p-4 lg:p-6 hover:bg-slate-50 group">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-indigo-50 flex items-center justify-center text-indigo-500">
                    <Pen className="w-5 h-5" />
                  </div>
                  <h2 className="font-bold text-slate-800 text-lg">Digitale Unterschrift</h2>
                </div>
                <ChevronDown className="w-5 h-5 text-slate-400 group-data-[state=open]:rotate-180 transition-transform" />
              </CollapsibleTrigger>
              <CollapsibleContent className="px-4 lg:px-6 pb-4 lg:pb-6">
                {profile?.signature_data ? (
                  <div className="space-y-3">
                    <p className="text-sm font-bold text-slate-600">Deine gespeicherte Unterschrift:</p>
                    <div className="bg-white border-2 border-slate-100 rounded-xl p-4 inline-block">
                      <img src={profile.signature_data} alt="Unterschrift" className="max-h-[80px]" />
                    </div>
                    <button
                      onClick={async () => {
                        if (!user) return;
                        const { error } = await supabase.from("profiles").update({ signature_data: null } as any).eq("user_id", user.id);
                        if (!error) toast({ title: "Unterschrift gelöscht" });
                      }}
                      className="block text-sm font-bold text-indigo-500 hover:text-indigo-600"
                    >
                      Unterschrift ändern
                    </button>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <p className="text-sm text-slate-500">Zeichne deine Unterschrift. Sie wird beim Abschluss von Einsätzen automatisch verwendet.</p>
                    <SignaturePad
                      onSave={async (base64) => {
                        if (!user) return;
                        const { error } = await supabase.from("profiles").update({ signature_data: base64 } as any).eq("user_id", user.id);
                        if (error) toast({ title: "Fehler", variant: "destructive" });
                        else toast({ title: "Unterschrift gespeichert ✍️" });
                      }}
                    />
                  </div>
                )}
              </CollapsibleContent>
            </Collapsible>

            {/* ARCHIV */}
            <Collapsible className="bg-white rounded-[1.5rem] border border-slate-100 shadow-sm overflow-hidden">
              <CollapsibleTrigger className="flex items-center justify-between w-full p-4 lg:p-6 hover:bg-slate-50 group">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center text-slate-500">
                    <ClipboardList className="w-5 h-5" />
                  </div>
                  <h2 className="font-bold text-slate-800 text-lg">Einsatz-Archiv</h2>
                </div>
                <ChevronDown className="w-5 h-5 text-slate-400 group-data-[state=open]:rotate-180 transition-transform" />
              </CollapsibleTrigger>
              <CollapsibleContent className="px-4 lg:px-6 pb-4 lg:pb-6">
                <CompletedBookingsList role="sitter" id={sitterProfile?.id || ""} />
              </CollapsibleContent>
            </Collapsible>

            <Button
              onClick={handleSaveAll}
              disabled={saving}
              className="w-full py-6 lg:py-8 text-base lg:text-lg rounded-[1.5rem] bg-slate-900 hover:bg-slate-800 text-white font-bold shadow-md active:scale-[0.98] transition-all"
            >
              {saving ? <Loader2 className="w-6 h-6 animate-spin mr-2" /> : "Profil & Kalender speichern"}
            </Button>
          </div>

          {/* SIDEBAR */}
          <div className="lg:col-span-1 space-y-6">
            <div className="bg-white rounded-[1.5rem] lg:rounded-[2rem] p-5 lg:p-8 border border-slate-100 shadow-[0_10px_30px_rgb(0,0,0,0.04)] text-center lg:sticky lg:top-24">
              <h3 className="font-heading font-extrabold text-slate-800 text-lg mb-4 lg:mb-6 text-left">Dein Trust-Score</h3>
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
                <DialogContent className="rounded-[2rem] max-w-md bg-white p-5 lg:p-8">
                  <DialogHeader className="mb-6">
                    <DialogTitle className="text-2xl font-black text-slate-800">Checkliste für 100%</DialogTitle>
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
                            <Circle className="w-5 h-5 text-slate-300" />
                          )}
                          <span className="text-sm font-bold text-slate-700">{item.label}</span>
                        </div>
                        <span className="text-xs font-black text-slate-400">+{item.points}</span>
                      </div>
                    ))}
                  </div>
                </DialogContent>
              </Dialog>
            </div>
          </div>
        </div>
        <button
          onClick={() => navigate("/abrechnung")}
          className="w-full p-5 border-[3px] border-slate-200 rounded-[2.5rem] bg-white flex items-center justify-between hover:bg-slate-50 transition-colors mt-6"
        >
          <div className="flex items-center gap-4">
            <div className="p-3 bg-slate-100 rounded-2xl text-slate-600">
              <Euro className="w-5 h-5" />
            </div>
            <span className="text-lg font-bold text-slate-800">Einnahmen & Abrechnung</span>
          </div>
          <ChevronRight className="w-5 h-5 text-slate-400" />
        </button>
        <Button variant="ghost" onClick={signOut} className="w-full rounded-2xl text-muted-foreground hover:text-destructive mt-4 mb-4">
          <LogOut className="w-4 h-4 mr-2" /> Abmelden
        </Button>
      </div>
    </AppShell>
  );
};

export default SitterProfile;
