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
  Shield, Upload, CheckCircle2, FileText, Sparkles, Star, AlertTriangle, Loader2, CalendarDays, Trash2, Clock, ChevronDown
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

  const [sitterProfile, setSitterProfile] = useState<Database["public"]["Tables"]["sitter_profiles"]["Row"] | null>(null);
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
    if (!user) { navigate("/auth"); return; }
    if (!roles.includes("fachkraft")) { navigate("/"); return; }
    fetchData();
  }, [user, roles, authLoading]);

  const fetchData = async () => {
    if (!user || !profile) return;
    setLoading(true);

    // Get sitter profile
    const { data: sp } = await supabase
      .from("sitter_profiles")
      .select("*")
      .eq("profile_id", profile.id)
      .single();

    if (sp) {
      setSitterProfile(sp);
      setExperienceYears(sp.experience_years ?? 0);
      setHourlyRate(sp.hourly_rate?.toString() ?? "");
      setQualifications(sp.qualifications ?? "");
      setMaxRadiusKm(sp.max_radius_km ?? 10);

      // Get documents
      const { data: docs } = await supabase
        .from("sitter_documents")
        .select("*")
        .eq("sitter_profile_id", sp.id);
      if (docs) setDocuments(docs);

      // Get specializations
      const { data: specs } = await supabase
        .from("sitter_profile_specializations")
        .select("specialization")
        .eq("sitter_profile_id", sp.id);
      if (specs) setSpecializations(specs.map((s) => s.specialization));

      // Get care competencies
      const { data: comps } = await supabase
        .from("sitter_care_competencies")
        .select("care_need_type")
        .eq("sitter_profile_id", sp.id);
      if (comps) setCareCompetencies(comps.map((c) => c.care_need_type as CareNeedType));

      // Get time slots
      const { data: slots } = await supabase
        .from("sitter_time_slots")
        .select("day_of_week, time_slot")
        .eq("sitter_profile_id", sp.id);
      if (slots) setTimeSlots(slots.map((s) => ({ day_of_week: s.day_of_week, time_slot: s.time_slot as TimeSlotEntry["time_slot"] })));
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

    // Update profile
    await supabase.from("profiles").update({
      full_name: fullName, bio, city, postal_code: postalCode,
    }).eq("id", profile.id);

    // Update sitter profile
    await supabase.from("sitter_profiles").update({
      experience_years: experienceYears,
      hourly_rate: hourlyRate ? parseFloat(hourlyRate) : null,
      qualifications,
      max_radius_km: maxRadiusKm,
    }).eq("id", sitterProfile.id);

    // Update specializations
    await supabase.from("sitter_profile_specializations")
      .delete()
      .eq("sitter_profile_id", sitterProfile.id);

    if (specializations.length > 0) {
      await supabase.from("sitter_profile_specializations").insert(
        specializations.map((s) => ({ sitter_profile_id: sitterProfile.id, specialization: s }))
      );
    }

    // Update care competencies
    await supabase.from("sitter_care_competencies")
      .delete()
      .eq("sitter_profile_id", sitterProfile.id);

    if (careCompetencies.length > 0) {
      await supabase.from("sitter_care_competencies").insert(
        careCompetencies.map((c) => ({ sitter_profile_id: sitterProfile.id, care_need_type: c }))
      );
    }

    // Update time slots
    await supabase.from("sitter_time_slots")
      .delete()
      .eq("sitter_profile_id", sitterProfile.id);

    if (timeSlots.length > 0) {
      await supabase.from("sitter_time_slots").insert(
        timeSlots.map((s) => ({ sitter_profile_id: sitterProfile.id, day_of_week: s.day_of_week, time_slot: s.time_slot }))
      );
    }

    toast({ title: "Profil gespeichert!" });
    setSaving(false);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files?.[0] || !user || !sitterProfile) return;
    const file = e.target.files[0];
    setUploading(true);

    const filePath = `${user.id}/${Date.now()}_${file.name}`;
    const { error: uploadError } = await supabase.storage
      .from("sitter-documents")
      .upload(filePath, file);

    if (uploadError) {
      toast({ title: "Upload fehlgeschlagen", description: uploadError.message, variant: "destructive" });
      setUploading(false);
      return;
    }

    const { error: dbError } = await supabase.from("sitter_documents").insert({
      sitter_profile_id: sitterProfile.id,
      file_path: filePath,
      document_type: "qualification",
    });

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

    // Remove old avatar if exists
    await supabase.storage.from("avatars").remove([filePath]);

    const { error: uploadError } = await supabase.storage
      .from("avatars")
      .upload(filePath, file, { upsert: true });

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

    // List and remove files in user's avatar folder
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
    setSpecializations((prev) =>
      prev.includes(spec) ? prev.filter((s) => s !== spec) : [...prev, spec]
    );
  };

  // Calculate trust score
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
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <div className="pt-24 pb-16">
        <div className="container mx-auto px-4 max-w-4xl">
          <div className="flex items-center justify-between mb-8">
            <div>
              <h1 className="font-heading text-3xl font-bold text-foreground">Mein Fachkraft-Profil</h1>
              <p className="text-muted-foreground mt-1">Bearbeite dein Profil und lade Dokumente hoch.</p>
            </div>
            <TrustScore score={calcTrustScore()} size="sm" />
          </div>

          <div className="grid md:grid-cols-3 gap-6">
            {/* Main Form */}
            <div className="md:col-span-2 space-y-6">
              {/* Booking Manager - top priority */}
              {sitterProfile && (
                <BookingManager sitterProfileId={sitterProfile.id} />
              )}

              {/* Completed Bookings */}
              {sitterProfile && (
                <CompletedBookingsList role="sitter" id={sitterProfile.id} />
              )}

              {/* Avatar Upload */}
              <Collapsible defaultOpen className="bg-card rounded-xl border border-border">
                <CollapsibleTrigger className="flex items-center justify-between w-full p-6 pb-4 cursor-pointer group">
                  <h2 className="font-heading font-semibold text-foreground">Profilbild</h2>
                  <ChevronDown className="w-5 h-5 text-muted-foreground transition-transform duration-200 group-data-[state=open]:rotate-180" />
                </CollapsibleTrigger>
                <CollapsibleContent className="px-6 pb-6">
                <div className="flex items-center gap-6">
                  <div className="relative group">
                    <div className="w-24 h-24 rounded-full overflow-hidden bg-primary/10 flex items-center justify-center flex-shrink-0">
                      {avatarUrl ? (
                        <img src={avatarUrl} alt="Profilbild" className="w-full h-full object-cover" />
                      ) : (
                        <Upload className="w-8 h-8 text-primary/60" />
                      )}
                    </div>
                    <label className="absolute inset-0 rounded-full cursor-pointer flex items-center justify-center bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity">
                      {uploadingAvatar ? (
                        <Loader2 className="w-6 h-6 animate-spin text-white" />
                      ) : (
                        <Upload className="w-6 h-6 text-white" />
                      )}
                      <input type="file" className="hidden" accept="image/*" onChange={handleAvatarUpload} disabled={uploadingAvatar} />
                    </label>
                  </div>
                  <div>
                    <p className="text-sm text-foreground font-medium">Lade ein Foto von dir hoch</p>
                    <p className="text-xs text-muted-foreground mt-1">Ein echtes Foto schafft Vertrauen bei Familien. JPG oder PNG, max. 5 MB.</p>
                    {avatarUrl && (
                      <button
                        onClick={handleAvatarDelete}
                        disabled={uploadingAvatar}
                        className="flex items-center gap-1 text-xs text-destructive hover:text-destructive/80 mt-2 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Profilbild entfernen
                      </button>
                    )}
                  </div>
                </div>
                </CollapsibleContent>
              </Collapsible>

              {/* Personal Info */}
              <Collapsible defaultOpen className="bg-card rounded-xl border border-border">
                <CollapsibleTrigger className="flex items-center justify-between w-full p-6 pb-4 cursor-pointer group">
                  <h2 className="font-heading font-semibold text-foreground">Persönliche Daten</h2>
                  <ChevronDown className="w-5 h-5 text-muted-foreground transition-transform duration-200 group-data-[state=open]:rotate-180" />
                </CollapsibleTrigger>
                <CollapsibleContent className="px-6 pb-6">
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="fullName">Vollständiger Name</Label>
                    <Input id="fullName" value={fullName} onChange={(e) => setFullName(e.target.value)} />
                  </div>
                  <div>
                    <Label htmlFor="city">Stadt</Label>
                    <Input id="city" value={city} onChange={(e) => setCity(e.target.value)} />
                  </div>
                  <div>
                    <Label htmlFor="postalCode">PLZ</Label>
                    <Input id="postalCode" value={postalCode} onChange={(e) => setPostalCode(e.target.value)} />
                  </div>
                  <div>
                    <Label htmlFor="maxRadius">Einsatzradius</Label>
                    <Select value={maxRadiusKm.toString()} onValueChange={(v) => setMaxRadiusKm(parseInt(v))}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="5">5 km</SelectItem>
                        <SelectItem value="10">10 km</SelectItem>
                        <SelectItem value="25">25 km</SelectItem>
                        <SelectItem value="50">50 km</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="experienceYears">Erfahrung (Jahre)</Label>
                    <Input id="experienceYears" type="number" min={0} value={experienceYears} onChange={(e) => setExperienceYears(parseInt(e.target.value) || 0)} />
                  </div>
                  <div>
                    <Label htmlFor="hourlyRate">Stundensatz (€)</Label>
                    <Input id="hourlyRate" type="number" step="0.50" value={hourlyRate} onChange={(e) => setHourlyRate(e.target.value)} placeholder="z.B. 25.00" />
                  </div>
                </div>
                <div className="mt-4">
                  <Label htmlFor="bio">Über mich</Label>
                  <Textarea id="bio" value={bio} onChange={(e) => setBio(e.target.value)} rows={4} placeholder="Erzähle Familien etwas über dich und deine Erfahrung..." />
                </div>
                <div className="mt-4">
                  <Label htmlFor="qualifications">Qualifikationen</Label>
                  <Textarea id="qualifications" value={qualifications} onChange={(e) => setQualifications(e.target.value)} rows={3} placeholder="z.B. HEP-Abschluss, Sonderpädagogik-Studium..." />
                </div>
                </CollapsibleContent>
              </Collapsible>

              {/* Specializations */}
              <Collapsible defaultOpen className="bg-card rounded-xl border border-border">
                <CollapsibleTrigger className="flex items-center justify-between w-full p-6 pb-4 cursor-pointer group">
                  <h2 className="font-heading font-semibold text-foreground">Spezialisierungen</h2>
                  <ChevronDown className="w-5 h-5 text-muted-foreground transition-transform duration-200 group-data-[state=open]:rotate-180" />
                </CollapsibleTrigger>
                <CollapsibleContent className="px-6 pb-6">
                <div className="grid grid-cols-2 gap-3">
                  {SPECIALIZATIONS.map((spec) => (
                    <label
                      key={spec.value}
                      className={`flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                        specializations.includes(spec.value)
                          ? "border-primary bg-primary/5"
                          : "border-border hover:border-primary/30"
                      }`}
                    >
                      <Checkbox
                        checked={specializations.includes(spec.value)}
                        onCheckedChange={() => toggleSpecialization(spec.value)}
                      />
                      <span className="text-sm font-medium text-foreground">{spec.label}</span>
                    </label>
                  ))}
                </div>
                <p className="text-xs text-muted-foreground mt-3 flex items-center gap-1.5">
                  <span className="text-amber-500">🏆</span>
                  Auszeichnungen wie „Zuverlässig" oder „Erfahren" werden automatisch vergeben, sobald du genügend Einsätze erfolgreich abgeschlossen hast.
                </p>
                </CollapsibleContent>
              </Collapsible>

              {/* Care Competencies */}
              <Collapsible className="bg-card rounded-xl border border-border">
                <CollapsibleTrigger className="flex items-center justify-between w-full p-6 pb-4 cursor-pointer group">
                  <h2 className="font-heading font-semibold text-foreground">Meine Fachgebiete & Erfahrungen</h2>
                  <ChevronDown className="w-5 h-5 text-muted-foreground transition-transform duration-200 group-data-[state=open]:rotate-180" />
                </CollapsibleTrigger>
                <CollapsibleContent className="px-6 pb-6">
                <p className="text-sm text-muted-foreground mb-4">
                  Wähle die Bereiche aus, in denen du Erfahrung und Kompetenz mitbringst.
                </p>
                <CareNeedsSelector
                  selected={careCompetencies}
                  onChange={setCareCompetencies}
                />
                </CollapsibleContent>
              </Collapsible>

              {/* Time Slots */}
              <Collapsible className="bg-card rounded-xl border border-border">
                <CollapsibleTrigger className="flex items-center justify-between w-full p-6 pb-4 cursor-pointer group">
                  <h2 className="font-heading font-semibold text-foreground flex items-center gap-2">
                    <Clock className="w-4 h-4 text-primary" />
                    Einsatzzeiten
                  </h2>
                  <ChevronDown className="w-5 h-5 text-muted-foreground transition-transform duration-200 group-data-[state=open]:rotate-180" />
                </CollapsibleTrigger>
                <CollapsibleContent className="px-6 pb-6">
                <p className="text-sm text-muted-foreground mb-4">
                  Markiere, wann du generell für Einsätze verfügbar bist.
                </p>
                <TimeSlotGrid
                  selected={timeSlots}
                  onChange={setTimeSlots}
                />
                </CollapsibleContent>
              </Collapsible>

              {/* Availability Calendar */}
              {sitterProfile && (
                <Collapsible className="bg-card rounded-xl border border-border">
                  <CollapsibleTrigger className="flex items-center justify-between w-full p-6 pb-4 cursor-pointer group">
                    <h2 className="font-heading font-semibold text-foreground flex items-center gap-2">
                      <CalendarDays className="w-4 h-4 text-primary" />
                      Verfügbarkeit
                    </h2>
                    <ChevronDown className="w-5 h-5 text-muted-foreground transition-transform duration-200 group-data-[state=open]:rotate-180" />
                  </CollapsibleTrigger>
                  <CollapsibleContent className="px-6 pb-6">
                  <p className="text-sm text-muted-foreground mb-4">
                    Trage deine wöchentlichen Verfügbarkeiten ein, damit Familien sehen können, wann du Zeit hast.
                  </p>
                  <AvailabilityCalendar sitterProfileId={sitterProfile.id} editable />
                  </CollapsibleContent>
                </Collapsible>
              )}

              {/* Documents */}
              <Collapsible className="bg-card rounded-xl border border-border">
                <CollapsibleTrigger className="flex items-center justify-between w-full p-6 pb-4 cursor-pointer group">
                  <h2 className="font-heading font-semibold text-foreground">Dokumente</h2>
                  <ChevronDown className="w-5 h-5 text-muted-foreground transition-transform duration-200 group-data-[state=open]:rotate-180" />
                </CollapsibleTrigger>
                <CollapsibleContent className="px-6 pb-6">
                <p className="text-sm text-muted-foreground mb-4">
                  Lade Qualifikationsnachweise hoch (HEP-Urkunde, Zeugnisse etc.). Der Admin prüft sie und du erhältst ein „Geprüft"-Siegel.
                </p>

                {documents.length > 0 && (
                  <div className="space-y-2 mb-4">
                    {documents.map((doc) => (
                      <div key={doc.id} className="flex items-center justify-between p-3 bg-background rounded-lg border border-border">
                        <div className="flex items-center gap-3">
                          <FileText className="w-4 h-4 text-muted-foreground" />
                          <span className="text-sm text-foreground">{doc.file_path.split("/").pop()}</span>
                        </div>
                        <span className={`text-xs font-medium px-2 py-1 rounded-full ${
                          doc.validation_status === "validated"
                            ? "bg-sage/10 text-sage-foreground"
                            : doc.validation_status === "rejected"
                            ? "bg-destructive/10 text-destructive"
                            : "bg-warm/10 text-warm-foreground"
                        }`}>
                          {doc.validation_status === "validated" ? "Geprüft ✓" : doc.validation_status === "rejected" ? "Abgelehnt" : "In Prüfung"}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                <label className="flex items-center justify-center gap-2 p-4 border-2 border-dashed border-border rounded-lg cursor-pointer hover:border-primary/50 transition-colors">
                  {uploading ? (
                    <Loader2 className="w-5 h-5 animate-spin text-primary" />
                  ) : (
                    <Upload className="w-5 h-5 text-muted-foreground" />
                  )}
                  <span className="text-sm text-muted-foreground">
                    {uploading ? "Wird hochgeladen..." : "Dokument hochladen (PDF, JPG, PNG)"}
                  </span>
                  <input type="file" className="hidden" accept=".pdf,.jpg,.jpeg,.png" onChange={handleFileUpload} disabled={uploading} />
                </label>
                </CollapsibleContent>
              </Collapsible>

              <Button onClick={handleSave} disabled={saving} className="w-full">
                {saving ? "Speichern..." : "Profil speichern"}
              </Button>
            </div>

            {/* Sidebar */}
            <div className="space-y-6">
              {/* Trust Score */}
              <div className="bg-card rounded-xl p-6 border border-border text-center">
                <h3 className="font-heading font-semibold text-foreground mb-3">Dein Trust-Score</h3>
                <TrustScore score={calcTrustScore()} size="lg" />
                <div className="mt-4 space-y-2 text-left">
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <CheckCircle2 className="w-3.5 h-3.5 text-sage" />
                    Profil ausgefüllt: +10
                  </div>
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <CheckCircle2 className="w-3.5 h-3.5 text-sage" />
                    Bio hinzugefügt: +10
                  </div>
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <CheckCircle2 className="w-3.5 h-3.5 text-sage" />
                    Validiertes Dokument: +30
                  </div>
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <CheckCircle2 className="w-3.5 h-3.5 text-sage" />
                    Erfahrung: bis +20
                  </div>
                </div>
              </div>

              {/* Premium Features */}
              <div className="bg-card rounded-xl p-6 border border-border">
                <h3 className="font-heading font-semibold text-foreground mb-3 flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-warm" />
                  Premium-Features
                </h3>

                <div className="space-y-3">
                  <div className="p-3 bg-background rounded-lg border border-border">
                    <div className="flex items-center gap-2 mb-1">
                      <Star className="w-4 h-4 text-warm" />
                      <span className="text-sm font-medium text-foreground">Top-Sitter Highlight</span>
                    </div>
                    <p className="text-xs text-muted-foreground mb-2">
                      30 Tage ganz oben in den Suchergebnissen.
                    </p>
                    {sitterProfile?.is_highlighted ? (
                      <span className="text-xs text-sage font-medium">Aktiv ✓</span>
                    ) : (
                      <Button size="sm" variant="outline" className="w-full text-xs" disabled>
                        Bald verfügbar
                      </Button>
                    )}
                  </div>

                  <div className="p-3 bg-background rounded-lg border border-border">
                    <div className="flex items-center gap-2 mb-1">
                      <Shield className="w-4 h-4 text-primary" />
                      <span className="text-sm font-medium text-foreground">Validierungs-Service</span>
                    </div>
                    <p className="text-xs text-muted-foreground mb-2">
                      Admin prüft deine Dokumente – „Geprüft"-Siegel.
                    </p>
                    {documents.some((d) => d.validation_status === "validated") ? (
                      <span className="text-xs text-sage font-medium">Geprüft ✓</span>
                    ) : documents.length > 0 ? (
                      <span className="text-xs text-warm font-medium">In Prüfung...</span>
                    ) : (
                      <Button size="sm" variant="outline" className="w-full text-xs" disabled>
                        Erst Dokument hochladen
                      </Button>
                    )}
                  </div>
                </div>
              </div>

              {/* Disclaimer */}
              <div className="p-4 bg-accent/30 rounded-lg border border-border">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-warm mt-0.5" />
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    SpezialSitter ist ein reiner Vermittler. Die Richtigkeit deiner Angaben liegt in deiner Verantwortung.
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
