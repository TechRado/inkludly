import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import Navbar from "@/components/Navbar";
import { MapPin, Languages, PawPrint, CigaretteOff, ShieldCheck, Clock, Calendar, Star, Briefcase, MessageCircle, ArrowLeft, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import TrustScore from "@/components/TrustScore";
import { toast } from "sonner";

const DAY_LABELS = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"];

const SitterDetail = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [sitter, setSitter] = useState<any>(null);
  const [reviews, setReviews] = useState<any[]>([]);
  const [availability, setAvailability] = useState<any[]>([]);
  const [specializations, setSpecializations] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [contactLoading, setContactLoading] = useState(false);

  useEffect(() => {
    if (id) fetchAll();
  }, [id]);

  const fetchAll = async () => {
    setLoading(true);
    setError(null);
    try {
      // Sitter profile + joined profile
      const { data: sitterData, error: sitterErr } = await supabase
        .from("sitter_profiles")
        .select(`*, profiles:profile_id (full_name, avatar_url, city, bio, postal_code, user_id)`)
        .eq("id", id!)
        .single();

      if (sitterErr) throw sitterErr;
      setSitter(sitterData);

      // Reviews, availability, specializations in parallel
      const [revRes, availRes, specRes] = await Promise.all([
        supabase.from("reviews").select("rating, comment, created_at").eq("sitter_profile_id", id!),
        supabase.from("availability_slots").select("day_of_week, start_time, end_time").eq("sitter_profile_id", id!),
        supabase.from("sitter_profile_specializations").select("specialization").eq("sitter_profile_id", id!),
      ]);

      setReviews(revRes.data || []);
      setAvailability(availRes.data || []);
      setSpecializations(specRes.data || []);
    } catch (e: any) {
      console.error(e);
      setError("Profil konnte nicht geladen werden.");
    } finally {
      setLoading(false);
    }
  };

  const handleContact = async () => {
    if (!user) {
      toast.error("Bitte melde dich an, um eine Nachricht zu senden.");
      navigate("/auth");
      return;
    }
    if (!sitter?.profiles?.user_id) return;

    setContactLoading(true);
    try {
      // Check if conversation already exists
      const { data: existing } = await supabase
        .from("conversations")
        .select("id")
        .eq("parent_id", user.id)
        .eq("sitter_user_id", sitter.profiles.user_id)
        .maybeSingle();

      if (existing) {
        navigate("/nachrichten");
        return;
      }

      // Create new conversation
      const { error: convErr } = await supabase.from("conversations").insert({
        parent_id: user.id,
        sitter_user_id: sitter.profiles.user_id,
      });

      if (convErr) throw convErr;
      navigate("/nachrichten");
    } catch (e: any) {
      console.error(e);
      toast.error("Konversation konnte nicht erstellt werden.");
    } finally {
      setContactLoading(false);
    }
  };

  const avgRating = reviews.length > 0
    ? (reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length).toFixed(1)
    : null;

  const trustScore = sitter
    ? Math.min(100, 50 + (sitter.is_verified ? 25 : 0) + (reviews.length > 0 ? 15 : 0) + (sitter.experience_years || 0) * 2)
    : 0;

  if (loading) {
    return (
      <div className="min-h-screen bg-white">
        <Navbar />
        <div className="flex items-center justify-center pt-40">
          <Loader2 className="w-10 h-10 animate-spin text-slate-300" />
        </div>
      </div>
    );
  }

  if (error || !sitter) {
    return (
      <div className="min-h-screen bg-white">
        <Navbar />
        <div className="text-center pt-40 space-y-4">
          <p className="text-slate-500 text-lg">{error || "Profil nicht gefunden."}</p>
          <Button variant="link" onClick={() => navigate("/suche")} className="text-rose-500 font-bold">
            <ArrowLeft className="w-4 h-4 mr-2" /> Zurück zur Suche
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white">
      <Navbar />

      {/* Header */}
      <div className="h-64 bg-slate-100 relative mt-16">
        <div className="absolute -bottom-16 left-1/2 -translate-x-1/2 md:left-24 md:translate-x-0">
          <div className="w-32 h-32 rounded-[2.5rem] overflow-hidden border-4 border-white shadow-xl ring-1 ring-slate-100">
            <img
              src={sitter.profiles?.avatar_url || "/placeholder.svg"}
              alt={sitter.profiles?.full_name}
              className="w-full h-full object-cover"
            />
          </div>
        </div>
      </div>

      <div className="container mx-auto px-4 pt-20 pb-20 max-w-6xl">
        {/* Back button */}
        <Button variant="ghost" onClick={() => navigate("/suche")} className="mb-6 text-slate-400 hover:text-slate-700 -ml-2">
          <ArrowLeft className="w-4 h-4 mr-1" /> Zurück
        </Button>

        <div className="grid md:grid-cols-3 gap-12">
          {/* Left: Content */}
          <div className="md:col-span-2 space-y-10">
            <div>
              <div className="flex items-center gap-3 mb-2">
                <h1 className="text-4xl font-black text-slate-800 tracking-tight">{sitter.profiles?.full_name}</h1>
                {sitter.is_verified && <ShieldCheck className="w-8 h-8 text-sky-500" />}
              </div>
              <p className="text-slate-400 font-bold flex items-center gap-2">
                <MapPin className="w-4 h-4 text-rose-400" /> {sitter.profiles?.city || "Ort unbekannt"}
                {sitter.experience_years ? ` • ${sitter.experience_years} Jahre Erfahrung` : ""}
              </p>
            </div>

            {/* Bio */}
            {sitter.profiles?.bio && (
              <div className="space-y-4">
                <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2">
                  <Clock className="w-5 h-5 text-sky-500" /> Über mich
                </h2>
                <p className="text-slate-600 leading-relaxed text-lg italic">"{sitter.profiles.bio}"</p>
              </div>
            )}

            {/* Qualifikationen */}
            {sitter.qualifications && (
              <div className="space-y-3">
                <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2">
                  <Briefcase className="w-5 h-5 text-emerald-500" /> Qualifikationen
                </h2>
                <p className="text-slate-600 leading-relaxed">{sitter.qualifications}</p>
              </div>
            )}

            {/* Sprachen & Facts */}
            <div className="grid sm:grid-cols-2 gap-6 p-8 bg-slate-50 rounded-[2rem] border border-slate-100">
              <div className="space-y-3">
                <p className="text-xs font-black text-slate-400 uppercase tracking-widest">Sprachen</p>
                <div className="flex flex-wrap gap-2">
                  {(sitter.languages || []).map((lang: string) => (
                    <Badge key={lang} className="bg-white text-slate-700 shadow-sm border-none rounded-lg">
                      <Languages className="w-3 h-3 mr-1" /> {lang}
                    </Badge>
                  ))}
                  {(!sitter.languages || sitter.languages.length === 0) && (
                    <span className="text-sm text-slate-400">Keine Angabe</span>
                  )}
                </div>
              </div>
              <div className="space-y-3">
                <p className="text-xs font-black text-slate-400 uppercase tracking-widest">Besonderes</p>
                <div className="flex flex-wrap gap-2">
                  {sitter.has_pets && (
                    <Badge className="bg-emerald-100 text-emerald-700 border-none rounded-lg">
                      <PawPrint className="w-3 h-3 mr-1" /> Tierlieb
                    </Badge>
                  )}
                  {!sitter.is_smoker && (
                    <Badge className="bg-orange-100 text-orange-700 border-none rounded-lg">
                      <CigaretteOff className="w-3 h-3 mr-1" /> Nichtraucher
                    </Badge>
                  )}
                  {specializations.map((s) => (
                    <Badge key={s.specialization} className="bg-sky-100 text-sky-700 border-none rounded-lg text-xs">
                      {s.specialization.replace(/_/g, " ")}
                    </Badge>
                  ))}
                </div>
              </div>
            </div>

            {/* Verfügbarkeit */}
            <div className="space-y-4">
              <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2">
                <Calendar className="w-5 h-5 text-emerald-500" /> Verfügbarkeit
              </h2>
              {availability.length > 0 ? (
                <div className="grid grid-cols-7 gap-2">
                  {DAY_LABELS.map((day, i) => {
                    const slots = availability.filter((s) => s.day_of_week === i);
                    return (
                      <div key={day} className="text-center">
                        <p className="text-xs font-bold text-slate-500 mb-2">{day}</p>
                        {slots.length > 0 ? (
                          slots.map((slot, j) => (
                            <div key={j} className="bg-emerald-50 text-emerald-700 text-[10px] font-bold rounded-lg px-1 py-1 mb-1">
                              {slot.start_time?.slice(0, 5)}–{slot.end_time?.slice(0, 5)}
                            </div>
                          ))
                        ) : (
                          <div className="text-slate-200 text-[10px]">—</div>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="p-10 border-2 border-dashed border-slate-100 rounded-[2rem] text-center">
                  <p className="text-slate-400 font-medium">Keine Verfügbarkeiten eingetragen.</p>
                </div>
              )}
            </div>

            {/* Bewertungen */}
            <div className="space-y-4">
              <h2 className="text-xl font-bold text-slate-800 flex items-center gap-2">
                <Star className="w-5 h-5 text-amber-400" /> Bewertungen
                {avgRating && <span className="text-lg font-black text-amber-500 ml-1">{avgRating} ★</span>}
                <span className="text-sm text-slate-400 font-medium">({reviews.length})</span>
              </h2>
              {reviews.length > 0 ? (
                <div className="space-y-3">
                  {reviews.slice(0, 5).map((rev, i) => (
                    <div key={i} className="p-4 bg-slate-50 rounded-2xl border border-slate-100">
                      <div className="flex items-center gap-2 mb-1">
                        {Array.from({ length: 5 }).map((_, s) => (
                          <Star key={s} className={`w-3.5 h-3.5 ${s < rev.rating ? "text-amber-400 fill-amber-400" : "text-slate-200"}`} />
                        ))}
                        <span className="text-xs text-slate-400 ml-auto">
                          {new Date(rev.created_at).toLocaleDateString("de-DE")}
                        </span>
                      </div>
                      {rev.comment && <p className="text-sm text-slate-600 italic">"{rev.comment}"</p>}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-slate-400 text-sm">Noch keine Bewertungen vorhanden.</p>
              )}
            </div>
          </div>

          {/* Right: Sticky Booking Box */}
          <div className="relative">
            <div className="sticky top-24 bg-white rounded-[2.5rem] p-8 border border-slate-100 shadow-[0_20px_50px_rgb(0,0,0,0.05)] space-y-6">
              <div className="flex items-center justify-between border-b border-slate-50 pb-6">
                <div>
                  <p className="text-3xl font-black text-slate-800">{sitter.hourly_rate || "–"}€</p>
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">pro Stunde</p>
                </div>
                <TrustScore score={trustScore} size="md" />
              </div>

              {avgRating && (
                <div className="flex items-center gap-2 text-sm text-slate-600">
                  <Star className="w-4 h-4 text-amber-400 fill-amber-400" />
                  <span className="font-bold">{avgRating}</span>
                  <span className="text-slate-400">({reviews.length} Bewertungen)</span>
                </div>
              )}

              <div className="space-y-4">
                <Button
                  onClick={handleContact}
                  disabled={contactLoading}
                  className="w-full py-8 text-lg rounded-2xl bg-slate-900 hover:bg-rose-500 text-white font-bold shadow-lg shadow-slate-200 transition-all"
                >
                  {contactLoading ? (
                    <Loader2 className="w-5 h-5 animate-spin mr-2" />
                  ) : (
                    <MessageCircle className="w-5 h-5 mr-2" />
                  )}
                  Jetzt anfragen
                </Button>
                <p className="text-[11px] text-slate-400 text-center font-medium">
                  Anfrage ist für dich kostenlos & unverbindlich.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SitterDetail;
