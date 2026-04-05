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
import { motion } from "framer-motion";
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
  Lightbulb,
  HandMetal,
  Info,
} from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import type { Database } from "@/integrations/supabase/types";
import AvailabilityCalendar from "@/components/AvailabilityCalendar";
import BookingManager from "@/components/BookingManager";
import CompletedBookingsList from "@/components/CompletedBookingsList";
import CareNeedsSelector, { type CareNeedType } from "@/components/CareNeedsSelector";
import TimeSlotGrid, { type TimeSlotEntry } from "@/components/TimeSlotGrid";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

type SpecType = Database["public"]["Enums"]["specialization_type"];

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

  const [sitterProfile, setSitterProfile] = useState<Database["public"]["Tables"]["sitter_profiles"]["Row"] | null>(
    null,
  );
  const [documents, setDocuments] = useState<Database["public"]["Tables"]["sitter_documents"]["Row"][]>([]);
  const [specializations, setSpecializations] = useState<SpecType[]>([]);
  const [careCompetencies, setCareCompetencies] = useState<CareNeedType[]>([]);
  const [timeSlots, setTimeSlots] = useState<TimeSlotEntry[]>([]);
  const [maxRadiusKm, setMaxRadiusKm] = useState(10);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);

  // Form state
  const [fullName, setFullName] = useState("");
  const [bio, setBio] = useState("");
  const [city, setCity] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [experienceYears, setExperienceYears] = useState(0);
  const [hourlyRate, setHourlyRate] = useState("");
  const [qualifications, setQualifications] = useState("");

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      navigate("/auth");
      return;
    }
    if (!roles.includes("fachkraft")) {
      navigate("/");
      return;
    }
    fetchData();
  }, [user, roles, authLoading]);

  const fetchData = async () => {
    if (!user || !profile) return;
    setLoading(true);

    const { data: sp } = await supabase.from("sitter_profiles").select("*").eq("profile_id", profile.id).single();

    if (sp) {
      setSitterProfile(sp);
      setExperienceYears(sp.experience_years ?? 0);
      setHourlyRate(sp.hourly_rate?.toString() ?? "");
      setQualifications(sp.qualifications ?? "");
      setMaxRadiusKm(sp.max_radius_km ?? 10);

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

      const { data: slots } = await supabase
        .from("sitter_time_slots")
        .select("day_of_week, time_slot")
        .eq("sitter_profile_id", sp.id);
      if (slots)
        setTimeSlots(
          slots.map((s) => ({ day_of_week: s.day_of_week, time_slot: s.time_slot as TimeSlotEntry["time_slot"] })),
        );
    }

    setFullName(profile.full_name);
    setBio(profile.bio ?? "");
    setCity(profile.city ?? "");
    setPostalCode(profile.postal_code ?? "");
    setAvatarUrl(profile.avatar_url ?? null);
    setLoading(false);
  };

  const handleSave = async () => {
    if (!user || !profile || !sitterProfile) return;
    setSaving(true);

    await supabase
      .from("profiles")
      .update({ full_name: fullName, bio, city, postal_code: postalCode })
      .eq("id", profile.id);
    await supabase
      .from("sitter_profiles")
      .update({
        experience_years: experienceYears,
        hourly_rate: hourlyRate ? parseFloat(hourlyRate) : null,
        qualifications,
        max_radius_km: maxRadiusKm,
      })
      .eq("id", sitterProfile.id);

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

    await supabase.from("sitter_time_slots").delete().eq("sitter_profile_id", sitterProfile.id);
    if (timeSlots.length > 0) {
      await supabase
        .from("sitter_time_slots")
        .insert(
          timeSlots.map((s) => ({
            sitter_profile_id: sitterProfile.id,
            day_of_week: s.day_of_week,
            time_slot: s.time_slot,
          })),
        );
    }

    toast({ title: "Profil erfolgreich gespeichert! 🌈" });
    setSaving(false);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files?.[0] || !user || !sitterProfile) return;
    const file = e.target.files[0];
    setUploading(true);

    const filePath = `${user.id}/${Date.now()}_${file.name}`;
    const { error: uploadError } = await supabase.storage.from("sitter-documents").upload(filePath, file);

    if (uploadError) {
      toast({ title: "Upload fehlgeschlagen", description: uploadError.message, variant: "destructive" });
      setUploading(false);
      return;
    }

    const { error: dbError } = await supabase
      .from("sitter_documents")
      .insert({ sitter_profile_id: sitterProfile.id, file_path: filePath, document_type: "qualification" });

    if (dbError) {
      toast({ title: "Fehler", description: dbError.message, variant: "destructive" });
    } else {
      toast({ title: "Dokument hochgeladen", description: "Wir prüfen es schnellstmöglich." });
      fetchData();
    }
    setUploading(false);
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files?.[0] || !user) return;
    const file = e.target.files[0];
    if (!file.type.startsWith("image/")) {
      toast({ title: "Nur Bilddateien erlaubt", variant: "destructive" });
      return;
    }
    setUploadingAvatar(true);

    const ext = file.name.split(".").pop();
    const filePath = `${user.id}/avatar.${ext}`;

    await supabase.storage.from("avatars").remove([filePath]);
    const { error: uploadError } = await supabase.storage.from("avatars").upload(filePath, file, { upsert: true });

    if (uploadError) {
      toast({ title: "Upload fehlgeschlagen", description: uploadError.message, variant: "destructive" });
      setUploadingAvatar(false);
      return;
    }

    const { data: publicUrlData } = supabase.storage.from("avatars").getPublicUrl(filePath);
    const newUrl = publicUrlData.publicUrl + "?t=" + Date.now();

    await supabase.from("profiles").update({ avatar_url: newUrl }).eq("id", profile!.id);
    setAvatarUrl(newUrl);
    toast({ title: "Profilbild aktualisiert!" });
    setUploadingAvatar(false);
  };

  const handleAvatarDelete = async () => {
    if (!user || !profile) return;
    setUploadingAvatar(true);
    const { data: files } = await supabase.storage.from("avatars").list(user.id);
    if (files && files.length > 0) {
      await supabase.storage.from("avatars").remove(files.map((f) => `${user.id}/${f.name}`));
    }
    await supabase.from("profiles").update({ avatar_url: null }).eq("id", profile.id);
    setAvatarUrl(null);
    toast({ title: "Profilbild entfernt" });
    setUploadingAvatar(false);
  };

  const toggleSpecialization = (spec: SpecType) => {
    setSpecializations((prev) => (prev.includes(spec) ? prev.filter((s) => s !== spec) : [...prev, spec]));
  };

  const calcTrustScore = () => {
    let score = 0;
    if (profile?.full_name) score += 10;
    if (bio) score += 10;
    const validatedDocs = documents.filter((d) => d.validation_status === "validated").length;
    score += validatedDocs * 30;
    score += Math.min(experienceYears * 2, 20);
    return Math.min(score, 100);
  };

  if (authLoading || loading) {
    return (
      <div className="min-h-screen bg-slate-50/50 flex items-center justify-center">
        <Loader2 className="w-10 h-10 animate-spin text-rose-400" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50/30 scroll-smooth">
      <Navbar />

      {/* Soft Background Elements */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden -z-10">
        <div className="absolute top-0 right-0 w-[500px] h-[500px] rounded-full bg-rose-100/30 blur-3xl" />
        <div className="absolute bottom-0 left-0 w-[500px] h-[500px] rounded-full bg-amber-100/30 blur-3xl" />
      </div>

      <div className="pt-24 pb-20">
        <div className="container mx-auto px-4 max-w-5xl">
          <div className="flex flex-col md:flex-row md:items-center justify-between mb-10 gap-6">
            <div>
              <h1 className="font-heading text-3xl md:text-4xl font-extrabold text-slate-800 tracking-tight">
                Mein Sitter-Profil
              </h1>
              <p className="text-slate-500 mt-2 text-lg">Bearbeite dein Profil und verwalte deine Anfragen.</p>
            </div>

            {/* Klickbarer Trust Score mit Smooth Scroll */}
            <a
              href="#trust-score-info"
              className="group flex flex-col items-center md:items-end cursor-pointer transition-all active:scale-95"
            >
              <div className="group-hover:shadow-md transition-shadow rounded-full">
                <TrustScore score={calcTrustScore()} size="lg" />
              </div>
              <div className="flex items-center gap-1 mt-1.5 opacity-60 group-hover:opacity-100 transition-opacity">
                <Info className="w-3 h-3 text-slate-400" />
                <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                  Wie wird das berechnet?
                </span>
              </div>
            </a>
          </div>

          <div className="grid md:grid-cols-3 gap-8">
            {/* Main Column */}
            <div className="md:col-span-2 space-y-6">
              {/* 1. DEIN PROFILBILD (Interaktiv) */}
              <div className="bg-white rounded-[1.5rem] border border-slate-100 shadow-[0_4px_20px_rgb(0,0,0,0.03)] overflow-hidden">
                <div className="p-6 border-b border-slate-50/50">
                  <h2 className="font-heading font-bold text-slate-800 text-lg">Dein Profilbild</h2>
                </div>
                <div className="p-8 flex flex-col items-center text-center">
                  {/* Avatar Circle - passt sich an, wenn Bild da ist */}
                  <div
                    className={`relative group transition-all duration-500 ${avatarUrl ? "w-48 h-48 mb-2" : "w-40 h-40 mb-6"}`}
                  >
                    <div className="w-full h-full rounded-full overflow-hidden bg-gradient-to-br from-rose-100 via-sky-100 to-amber-100 flex items-center justify-center shadow-inner border-[6px] border-white ring-1 ring-slate-100">
                      {avatarUrl ? (
                        <img src={avatarUrl} alt="Profilbild" className="w-full h-full object-cover" />
                      ) : (
                        <UserIcon className="w-16 h-16 text-rose-300/80" strokeWidth={2} />
                      )}
                    </div>

                    {/* Hover-Effekte: Unterscheiden sich, ob Bild da ist oder nicht */}
                    {avatarUrl ? (
                      // Hover wenn Bild existiert (Die Optionen)
                      <div className="absolute inset-0 rounded-full flex flex-col items-center justify-center gap-3 bg-slate-900/60 opacity-0 group-hover:opacity-100 transition-all duration-300 backdrop-blur-[2px]">
                        {uploadingAvatar ? (
                          <Loader2 className="w-8 h-8 animate-spin text-white" />
                        ) : (
                          <>
                            <label className="cursor-pointer bg-white/20 hover:bg-white/40 text-white px-4 py-2 rounded-full text-xs font-bold flex items-center gap-1.5 transition-colors shadow-sm w-32 justify-center">
                              <Upload className="w-3.5 h-3.5" /> Neues Foto
                              <input
                                type="file"
                                className="hidden"
                                accept="image/*"
                                onChange={handleAvatarUpload}
                                disabled={uploadingAvatar}
                              />
                            </label>
                            <button
                              onClick={handleAvatarDelete}
                              disabled={uploadingAvatar}
                              className="cursor-pointer bg-rose-500/80 hover:bg-rose-500 text-white px-4 py-2 rounded-full text-xs font-bold flex items-center gap-1.5 transition-colors shadow-sm w-32 justify-center"
                            >
                              <Trash2 className="w-3.5 h-3.5" /> Entfernen
                            </button>
                          </>
                        )}
                      </div>
                    ) : (
                      // Hover wenn KEIN Bild da ist (Simpler Upload-Klick)
                      <label className="absolute inset-0 rounded-full cursor-pointer flex items-center justify-center bg-slate-900/40 opacity-0 group-hover:opacity-100 transition-opacity backdrop-blur-sm">
                        {uploadingAvatar ? (
                          <Loader2 className="w-8 h-8 animate-spin text-white" />
                        ) : (
                          <Upload className="w-8 h-8 text-white" />
                        )}
                        <input
                          type="file"
                          className="hidden"
                          accept="image/*"
                          onChange={handleAvatarUpload}
                          disabled={uploadingAvatar}
                        />
                      </label>
                    )}
                  </div>

                  {/* Bedingte Ansicht: Text & dicke Buttons nur wenn KEIN Bild da ist */}
                  {!avatarUrl && (
                    <>
                      <div className="flex items-center gap-3 mb-6">
                        <Button
                          onClick={() => document.getElementById("avatar-upload-empty")?.click()}
                          disabled={uploadingAvatar}
                          className="rounded-full bg-slate-900 hover:bg-slate-800 text-white font-semibold px-6 shadow-sm"
                        >
                          {uploadingAvatar ? "Lädt..." : "Foto hochladen"}
                        </Button>
                        <input
                          id="avatar-upload-empty"
                          type="file"
                          className="hidden"
                          accept="image/*"
                          onChange={handleAvatarUpload}
                          disabled={uploadingAvatar}
                        />
                      </div>

                      <div className="bg-slate-50 p-4 rounded-2xl w-full">
                        <p className="text-sm text-slate-600 leading-relaxed font-medium">
                          Zeig den Familien, wer du bist. Ein echtes, freundliches Foto schafft am schnellsten Vertrauen
                          bei den Eltern.
                          <span className="text-[13px] text-slate-400 mt-1 block font-normal">
                            (JPG oder PNG, max. 5 MB)
                          </span>
                        </p>
                      </div>
                    </>
                  )}

                  {/* Bedingte Ansicht: Kleiner Hinweis, wenn ein Bild hochgeladen WURDE */}
                  {avatarUrl && (
                    <motion.div
                      initial={{ opacity: 0, y: -10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="mt-3 flex items-center gap-1.5 bg-emerald-50 text-emerald-600 px-4 py-2 rounded-full border border-emerald-100"
                    >
                      <CheckCircle2 className="w-4 h-4" strokeWidth={2.5} />
                      <span className="text-[13px] font-bold">Dein Profilbild sieht super aus!</span>
                    </motion.div>
                  )}
                </div>
              </div>

              {/* 2. OFFENE TERMINANFRAGEN */}
              {sitterProfile && (
                <Collapsible
                  defaultOpen
                  className="bg-white rounded-[1.5rem] border border-slate-100 shadow-[0_4px_20px_rgb(0,0,0,0.03)] overflow-hidden"
                >
                  <CollapsibleTrigger className="flex items-center justify-between w-full p-6 pb-5 cursor-pointer group hover:bg-slate-50/50 transition-colors">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-orange-50 flex items-center justify-center text-orange-500">
                        <CalendarCheck className="w-5 h-5" strokeWidth={1.5} />
                      </div>
                      <div className="text-left">
                        <h2 className="font-heading font-bold text-slate-800 text-lg">Offene Terminanfragen</h2>
                        <p className="text-xs font-medium text-slate-500">Eltern, die auf deine Antwort warten</p>
                      </div>
                    </div>
                    <ChevronDown className="w-5 h-5 text-slate-400 transition-transform duration-200 group-data-[state=open]:rotate-180" />
                  </CollapsibleTrigger>
                  <CollapsibleContent className="px-6 pb-6 pt-2">
                    <BookingManager sitterProfileId={sitterProfile.id} />
                  </CollapsibleContent>
                </Collapsible>
              )}

              {/* 3. PERSÖNLICHE DATEN */}
              <Collapsible
                defaultOpen
                className="bg-white rounded-[1.5rem] border border-slate-100 shadow-[0_4px_20px_rgb(0,0,0,0.03)] overflow-hidden"
              >
                <CollapsibleTrigger className="flex items-center justify-between w-full p-6 pb-5 cursor-pointer group hover:bg-slate-50/50 transition-colors">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-sky-50 flex items-center justify-center text-sky-500">
                      <FileText className="w-5 h-5" strokeWidth={1.5} />
                    </div>
                    <h2 className="font-heading font-bold text-slate-800 text-lg">Persönliche Daten</h2>
                  </div>
                  <ChevronDown className="w-5 h-5 text-slate-400 transition-transform duration-200 group-data-[state=open]:rotate-180" />
                </CollapsibleTrigger>
                <CollapsibleContent className="px-6 pb-6 pt-2">
                  <div className="grid sm:grid-cols-2 gap-5">
                    <div className="space-y-2">
                      <Label htmlFor="fullName" className="text-slate-600 font-semibold">
                        Vollständiger Name
                      </Label>
                      <Input
                        id="fullName"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        className="rounded-xl border-slate-200 focus-visible:ring-sky-500/20 bg-slate-50/50"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="city" className="text-slate-600 font-semibold">
                        Stadt
                      </Label>
                      <Input
                        id="city"
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        className="rounded-xl border-slate-200 focus-visible:ring-sky-500/20 bg-slate-50/50"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="postalCode" className="text-slate-600 font-semibold">
                        Postleitzahl
                      </Label>
                      <Input
                        id="postalCode"
                        value={postalCode}
                        onChange={(e) => setPostalCode(e.target.value)}
                        className="rounded-xl border-slate-200 focus-visible:ring-sky-500/20 bg-slate-50/50"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="maxRadius" className="text-slate-600 font-semibold">
                        Maximaler Einsatzradius
                      </Label>
                      <Select value={maxRadiusKm.toString()} onValueChange={(v) => setMaxRadiusKm(parseInt(v))}>
                        <SelectTrigger className="rounded-xl border-slate-200 bg-slate-50/50">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="rounded-xl border-slate-100 shadow-lg">
                          <SelectItem value="5">5 km</SelectItem>
                          <SelectItem value="10">10 km</SelectItem>
                          <SelectItem value="25">25 km</SelectItem>
                          <SelectItem value="50">50 km</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="experienceYears" className="text-slate-600 font-semibold">
                        Erfahrung (Jahre)
                      </Label>
                      <Input
                        id="experienceYears"
                        type="number"
                        min={0}
                        value={experienceYears}
                        onChange={(e) => setExperienceYears(parseInt(e.target.value) || 0)}
                        className="rounded-xl border-slate-200 focus-visible:ring-sky-500/20 bg-slate-50/50"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="hourlyRate" className="text-slate-600 font-semibold">
                        Stundensatz (€)
                      </Label>
                      <Input
                        id="hourlyRate"
                        type="number"
                        step="0.50"
                        value={hourlyRate}
                        onChange={(e) => setHourlyRate(e.target.value)}
                        placeholder="z.B. 25.00"
                        className="rounded-xl border-slate-200 focus-visible:ring-sky-500/20 bg-slate-50/50"
                      />
                    </div>
                  </div>
                  <div className="mt-5 space-y-2">
                    <Label htmlFor="bio" className="text-slate-600 font-semibold">
                      Über mich
                    </Label>
                    <Textarea
                      id="bio"
                      value={bio}
                      onChange={(e) => setBio(e.target.value)}
                      rows={4}
                      placeholder="Erzähle den Familien etwas über dich, deine Motivation und wie du arbeitest..."
                      className="rounded-xl border-slate-200 focus-visible:ring-sky-500/20 bg-slate-50/50 resize-none"
                    />
                  </div>
                  <div className="mt-5 space-y-2">
                    <Label htmlFor="qualifications" className="text-slate-600 font-semibold">
                      Qualifikationen & Ausbildung
                    </Label>
                    <Textarea
                      id="qualifications"
                      value={qualifications}
                      onChange={(e) => setQualifications(e.target.value)}
                      rows={3}
                      placeholder="z.B. Staatlich anerkannte:r Heilerziehungspfleger:in..."
                      className="rounded-xl border-slate-200 focus-visible:ring-sky-500/20 bg-slate-50/50 resize-none"
                    />
                  </div>
                </CollapsibleContent>
              </Collapsible>

              {/* 4. SPEZIALISIERUNGEN & ERFAHRUNGEN */}
              <div className="grid md:grid-cols-2 gap-6">
                <Collapsible className="bg-white rounded-[1.5rem] border border-slate-100 shadow-[0_4px_20px_rgb(0,0,0,0.03)] overflow-hidden">
                  <CollapsibleTrigger className="flex items-center justify-between w-full p-6 pb-5 cursor-pointer group hover:bg-slate-50/50 transition-colors">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-violet-50 flex items-center justify-center text-violet-500">
                        <Award className="w-5 h-5" strokeWidth={1.5} />
                      </div>
                      <h2 className="font-heading font-bold text-slate-800 text-lg">Spezialisierungen</h2>
                    </div>
                    <ChevronDown className="w-5 h-5 text-slate-400 transition-transform duration-200 group-data-[state=open]:rotate-180" />
                  </CollapsibleTrigger>
                  <CollapsibleContent className="px-6 pb-6 pt-2">
                    <div className="grid grid-cols-1 gap-3">
                      {SPECIALIZATIONS.map((spec) => (
                        <label
                          key={spec.value}
                          className={`flex items-center gap-3 p-4 rounded-2xl border cursor-pointer transition-all ${specializations.includes(spec.value) ? "border-violet-300 bg-violet-50/50 shadow-sm" : "border-slate-100 bg-slate-50 hover:border-violet-200 hover:bg-slate-50/80"}`}
                        >
                          <Checkbox
                            checked={specializations.includes(spec.value)}
                            onCheckedChange={() => toggleSpecialization(spec.value)}
                            className="data-[state=checked]:bg-violet-500 data-[state=checked]:border-violet-500"
                          />
                          <span className="text-[15px] font-semibold text-slate-700">{spec.label}</span>
                        </label>
                      ))}
                    </div>
                  </CollapsibleContent>
                </Collapsible>

                <Collapsible className="bg-white rounded-[1.5rem] border border-slate-100 shadow-[0_4px_20px_rgb(0,0,0,0.03)] overflow-hidden">
                  <CollapsibleTrigger className="flex items-center justify-between w-full p-6 pb-5 cursor-pointer group hover:bg-slate-50/50 transition-colors">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-amber-50 flex items-center justify-center text-amber-500">
                        <Heart className="w-5 h-5" strokeWidth={1.5} />
                      </div>
                      <h2 className="font-heading font-bold text-slate-800 text-lg">Erfahrungen</h2>
                    </div>
                    <ChevronDown className="w-5 h-5 text-slate-400 transition-transform duration-200 group-data-[state=open]:rotate-180" />
                  </CollapsibleTrigger>
                  <CollapsibleContent className="px-6 pb-6 pt-2">
                    <p className="text-[13px] text-slate-500 mb-4 leading-relaxed">
                      Wähle die Bereiche aus, in denen du dich sicher fühlst.
                    </p>
                    <CareNeedsSelector selected={careCompetencies} onChange={setCareCompetencies} />
                  </CollapsibleContent>
                </Collapsible>
              </div>

              {/* 5. ZEITEN & KALENDER */}
              <Collapsible className="bg-white rounded-[1.5rem] border border-slate-100 shadow-[0_4px_20px_rgb(0,0,0,0.03)] overflow-hidden">
                <CollapsibleTrigger className="flex items-center justify-between w-full p-6 pb-5 cursor-pointer group hover:bg-slate-50/50 transition-colors">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-emerald-50 flex items-center justify-center text-emerald-500">
                      <CalendarDays className="w-5 h-5" strokeWidth={1.5} />
                    </div>
                    <h2 className="font-heading font-bold text-slate-800 text-lg">Zeiten & Kalender</h2>
                  </div>
                  <ChevronDown className="w-5 h-5 text-slate-400 transition-transform duration-200 group-data-[state=open]:rotate-180" />
                </CollapsibleTrigger>
                <CollapsibleContent className="px-6 pb-6 pt-2 space-y-8">
                  <div>
                    <h3 className="font-semibold text-slate-700 mb-2">Generelle Verfügbarkeit</h3>
                    <p className="text-sm text-slate-500 mb-4">Wann hast du normalerweise Zeit für Einsätze?</p>
                    <TimeSlotGrid selected={timeSlots} onChange={setTimeSlots} />
                  </div>
                  {sitterProfile && (
                    <div className="pt-6 border-t border-slate-100">
                      <h3 className="font-semibold text-slate-700 mb-2">Dein Live-Kalender</h3>
                      <p className="text-sm text-slate-500 mb-4">Blockiere spezifische Tage oder trage Urlaub ein.</p>
                      <AvailabilityCalendar sitterProfileId={sitterProfile.id} editable />
                    </div>
                  )}
                </CollapsibleContent>
              </Collapsible>

              {/* 6. DOKUMENTE */}
              <Collapsible className="bg-white rounded-[1.5rem] border border-slate-100 shadow-[0_4px_20px_rgb(0,0,0,0.03)] overflow-hidden">
                <CollapsibleTrigger className="flex items-center justify-between w-full p-6 pb-5 cursor-pointer group hover:bg-slate-50/50 transition-colors">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-indigo-50 flex items-center justify-center text-indigo-500">
                      <FileBadge className="w-5 h-5" strokeWidth={1.5} />
                    </div>
                    <h2 className="font-heading font-bold text-slate-800 text-lg">Zertifikate & Dokumente</h2>
                  </div>
                  <ChevronDown className="w-5 h-5 text-slate-400 transition-transform duration-200 group-data-[state=open]:rotate-180" />
                </CollapsibleTrigger>
                <CollapsibleContent className="px-6 pb-6 pt-2">
                  <p className="text-[15px] text-slate-500 mb-6 leading-relaxed">
                    Lade Nachweise hoch (z.B. Urkunden, Zeugnisse). Wir prüfen sie und schalten das begehrte{" "}
                    <span className="font-bold text-emerald-600">Geprüft-Siegel</span> für dich frei.
                  </p>

                  {documents.length > 0 && (
                    <div className="space-y-3 mb-6">
                      {documents.map((doc) => (
                        <div
                          key={doc.id}
                          className="flex items-center justify-between p-4 bg-slate-50 rounded-2xl border border-slate-100"
                        >
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-full bg-white flex items-center justify-center shadow-sm">
                              <FileText className="w-4 h-4 text-slate-400" />
                            </div>
                            <span className="text-[14px] font-semibold text-slate-700">
                              {doc.file_path.split("/").pop()}
                            </span>
                          </div>
                          <span
                            className={`text-[11px] font-bold uppercase tracking-wider px-3 py-1.5 rounded-full ${
                              doc.validation_status === "validated"
                                ? "bg-emerald-100 text-emerald-700"
                                : doc.validation_status === "rejected"
                                  ? "bg-rose-100 text-rose-700"
                                  : "bg-amber-100 text-amber-700"
                            }`}
                          >
                            {doc.validation_status === "validated"
                              ? "Geprüft ✓"
                              : doc.validation_status === "rejected"
                                ? "Abgelehnt"
                                : "In Prüfung"}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  <label className="flex flex-col items-center justify-center gap-3 p-8 border-2 border-dashed border-slate-200 bg-slate-50/50 hover:bg-slate-50 rounded-[1.5rem] cursor-pointer transition-colors group">
                    <div className="w-12 h-12 rounded-full bg-white shadow-sm flex items-center justify-center group-hover:scale-110 transition-transform">
                      {uploading ? (
                        <Loader2 className="w-5 h-5 animate-spin text-indigo-500" />
                      ) : (
                        <Upload className="w-5 h-5 text-indigo-500" strokeWidth={1.5} />
                      )}
                    </div>
                    <span className="text-[15px] font-semibold text-slate-600">
                      {uploading ? "Wird hochgeladen..." : "Dokument auswählen (PDF, JPG, PNG)"}
                    </span>
                    <input
                      type="file"
                      className="hidden"
                      accept=".pdf,.jpg,.jpeg,.png"
                      onChange={handleFileUpload}
                      disabled={uploading}
                    />
                  </label>
                </CollapsibleContent>
              </Collapsible>

              {/* 7. ABGESCHLOSSENE EINSÄTZE (Ganz nach unten verschoben) */}
              {sitterProfile && (
                <Collapsible className="bg-white rounded-[1.5rem] border border-slate-100 shadow-[0_4px_20px_rgb(0,0,0,0.03)] overflow-hidden mt-8">
                  <CollapsibleTrigger className="flex items-center justify-between w-full p-6 pb-5 cursor-pointer group hover:bg-slate-50/50 transition-colors">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center text-slate-500">
                        <ClipboardList className="w-5 h-5" strokeWidth={1.5} />
                      </div>
                      <h2 className="font-heading font-bold text-slate-800 text-lg">Abgeschlossene Einsätze</h2>
                    </div>
                    <ChevronDown className="w-5 h-5 text-slate-400 transition-transform duration-200 group-data-[state=open]:rotate-180" />
                  </CollapsibleTrigger>
                  <CollapsibleContent className="px-6 pb-6 pt-2">
                    <CompletedBookingsList role="sitter" id={sitterProfile.id} />
                  </CollapsibleContent>
                </Collapsible>
              )}

              {/* Speichern Button */}
              <div className="pt-6">
                <Button
                  onClick={handleSave}
                  disabled={saving}
                  className="w-full py-7 text-lg rounded-[1.5rem] bg-slate-900 hover:bg-slate-800 text-white font-bold shadow-md border-0 transition-all active:scale-[0.98]"
                >
                  {saving ? <Loader2 className="w-6 h-6 animate-spin mr-2" /> : null}
                  {saving ? "Wird gespeichert..." : "Änderungen speichern"}
                </Button>
              </div>
            </div>

            {/* Sidebar */}
            <div className="space-y-6">
              {/* NEU: Warum ein Gesicht zählt */}
              <div className="bg-white rounded-[1.5rem] p-7 border border-slate-100 shadow-[0_4px_20px_rgb(0,0,0,0.03)]">
                <h3 className="font-heading font-extrabold text-slate-800 text-lg mb-5">Warum ein Gesicht zählt</h3>
                <div className="space-y-5">
                  <div className="flex gap-3">
                    <div className="w-8 h-8 rounded-full bg-amber-50 flex items-center justify-center flex-shrink-0">
                      <HandMetal className="w-4 h-4 text-amber-500" strokeWidth={1.5} />
                    </div>
                    <div>
                      <p className="text-[14px] font-bold text-slate-700">Echt & Freundlich</p>
                      <p className="text-[13px] text-slate-500 mt-0.5 leading-relaxed">
                        Ein freundliches Gesicht weckt sofort Vertrauen bei den Eltern.
                      </p>
                    </div>
                  </div>
                  <div className="flex gap-3">
                    <div className="w-8 h-8 rounded-full bg-sky-50 flex items-center justify-center flex-shrink-0">
                      <Lightbulb className="w-4 h-4 text-sky-500" strokeWidth={1.5} />
                    </div>
                    <div>
                      <p className="text-[14px] font-bold text-slate-700">Gute Beleuchtung</p>
                      <p className="text-[13px] text-slate-500 mt-0.5 leading-relaxed">
                        Gute Beleuchtung wirkt einladend und professionell.
                      </p>
                    </div>
                  </div>
                  <div className="flex gap-3">
                    <div className="w-8 h-8 rounded-full bg-rose-50 flex items-center justify-center flex-shrink-0">
                      <UserIcon className="w-4 h-4 text-rose-500" strokeWidth={1.5} />
                    </div>
                    <div>
                      <p className="text-[14px] font-bold text-slate-700">Alleine im Bild</p>
                      <p className="text-[13px] text-slate-500 mt-0.5 leading-relaxed">
                        Bitte nutze ein Foto, auf dem nur du zu sehen bist.
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Trust Score Card (mit Ziel-ID für Smooth Scroll) */}
              <div
                id="trust-score-info"
                className="bg-white rounded-[1.5rem] p-7 border border-slate-100 shadow-[0_4px_20px_rgb(0,0,0,0.03)] text-center scroll-mt-24 transition-all duration-700 target:border-rose-300 target:shadow-rose-100/50 target:shadow-lg"
              >
                <h3 className="font-heading font-extrabold text-slate-800 text-lg mb-4">Dein Trust-Score</h3>
                <TrustScore score={calcTrustScore()} size="lg" />
                <div className="mt-6 space-y-3 text-left">
                  <div className="flex items-center gap-3 text-sm font-medium text-slate-600 bg-slate-50 px-3 py-2 rounded-xl">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500" /> Profil ausgefüllt (+10)
                  </div>
                  <div className="flex items-center gap-3 text-sm font-medium text-slate-600 bg-slate-50 px-3 py-2 rounded-xl">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500" /> Bio hinzugefügt (+10)
                  </div>
                  <div className="flex items-center gap-3 text-sm font-medium text-slate-600 bg-slate-50 px-3 py-2 rounded-xl">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500" /> Dokument validiert (+30)
                  </div>
                </div>
              </div>

              {/* Premium Features */}
              <div className="bg-white rounded-[1.5rem] p-7 border border-slate-100 shadow-[0_4px_20px_rgb(0,0,0,0.03)]">
                <h3 className="font-heading font-extrabold text-slate-800 text-lg mb-4 flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-amber-500" strokeWidth={1.5} />
                  Premium-Features
                </h3>
                <div className="space-y-4">
                  <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100">
                    <div className="flex items-center gap-2 mb-2">
                      <Star className="w-4 h-4 text-amber-500" fill="currentColor" />
                      <span className="text-[15px] font-bold text-slate-700">Top-Sitter Highlight</span>
                    </div>
                    <p className="text-[13px] text-slate-500 mb-3 leading-relaxed">
                      Werde 30 Tage lang ganz oben in den Suchergebnissen angezeigt.
                    </p>
                    {sitterProfile?.is_highlighted ? (
                      <span className="inline-block px-3 py-1 bg-emerald-100 text-emerald-700 text-xs font-bold rounded-full">
                        Aktiv ✓
                      </span>
                    ) : (
                      <Button
                        size="sm"
                        variant="outline"
                        className="w-full text-xs rounded-xl bg-white border-slate-200 text-slate-400"
                        disabled
                      >
                        Bald verfügbar
                      </Button>
                    )}
                  </div>
                  <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100">
                    <div className="flex items-center gap-2 mb-2">
                      <Shield className="w-4 h-4 text-rose-500" />
                      <span className="text-[15px] font-bold text-slate-700">Validierungs-Service</span>
                    </div>
                    <p className="text-[13px] text-slate-500 mb-3 leading-relaxed">
                      Ein Admin prüft deine Urkunden manuell.
                    </p>
                    {documents.some((d) => d.validation_status === "validated") ? (
                      <span className="inline-block px-3 py-1 bg-emerald-100 text-emerald-700 text-xs font-bold rounded-full">
                        Geprüft ✓
                      </span>
                    ) : documents.length > 0 ? (
                      <span className="inline-block px-3 py-1 bg-amber-100 text-amber-700 text-xs font-bold rounded-full">
                        In Prüfung...
                      </span>
                    ) : (
                      <Button
                        size="sm"
                        variant="outline"
                        className="w-full text-xs rounded-xl bg-white border-slate-200 text-slate-500"
                      >
                        Zuerst Dokument hochladen
                      </Button>
                    )}
                  </div>
                </div>
              </div>

              {/* Disclaimer */}
              <div className="p-5 bg-amber-50/80 rounded-[1.5rem] border border-amber-100/50">
                <div className="flex items-start gap-3">
                  <div className="w-8 h-8 rounded-full bg-amber-100 flex items-center justify-center flex-shrink-0 mt-0.5">
                    <AlertTriangle className="w-4 h-4 text-amber-600" strokeWidth={2} />
                  </div>
                  <p className="text-[13px] text-amber-800/80 leading-relaxed font-medium">
                    <span className="font-bold text-amber-800">inkludly</span> ist eine Vermittlungsplattform. Die
                    Richtigkeit deiner Angaben liegt in deiner eigenen Verantwortung.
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
