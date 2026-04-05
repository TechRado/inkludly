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

// Definition der exakten Typen, die die Datenbank erwartet
type TimeSlotValue = "vormittags" | "nachmittags" | "abends";

const DAYS = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"];
const HOURS: { label: string; value: TimeSlotValue }[] = [
  { label: "Vormittags", value: "vormittags" },
  { label: "Nachmittags", value: "nachmittags" },
  { label: "Abends", value: "abends" },
];

const SitterProfile = () => {
  const { user, profile, roles, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();

  const [sitterProfile, setSitterProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);

  // Zeit-Slots State mit den korrekten Typen
  const [timeSlots, setTimeSlots] = useState<{ day: number; slot: TimeSlotValue }[]>([]);

  // Form State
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
      if (slots) {
        // Sicherstellen, dass die geladenen Daten als TimeSlotValue behandelt werden
        setTimeSlots(
          slots.map((s) => ({
            day: s.day_of_week,
            slot: s.time_slot as TimeSlotValue,
          })),
        );
      }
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
      // 1. Profil-Update
      await supabase
        .from("profiles")
        .update({ full_name: fullName, bio, city, postal_code: postalCode })
        .eq("id", user.id);

      // 2. Sitter-Profil Update
      await supabase
        .from("sitter_profiles")
        .update({
          experience_years: experienceYears,
          hourly_rate: hourlyRate ? parseFloat(hourlyRate) : null,
        })
        .eq("id", sitterProfile.id);

      // 3. Zeit-Slots speichern
      await supabase.from("sitter_time_slots").delete().eq("sitter_profile_id", sitterProfile.id);

      if (timeSlots.length > 0) {
        const slotsToInsert = timeSlots.map((s) => ({
          sitter_profile_id: sitterProfile.id as string,
          day_of_week: s.day,
          time_slot: s.slot as "vormittags" | "nachmittags" | "abends",
        }));

        const { error: insertError } = await supabase.from("sitter_time_slots").insert(slotsToInsert);
        if (insertError) throw insertError;
      }

      toast({ title: "Profil & Kalender gespeichert! ✨" });
    } catch (error: any) {
      toast({ title: "Fehler beim Speichern", description: error.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const trustScoreValue =
    (fullName ? 10 : 0) + (avatarUrl ? 10 : 0) + (bio.length > 20 ? 20 : 0) + Math.min(experienceYears * 4, 20);

  if (loading)
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <Loader2 className="w-10 h-10 animate-spin text-rose-400" />
      </div>
    );

  return (
    <div className="min-h-screen bg-slate-50/30 scroll-smooth">
      <Navbar />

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
              <h2 className="text-3xl font-black text-slate-800 mt-6">{fullName || "Dein Name"}</h2>
            </div>

            {/* SMART KALENDER */}
            <div className="bg-white rounded-[2rem] border border-slate-100 shadow-sm overflow-hidden">
              <div className="p-6 bg-slate-50/50 flex items-center gap-3 border-b border-slate-100">
                <div className="w-10 h-10 rounded-xl bg-emerald-500 text-white flex items-center justify-center shadow-sm">
                  <CalendarDays className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="font-bold text-slate-800 text-lg">Meine Verfügbarkeit</h2>
                  <p className="text-[11px] text-slate-400 font-bold uppercase tracking-widest text-left">
                    Wann hast du generell Zeit?
                  </p>
                </div>
              </div>

              <div className="p-6 overflow-x-auto">
                <div className="min-w-[500px]">
                  <div className="grid grid-cols-8 mb-2">
                    <div className="h-8"></div>
                    {DAYS.map((d) => (
                      <div
                        key={d}
                        className="text-center text-[10px] font-black text-slate-400 uppercase tracking-tighter"
                      >
                        {d}
                      </div>
                    ))}
                  </div>

                  {HOURS.map((hour) => (
                    <div key={hour.value} className="grid grid-cols-8 h-14 border-t border-slate-50 first:border-0">
                      <div className="text-[10px] font-bold text-slate-300 flex items-center pr-2">{hour.label}</div>
                      {[0, 1, 2, 3, 4, 5, 6].map((dayIndex) => {
                        const active = timeSlots.some((s) => s.day === dayIndex && s.slot === hour.value);
                        return (
                          <div
                            key={`${dayIndex}-${hour.value}`}
                            onClick={() => toggleSlot(dayIndex, hour.value)}
                            className={`border-l border-slate-50 relative cursor-pointer transition-all hover:bg-slate-50/80 ${active ? "bg-emerald-50/50" : ""}`}
                          >
                            {active && (
                              <div className="absolute inset-1.5 rounded-lg bg-emerald-500 shadow-sm flex items-center justify-center text-white">
                                <Check className="w-3.5 h-3.5" strokeWidth={4} />
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  ))}
                </div>
              </div>
              <div className="p-4 bg-slate-50/50 text-[11px] text-slate-400 text-center font-medium italic border-t border-slate-100">
                Klicke auf die Felder, um deine Einsatzzeiten zu planen.
              </div>
            </div>

            {/* PERSÖNLICHE DATEN */}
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
                  placeholder="Erzähl was über dich. Was sollen die Familien erfahren? Was macht dich aus? Wieso ist dir Inklusion wichtig?"
                  className="rounded-xl bg-slate-50/50 resize-none mt-2"
                />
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
              <TrustScore score={trustScoreValue} size="lg" />
              <p className="text-xs text-slate-400 font-medium mt-4">Ein gepflegtes Profil führt zu mehr Buchungen.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SitterProfile;
