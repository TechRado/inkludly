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
  ClipboardList,
  Heart,
  Info,
  Check,
  Circle,
} from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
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
  { label: "Vormittags", range: "08:00 - 12:00", value: "vormittags" },
  { label: "Nachmittags", range: "12:00 - 17:00", value: "nachmittags" },
  { label: "Abends", range: "17:00 - 21:00", value: "abends" },
];

const SPECIALIZATIONS: { value: SpecType; label: string }[] = [
  { value: "autismus_buddy", label: "Autismus-Buddy" },
  { value: "gebaerdensprache", label: "Gebärdensprache" },
  { value: "rollstuhl", label: "Rollstuhl-erfahren" },
  { value: "pflege_erfahren", label: "Medizinische Begleitung" },
];

const SitterProfile = () => {
  const { user, profile, roles, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();

  // Daten-States
  const [sitterProfile, setSitterProfile] = useState<any>(null);
  const [documents, setDocuments] = useState<any[]>([]);
  const [specializations, setSpecializations] = useState<SpecType[]>([]);
  const [careCompetencies, setCareCompetencies] = useState<CareNeedType[]>([]);
  const [timeSlots, setTimeSlots] = useState<{ day: number; slot: TimeSlotValue }[]>([]);

  // UI-States
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);

  // Form-States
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
      setSitterProfile(sp);
      setExperienceYears(sp.experience_years ?? 0);
      setHourlyRate(sp.hourly_rate?.toString() ?? "");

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
    }

    setFullName(profile.full_name || "");
    setBio(profile.bio || "");
    setCity(profile.city || "");
    setPostalCode(profile.postal_code || "");
    setAvatarUrl(profile.avatar_url || null);
    setLoading(false);
  };

  const toggleSlot = (day: number, slot: TimeSlotValue) => {
    const exists = timeSlots.find((s) => s.day === day && s.slot === slot);
    if (exists) {
      setTimeSlots(timeSlots.filter((s) => !(s.day === day && s.slot === slot)));
    } else {
      setTimeSlots([...timeSlots, { day, slot }]);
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
      await supabase
        .from("sitter_profiles")
        .update({ experience_years: experienceYears, hourly_rate: hourlyRate ? parseFloat(hourlyRate) : null })
        .eq("id", sitterProfile.id);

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

      toast({ title: "Profil erfolgreich gespeichert! ✨" });
    } catch (e) {
      toast({ title: "Fehler beim Speichern", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  // Trust Score Berechnung
  const hasName = !!profile?.full_name;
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
    <div className="min-h-screen bg-slate-50/30 scroll-smooth">
      <Navbar />

      <div className="fixed inset-0 pointer-events-none overflow-hidden -z-10">
        <div className="absolute top-0 right-0 w-[500px] h-[500px] rounded-full bg-rose-100/30 blur-3xl" />
        <div className="absolute bottom-0 left-0 w-[500px] h-[500px] rounded-full bg-amber-100/30 blur-3xl" />
      </div>

      <div className="pt-24 pb-20 container mx-auto px-4 max-w-5xl">
        <div className="grid md:grid-cols-3 gap-8">
          <div className="md:col-span-2 space-y-8">
            {/* AVATAR & NAME */}
            <div className="flex flex-col items-center py-4 text-center">
              <div className="relative w-48 h-48">
                <div className="w-full h-full rounded-full overflow-hidden shadow-xl ring-4 ring-white bg-gradient-to-br from-rose-100 to-amber-100 flex items-center justify-center">
                  {avatarUrl ? (
                    <img src={avatarUrl} className="w-full h-full object-cover" />
                  ) : (
                    <UserIcon className="w-20 h-20 text-white" />
                  )}
                </div>
              </div>
              <h2 className="text-3xl font-black text-slate-800 mt-6 tracking-tight">{fullName || "Dein Name"}</h2>
            </div>

            {/* OFFENE TERMINANFRAGEN */}
            {sitterProfile && (
              <Collapsible
                defaultOpen
                className="bg-white rounded-[1.5rem] border border-slate-100 shadow-sm overflow-hidden"
              >
                <CollapsibleTrigger className="flex items-center justify-between w-full p-6 hover:bg-slate-50 transition-colors">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-orange-50 flex items-center justify-center text-orange-500">
                      <CalendarCheck className="w-5 h-5" />
                    </div>
                    <h2 className="font-bold text-slate-800 text-lg">Offene Terminanfragen</h2>
                  </div>
                  <ChevronDown className="w-5 h-5 text-slate-400" />
                </CollapsibleTrigger>
                <CollapsibleContent className="px-6 pb-6">
                  <BookingManager sitterProfileId={sitterProfile.id} />
                </CollapsibleContent>
              </Collapsible>
            )}

            {/* SMART KALENDER */}
            <div className="bg-white rounded-[2rem] border border-slate-100 shadow-sm overflow-hidden">
              <div className="p-6 bg-slate-50/50 flex items-center gap-3 border-b border-slate-100">
                <div className="w-10 h-10 rounded-xl bg-emerald-500 text-white flex items-center justify-center shadow-sm">
                  <CalendarDays className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="font-bold text-slate-800 text-lg">Meine Verfügbarkeit</h2>
                  <p className="text-[11px] text-slate-400 font-bold uppercase tracking-widest">
                    Wann hast du generell Zeit?
                  </p>
                </div>
              </div>

              <div className="p-6 overflow-x-auto">
                <div className="min-w-[550px]">
                  <div className="grid grid-cols-8 mb-4">
                    <div className="h-8"></div>
                    {DAYS.map((d) => (
                      <div
                        key={d}
                        className="text-center text-[11px] font-black text-slate-400 uppercase tracking-widest"
                      >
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
                            onClick={() => toggleSlot(dayIndex, hour.value)}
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

            {/* PERSÖNLICHE DATEN & BIO */}
            <Collapsible
              defaultOpen
              className="bg-white rounded-[1.5rem] border border-slate-100 shadow-sm overflow-hidden"
            >
              <CollapsibleTrigger className="flex items-center justify-between w-full p-6 hover:bg-slate-50 transition-colors">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-sky-50 flex items-center justify-center text-sky-500">
                    <FileText className="w-5 h-5" />
                  </div>
                  <h2 className="font-bold text-slate-800 text-lg">Persönliche Daten</h2>
                </div>
                <ChevronDown className="w-5 h-5 text-slate-400" />
              </CollapsibleTrigger>
              <CollapsibleContent className="px-6 pb-6">
                <div className="grid sm:grid-cols-2 gap-5 mb-6">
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
                <Label className="font-bold text-slate-700">Über mich</Label>
                <Textarea
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  rows={6}
                  placeholder="Erzähl was über dich. Was sollen die Familien über dich erfahren? Was macht dich aus? Wieso ist dir Inklusion wichtig?"
                  className="rounded-xl bg-slate-50/50 resize-none mt-2 leading-relaxed"
                />
              </CollapsibleContent>
            </Collapsible>

            {/* SKILLS & ERFAHRUNGEN */}
            <div className="grid md:grid-cols-2 gap-6">
              <Collapsible
                defaultOpen
                className="bg-white rounded-[1.5rem] border border-slate-100 shadow-sm overflow-hidden"
              >
                <CollapsibleTrigger className="flex items-center justify-between w-full p-6 hover:bg-slate-50 transition-colors">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-violet-50 flex items-center justify-center text-violet-500">
                      <Award className="w-5 h-5" />
                    </div>
                    <h2 className="font-bold text-slate-800 text-lg">Skills</h2>
                  </div>
                  <ChevronDown className="w-5 h-5 text-slate-400" />
                </CollapsibleTrigger>
                <CollapsibleContent className="px-6 pb-6">
                  <div className="space-y-3">
                    {SPECIALIZATIONS.map((spec) => (
                      <label
                        key={spec.value}
                        className={`flex items-center gap-3 p-3 rounded-xl border cursor-pointer transition-all ${specializations.includes(spec.value) ? "bg-violet-50 border-violet-200 shadow-sm" : "bg-slate-50 border-slate-100 opacity-80"}`}
                      >
                        <Checkbox
                          checked={specializations.includes(spec.value)}
                          onCheckedChange={(checked) => {
                            if (checked) setSpecializations([...specializations, spec.value]);
                            else setSpecializations(specializations.filter((s) => s !== spec.value));
                          }}
                        />
                        <span className="text-sm font-bold text-slate-700">{spec.label}</span>
                      </label>
                    ))}
                  </div>
                </CollapsibleContent>
              </Collapsible>

              <Collapsible
                defaultOpen
                className="bg-white rounded-[1.5rem] border border-slate-100 shadow-sm overflow-hidden"
              >
                <CollapsibleTrigger className="flex items-center justify-between w-full p-6 hover:bg-slate-50 transition-colors">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-amber-50 flex items-center justify-center text-amber-500">
                      <Heart className="w-5 h-5" />
                    </div>
                    <h2 className="font-bold text-slate-800 text-lg">Erfahrungen</h2>
                  </div>
                  <ChevronDown className="w-5 h-5 text-slate-400" />
                </CollapsibleTrigger>
                <CollapsibleContent className="px-6 pb-6">
                  <CareNeedsSelector selected={careCompetencies} onChange={setCareCompetencies} />
                </CollapsibleContent>
              </Collapsible>
            </div>

            {/* EINSATZ ARCHIV */}
            <Collapsible className="bg-white rounded-[1.5rem] border border-slate-100 shadow-sm overflow-hidden">
              <CollapsibleTrigger className="flex items-center justify-between w-full p-6 hover:bg-slate-50 transition-colors">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center text-slate-500">
                    <ClipboardList className="w-5 h-5" />
                  </div>
                  <h2 className="font-bold text-slate-800 text-lg">Einsatz-Archiv</h2>
                </div>
                <ChevronDown className="w-5 h-5 text-slate-400" />
              </CollapsibleTrigger>
              <CollapsibleContent className="px-6 pb-6">
                <CompletedBookingsList role="sitter" id={sitterProfile?.id || ""} />
              </CollapsibleContent>
            </Collapsible>

            <Button
              onClick={handleSaveAll}
              disabled={saving}
              className="w-full py-8 text-lg rounded-[1.5rem] bg-slate-900 hover:bg-slate-800 text-white font-bold shadow-md transition-all active:scale-[0.98]"
            >
              {saving ? <Loader2 className="w-6 h-6 animate-spin mr-2" /> : "Profil & Kalender speichern"}
            </Button>
          </div>

          {/* SIDEBAR */}
          <div className="space-y-6">
            <div className="bg-white rounded-[2rem] p-8 border border-slate-100 shadow-[0_10px_30px_rgb(0,0,0,0.04)] text-center sticky top-24">
              <h3 className="font-heading font-extrabold text-slate-800 text-lg mb-6">Dein Trust-Score</h3>
              <Dialog>
                <DialogTrigger asChild>
                  <button className="group flex flex-col items-center cursor-pointer active:scale-95 transition-transform outline-none w-full">
                    <div className="group-hover:drop-shadow-xl transition-all">
                      <TrustScore score={trustScoreValue} size="lg" />
                    </div>
                    <div className="flex items-center gap-1.5 mt-4 text-rose-500 font-bold text-xs uppercase tracking-widest bg-rose-50 px-4 py-2 rounded-full group-hover:bg-rose-100 transition-colors">
                      <Info className="w-3.5 h-3.5" /> Berechnung ansehen
                    </div>
                  </button>
                </DialogTrigger>
                <DialogContent className="rounded-[2.5rem] max-w-md bg-white border-0 shadow-2xl p-8">
                  <DialogHeader className="mb-6">
                    <DialogTitle className="text-2xl font-black text-slate-800">Checkliste für 100%</DialogTitle>
                  </DialogHeader>
                  <div className="space-y-3">
                    {[
                      { label: "Vollständiger Name", points: 10, done: hasName },
                      { label: "Profilbild", points: 10, done: hasAvatar },
                      { label: "Bio (>20 Zeichen)", points: 20, done: hasBio },
                      { label: "Fach-Dokument geprüft", points: 40, done: hasDocs },
                      { label: "Erfahrung angegeben", points: 20, done: experienceYears > 0 },
                    ].map((item) => (
                      <div
                        key={item.label}
                        className={`flex items-center justify-between p-4 rounded-2xl border ${item.done ? "bg-emerald-50 border-emerald-100" : "bg-slate-50 border-slate-100 opacity-60"}`}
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
              <p className="text-[11px] text-slate-400 font-bold uppercase mt-6 tracking-widest">Wichtig</p>
              <div className="p-4 bg-amber-50/80 rounded-2xl border border-amber-100 mt-2">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <p className="text-[12px] text-amber-800 text-left leading-relaxed">
                    Bitte achte auf die Richtigkeit deiner Angaben.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SitterProfile;
