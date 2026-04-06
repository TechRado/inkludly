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
import Navbar from "@/components/Navbar";
import TrustScore from "@/components/TrustScore";
import {
  Shield,
  Upload,
  CheckCircle2,
  FileText,
  Sparkles,
  Star,
  Loader2,
  CalendarDays,
  ChevronDown,
  User as UserIcon,
  FileBadge,
  Award,
  CalendarCheck,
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
} from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import type { Database } from "@/integrations/supabase/types";
import BookingManager from "@/components/BookingManager";
import CompletedBookingsList from "@/components/CompletedBookingsList";
import CareNeedsSelector, { type CareNeedType } from "@/components/CareNeedsSelector";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

// Typen & Konstanten
type TimeSlotValue = "vormittags" | "nachmittags" | "abends";
type SpecType = Database["public"]["Enums"]["specialization_type"];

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
  "Gebärdensprache",
  "Leichte Sprache",
].sort();

const SETTING_OPTIONS = [
  { value: "home", label: "Unterstützung zu Hause", icon: <Home className="w-4 h-4" /> },
  { value: "escort", label: "Begleitung zu Terminen", icon: <MapPin className="w-4 h-4" /> },
  { value: "leisure", label: "Freizeit & Ausflüge", icon: <Smile className="w-4 h-4" /> },
];

const SPECIALIZATIONS: { value: SpecType; label: string }[] = [
  { value: "autismus_buddy", label: "Autismus-Buddy" },
  { value: "gebaerdensprache", label: "Gebärdensprache" },
  { value: "rollstuhl", label: "Rollstuhl-erfahren" },
  { value: "pflege_erfahren", label: "Medizinische Begleitung" },
];

const SitterProfile = () => {
  const { user, profile, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();

  const [sitterProfile, setSitterProfile] = useState<any>(null);
  const [documents, setDocuments] = useState<any[]>([]);
  const [specializations, setSpecializations] = useState<SpecType[]>([]);
  const [careCompetencies, setCareCompetencies] = useState<CareNeedType[]>([]);
  const [timeSlots, setTimeSlots] = useState<{ day: number; slot: TimeSlotValue }[]>([]);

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
      setSelectedLanguages(sitterData.languages || []);
      setSettingPreference(sitterData.setting_preference || []);
      setIsSmoker(sitterData.is_smoker ? "yes" : "no");
      setIsPetFriendly(sitterData.has_pets ? "yes" : "no");

      const { data: slots } = await supabase
        .from("sitter_time_slots")
        .select("day_of_week, time_slot")
        .eq("sitter_profile_id", sitterData.id);
      if (slots) setTimeSlots(slots.map((s) => ({ day: s.day_of_week, slot: s.time_slot as TimeSlotValue })));

      const { data: docs } = await supabase.from("sitter_documents").select("*").eq("sitter_profile_id", sitterData.id);
      if (docs) setDocuments(docs);

      const { data: specs } = await supabase
        .from("sitter_profile_specializations")
        .select("specialization")
        .eq("sitter_profile_id", sitterData.id);
      if (specs) setSpecializations(specs.map((s) => s.specialization));

      const { data: comps } = await supabase
        .from("sitter_care_competencies")
        .select("care_need_type")
        .eq("sitter_profile_id", sitterData.id);
      if (comps) setCareCompetencies(comps.map((c) => c.care_need_type as CareNeedType));
    }

    setFullName(profile.full_name || "");
    setBio(profile.bio || "");
    setCity(profile.city || "");
    setPostalCode(profile.postal_code || "");
    setAvatarUrl(profile.avatar_url || null);
    setLoading(false);
  };

  const handleSaveAll = async () => {
    if (!user || !sitterProfile) return;
    setSaving(true);
    try {
      await supabase
        .from("profiles")
        .update({ full_name: fullName, bio, city, postal_code: postalCode })
        .eq("id", user.id);
      await supabase
        .from("sitter_profiles")
        .update({
          experience_years: experienceYears,
          hourly_rate: hourlyRate ? parseFloat(hourlyRate) : null,
          languages: selectedLanguages,
          setting_preference: settingPreference,
          is_smoker: isSmoker === "yes",
          has_pets: isPetFriendly === "yes",
        } as any)
        .eq("id", sitterProfile.id);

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
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="animate-spin" />
      </div>
    );

  return (
    <div className="min-h-screen bg-slate-50/30">
      <Navbar />
      <div className="pt-24 pb-20 container mx-auto px-4 max-w-5xl">
        <div className="grid md:grid-cols-3 gap-8">
          <div className="md:col-span-2 space-y-8">
            {/* NAME & AVATAR SECTION */}
            <div className="text-center">
              <div className="relative w-32 h-32 mx-auto mb-4">
                <div className="w-full h-full rounded-full overflow-hidden bg-slate-200">
                  {avatarUrl ? (
                    <img src={avatarUrl} className="w-full h-full object-cover" />
                  ) : (
                    <UserIcon className="w-full h-full p-6 text-white" />
                  )}
                </div>
              </div>
              <h2 className="text-2xl font-bold">{fullName || "Dein Name"}</h2>
            </div>

            {/* EINSATZBEREICHE */}
            <Collapsible
              defaultOpen
              className="bg-white rounded-[1.5rem] border border-slate-100 shadow-sm overflow-hidden"
            >
              <CollapsibleTrigger className="flex items-center justify-between w-full p-6 hover:bg-slate-50 group">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-rose-50 flex items-center justify-center text-rose-500">
                    <Sparkles className="w-5 h-5" />
                  </div>
                  <h2 className="font-bold text-slate-800 text-lg">Einsatzbereiche</h2>
                </div>
                <ChevronDown className="w-5 h-5 text-slate-400 group-data-[state=open]:rotate-180 transition-transform" />
              </CollapsibleTrigger>
              <CollapsibleContent className="px-6 pb-6">
                <div className="grid gap-3">
                  {SETTING_OPTIONS.map((opt) => (
                    <label
                      key={opt.value}
                      className="flex items-center justify-between p-4 rounded-2xl border-2 cursor-pointer transition-all"
                    >
                      <div className="flex items-center gap-3">
                        {opt.icon}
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

            {/* PERSÖNLICHE DATEN & WEITERE SEKTIONEN... (hier folgen Bio, Skills, etc.) */}
            <Button onClick={handleSaveAll} disabled={saving} className="w-full py-6 rounded-2xl">
              {saving ? "Wird gespeichert..." : "Profil speichern"}
            </Button>
          </div>

          {/* SIDEBAR */}
          <div className="md:col-span-1">
            <div className="bg-white p-6 rounded-3xl border shadow-sm sticky top-24">
              <h3 className="font-bold mb-4">Trust-Score</h3>
              <TrustScore score={trustScoreValue} size="lg" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SitterProfile;
