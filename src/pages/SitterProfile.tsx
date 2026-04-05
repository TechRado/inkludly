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
  Shield, Upload, CheckCircle2, FileText, Sparkles, Star, AlertTriangle, Loader2, CalendarDays, Trash2, Clock, ChevronDown, User, FileBadge, Award, CalendarCheck, ClipboardList, Heart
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

      const { data: docs } = await supabase.from("sitter_documents").select("*").eq("sitter_profile_id", sp.id);
      if (docs) setDocuments(docs);

      const { data: specs } = await supabase.from("sitter_profile_specializations").select("specialization").eq("sitter_profile_id", sp.id);
      if (specs) setSpecializations(specs.map((s) => s.specialization));

      const { data: comps } = await supabase.from("sitter_care_competencies").select("care_need_type").eq("sitter_profile_id", sp.id);
      if (comps) setCareCompetencies(comps.map((c) => c.care_need_type as CareNeedType));

      const { data: slots } = await supabase.from("sitter_time_slots").select("day_of_week, time_slot").eq("sitter_profile_id", sp.id);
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

    await supabase.from("profiles").update({ full_name: fullName, bio, city, postal_code: postalCode }).eq("id", profile.id);
    await supabase.from("sitter_profiles").update({ experience_years: experienceYears, hourly_rate: hourlyRate ? parseFloat(hourlyRate) : null, qualifications, max_radius_km: maxRadiusKm }).eq("id", sitterProfile.id);
    
    await supabase.from("sitter_profile_specializations").delete().eq("sitter_profile_id", sitterProfile.id);
    if (specializations.length > 0) {
      await supabase.from("sitter_profile_specializations").insert(specializations.map((s) => ({ sitter_profile_id: sitterProfile.id, specialization: s })));
    }

    await supabase.from("sitter_care_competencies").delete().eq("sitter_profile_id", sitterProfile.id);
    if (careCompetencies.length > 0) {
      await supabase.from("sitter_care_competencies").insert(careCompetencies.map((c) => ({ sitter_profile_id: sitterProfile.id, care_need_type: c })));
    }

    await supabase.from("sitter_time_slots").delete().eq("sitter_profile_id", sitterProfile.id);
    if (timeSlots.length > 0) {
      await supabase.from("sitter_time_slots").insert(timeSlots.map((s) => ({ sitter_profile_id: sitterProfile.id, day_of_week: s.day_of_week, time_slot: s.time_slot })));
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
      setUploading(false); return;
    }

    const { error: dbError } = await supabase.from("sitter_documents").insert({ sitter_profile_id: sitterProfile.id, file_path: filePath, document_type: "qualification" });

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
    if (!file.type.startsWith("image/")) { toast({ title: "Nur Bilddateien erlaubt", variant: "destructive" }); return; }
    setUploadingAvatar(true);

    const ext = file.name.split(".").pop();
    const filePath = `${user.id}/avatar.${ext}`;

    await supabase.storage.from("avatars").remove([filePath]);
    const { error: uploadError } = await supabase.storage.from("avatars").upload(filePath, file, { upsert: true });

    if (uploadError) {
      toast({ title: "Upload fehlgeschlagen", description: uploadError.message, variant: "destructive" });
      setUploadingAvatar(false); return;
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
    setSpecializations((prev) => prev.includes(spec) ? prev.filter((s) => s !== spec) : [...prev, spec]);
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
    <div className="min-h-screen bg-slate-50/30">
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
              <h1 className="font-heading text-3xl md:text-4xl font-extrabold text-slate-800 tracking-tight">Mein Sitter-Profil</h1>
              <p className="text-slate-500 mt-2 text-lg">Bearbeite dein Profil und verwalte deine Anfragen.</p>
            </div>
            <TrustScore score={calcTrustScore()} size="lg" />
          </div>

          <div className="grid md:grid-cols-3 gap-8">
            {/* Main Form & Content */}
            <div className="md:col-span-2 space-y-6">
              
              {/* NOW COLLAPSIBLE: Booking Manager */}
              {sitterProfile && (
                <Collapsible defaultOpen className="bg-white rounded-[1.5rem] border border-slate-100 shadow-[0_4px_20px_rgb(0,0,0,0.03)] overflow-hidden">
                  <CollapsibleTrigger className="flex items-center justify-between w-full p-6 pb-5 cursor-pointer group hover:bg-slate-50/50 transition-colors">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-orange-50 flex items-center justify-center text-orange-500">
                        <CalendarCheck className="w-5 h-5" strokeWidth={1.5} />
                      </div>
                      <h2 className="font-heading font-bold text-slate-800 text-lg">Aktuelle Anfragen & Termine</h2>
                    </div>
                    <ChevronDown className="w-5 h-5 text-slate-400 transition-transform duration-200 group-data-[state=open]:rotate-180" />
                  </CollapsibleTrigger>
                  <CollapsibleContent className="px-6 pb-6 pt-2">
                    <BookingManager sitterProfileId={sitterProfile.id} />
                  </CollapsibleContent>
                </Collapsible>
              )}

              {/* NOW COLLAPSIBLE: Completed Bookings */}
              {sitterProfile && (
                <Collapsible className="bg-white rounded-[1.5rem] border border-slate-100 shadow-[0_4px_20px_rgb(0,0,0,0.03)] overflow-hidden">
                  <CollapsibleTrigger className="flex items-center justify-between w-full p-6 pb-5 cursor-pointer group hover:bg-slate-50/50 transition-colors">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-emerald-50 flex items-center justify-center text-emerald-500">
                        <ClipboardList className="w-5 h-5" strokeWidth