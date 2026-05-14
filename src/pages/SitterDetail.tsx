import { useEffect, useState, useMemo } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useFavorites } from "@/hooks/useFavorites";
import { useChildMatching } from "@/hooks/useChildMatching";
import AppShell from "@/components/AppShell";
import { MapPin, Languages, PawPrint, CigaretteOff, Clock, Calendar, Star, Briefcase, MessageCircle, Loader2, Heart, Sparkles, CheckCircle2, Navigation, ShieldCheck, Cross } from "lucide-react";
import VerifiedBadge from "@/components/VerifiedBadge";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import TimeSlotGrid, { type TimeSlotEntry, type TimeSlotType } from "@/components/TimeSlotGrid";
import SlotBookingDialog from "@/components/SlotBookingDialog";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { toast } from "sonner";
import { motion } from "framer-motion";

const CARE_NEED_LABELS: Record<string, string> = {
  autismus_spektrum: "Autismus",
  adhs_ads: "ADHS",
  trisomie_21: "Down-Syndrom",
  cerebralparese: "Cerebralparese",
  rollstuhl_nutzer: "Rollstuhl",
  epilepsie: "Epilepsie",
  geistige_behinderung: "Geist. Behinderung",
  hoerschaedigung_gehoerlosigkeit: "Hörschädigung",
  sehbehinderung_blindheit: "Sehbehinderung",
  unterstuetzte_kommunikation: "UK",
  diabetes_typ1: "Diabetes Typ 1",
  chronische_erkrankungen: "Chronisch",
  schwere_allergien: "Allergien",
  muskelerkrankungen: "Muskelerkrankung",
  sozial_emotionale_stoerungen: "Sozial-emotional",
  globale_entwicklungsverzoegerung: "Entwicklungsverzögerung",
  spina_bifida: "Spina bifida",
  fehlbildungen_dysmelien: "Dysmelien",
  lernbehinderungen: "Lernbehinderung",
};

const SitterDetail = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { isFavorite, toggleFavorite } = useFavorites();

  const { children, selectedChildId, matchedSitters, isParentWithChildren } = useChildMatching();

  const currentMatch = useMemo(() => {
    if (!id || !isParentWithChildren) return null;
    return matchedSitters.find((m) => m.sitter.id === id) || null;
  }, [id, matchedSitters, isParentWithChildren]);

  const selectedChild = children.find((c) => c.id === selectedChildId);

  const [sitter, setSitter] = useState<any>(null);
  const [reviews, setReviews] = useState<any[]>([]);
  const [timeSlots, setTimeSlots] = useState<TimeSlotEntry[]>([]);
  
  const [educations, setEducations] = useState<any[]>([]);
  const [verifications, setVerifications] = useState<any[]>([]);
  const [competencies, setCompetencies] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [contactLoading, setContactLoading] = useState(false);
  const [bookingSlot, setBookingSlot] = useState<{ day: number; slot: TimeSlotType } | null>(null);
  const [bookingDialogOpen, setBookingDialogOpen] = useState(false);
  const [availabilityDialogOpen, setAvailabilityDialogOpen] = useState(false);

  useEffect(() => { if (id) fetchAll(); }, [id]);

  // Profil-Aufruf tracken (nicht für eigenes Profil, max. 1x pro 30 Min pro Viewer)
  useEffect(() => {
    if (!id || !sitter) return;
    const ownerUserId = sitter.profiles?.user_id;
    if (user?.id && ownerUserId && user.id === ownerUserId) return;

    const throttleKey = `sitter_view_${id}`;
    const lastTracked = localStorage.getItem(throttleKey);
    const THIRTY_MIN = 30 * 60 * 1000;
    if (lastTracked && Date.now() - parseInt(lastTracked, 10) < THIRTY_MIN) return;

    let sessionId = localStorage.getItem("anon_viewer_id");
    if (!sessionId) {
      sessionId = crypto.randomUUID();
      localStorage.setItem("anon_viewer_id", sessionId);
    }

    (async () => {
      const { error } = await supabase.from("sitter_profile_views").insert({
        sitter_profile_id: id,
        viewer_user_id: user?.id ?? null,
        viewer_session_id: user?.id ? null : sessionId,
      });
      if (!error) localStorage.setItem(throttleKey, String(Date.now()));
    })();
  }, [id, sitter, user?.id]);

  const fetchAll = async () => {
    setLoading(true);
    setError(null);
    try {
      const { data: sitterData, error: sitterErr } = await supabase
        .from("sitter_profiles")
        .select(`*, profiles:profile_id (full_name, avatar_url, city, bio, postal_code, user_id)`)
        .eq("id", id!)
        .single();
      if (sitterErr) throw sitterErr;
      setSitter(sitterData);

      const [revRes, tsRes, eduRes, verifRes, compRes] = await Promise.all([
        supabase.from("reviews").select("rating, comment, created_at").eq("sitter_profile_id", id!),
        supabase.from("sitter_time_slots").select("day_of_week, time_slot").eq("sitter_profile_id", id!),
        supabase.from("sitter_educations").select("education_type, label").eq("sitter_profile_id", id!),
        supabase.from("sitter_verifications").select("verification_source, skills_summary, qualification_type, status").eq("sitter_profile_id", id!),
        supabase.from("sitter_care_competencies").select("care_need_type, is_ai_verified").eq("sitter_profile_id", id!),
      ]);
      setReviews(revRes.data || []);
      setTimeSlots((tsRes.data || []).map((s: any) => ({ day_of_week: s.day_of_week, time_slot: s.time_slot })));
      setEducations(eduRes.data || []);
      setVerifications(verifRes.data || []);
      setCompetencies(compRes.data || []);
    } catch (e: any) {
      console.error(e);
      setError("Profil konnte nicht geladen werden.");
    } finally {
      setLoading(false);
    }
  };

  const handleContact = async () => {
    if (!user) { toast.error("Bitte melde dich an."); navigate("/auth"); return; }
    if (!sitter?.profiles?.user_id) return;
    setContactLoading(true);
    try {
      const { data: existing } = await supabase
        .from("conversations").select("id").eq("parent_id", user.id).eq("sitter_user_id", sitter.profiles.user_id).maybeSingle();
      if (existing) { navigate("/nachrichten"); return; }
      const { error: convErr } = await supabase.from("conversations").insert({ parent_id: user.id, sitter_user_id: sitter.profiles.user_id });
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

  // Check for "Erste Hilfe" competency that is AI-verified
  const hasErsteHilfe = competencies.some(
    (c: any) => c.care_need_type === "erste_hilfe_kind" && c.is_ai_verified
  );

  if (loading) {
    return (
      <AppShell backTo="/suche" title="Profil">
        <div className="flex items-center justify-center pt-20">
          <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
        </div>
      </AppShell>
    );
  }

  if (error || !sitter) {
    return (
      <AppShell backTo="/suche" title="Profil">
        <div className="text-center pt-20 px-4">
          <p className="text-muted-foreground">{error || "Profil nicht gefunden."}</p>
        </div>
      </AppShell>
    );
  }

  const favActive = id ? isFavorite(id) : false;

  return (
    <AppShell backTo="/suche">
      <div className="px-4 pt-4 pb-6 space-y-5">
        {sitter.profiles?.full_name?.startsWith("[DEMO]") && (
          <div className="rounded-[1.25rem] border border-amber-200 bg-amber-50 px-4 py-3 flex items-start gap-2 shadow-[0_2px_12px_rgba(0,0,0,0.04)]">
            <span className="text-lg leading-none">🧪</span>
            <div className="text-sm text-amber-900">
              <strong>Demo-Profil</strong> – Dies ist ein Testprofil zur Veranschaulichung der Suche. Keine echte Person, keine Buchung möglich.
            </div>
          </div>
        )}
        {/* Profile header */}
        <div className="flex items-center gap-4">
          <div className="relative w-20 h-20 flex-shrink-0">
            <div className="w-full h-full rounded-[1.25rem] overflow-hidden border-2 border-border">
              <img src={sitter.profiles?.avatar_url || "/placeholder.svg"} alt={sitter.profiles?.full_name} className="w-full h-full object-cover" />
            </div>
            <div className="absolute -bottom-1 -right-1">
              <VerifiedBadge
                verificationStatus={sitter.verification_status ?? (sitter.is_verified ? "manual_approved" : "pending")}
                fullName={sitter.profiles?.full_name}
                experienceYears={sitter.experience_years}
                size="md"
              />
            </div>
          </div>
          <div className="flex-1">
            <div className="flex items-center gap-1.5">
              <h1 className="text-xl font-extrabold text-foreground">{sitter.profiles?.full_name}</h1>
              {/* Favorite heart */}
              {user && id && (
                <button
                  onClick={() => toggleFavorite(id)}
                  className="ml-auto w-10 h-10 rounded-[1.25rem] bg-white shadow-sm flex items-center justify-center hover:scale-110 transition-transform"
                >
                  <Heart className={`w-5 h-5 transition-colors ${favActive ? "fill-rose-500 text-rose-500" : "text-slate-300"}`} />
                </button>
              )}
            </div>
            {/* Erste Hilfe highlight */}
            {hasErsteHilfe && (
              <div className="flex items-center gap-1 mt-1">
                <Cross className="w-3.5 h-3.5 text-red-500 fill-red-500" />
                <span className="text-xs font-semibold text-red-600">✓ Erste Hilfe aktuell</span>
              </div>
            )}
            <p className="text-sm text-muted-foreground flex items-center gap-1 mt-0.5">
              <MapPin className="w-3.5 h-3.5" /> {sitter.profiles?.city || "Ort unbekannt"}
              {sitter.experience_years ? ` · ${sitter.experience_years}J Erfahrung` : ""}
            </p>
            <div className="flex items-center gap-3 mt-2">
              <span className="text-xl font-extrabold text-foreground">{sitter.hourly_rate || "–"}€<span className="text-xs text-muted-foreground font-normal">/Std.</span></span>
            </div>
          </div>
        </div>

        {/* Match Score Card */}
        {currentMatch && selectedChild && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-gradient-to-br from-primary/10 via-primary/5 to-transparent rounded-[1.25rem] border border-primary/15 p-4 space-y-3 shadow-[0_2px_12px_rgba(0,0,0,0.04)]"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-primary" />
                <span className="text-sm font-bold text-foreground">
                  Match für {selectedChild.first_name}
                </span>
              </div>
              <span className={`text-sm font-extrabold px-2.5 py-1 rounded-xl ${
                currentMatch.score >= 90 ? "bg-emerald-500 text-white" :
                currentMatch.score >= 75 ? "bg-sky-500 text-white" :
                currentMatch.score >= 50 ? "bg-amber-500 text-white" :
                "bg-muted text-muted-foreground"
              }`}>
                {currentMatch.score >= 90 ? "🔥 " : ""}{currentMatch.score}% Match
              </span>
            </div>

            {/* Why it matches */}
            <div className="space-y-2">
              {currentMatch.matchedNeeds.length > 0 && (
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 mt-0.5 flex-shrink-0" />
                  <div>
                    <p className="text-xs font-semibold text-foreground">Passende Fachkompetenz</p>
                    <div className="flex flex-wrap gap-1 mt-1">
                      {currentMatch.matchedNeeds.map((need) => (
                        <Badge key={need} variant="secondary" className="text-[10px] rounded-lg bg-emerald-50 text-emerald-700 border-emerald-200">
                          {CARE_NEED_LABELS[need] || need}
                        </Badge>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {currentMatch.matchedNeeds.length === 0 && selectedChild.care_needs.length > 0 && (
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-muted-foreground mt-0.5 flex-shrink-0" />
                  <p className="text-xs text-muted-foreground">Keine direkten Fachkompetenz-Übereinstimmungen</p>
                </div>
              )}

              <div className="flex items-start gap-2">
                <Navigation className="w-3.5 h-3.5 text-sky-500 mt-0.5 flex-shrink-0" />
                <p className="text-xs text-foreground">
                  <span className="font-semibold">Standort:</span>{" "}
                  {sitter.profiles?.city || "Unbekannt"}
                  {currentMatch.radiusOk ? " – ✓ In deinem Umkreis" : " – ✗ Außerhalb des Radius"}
                </p>
              </div>

              {/* Dynamic match explanation */}
              {(() => {
                const parts: string[] = [];
                if (currentMatch.matchedNeeds.length > 0) {
                  const labels = currentMatch.matchedNeeds.map(n => CARE_NEED_LABELS[n] || n);
                  parts.push(`Hat Erfahrung mit ${labels.join(" und ")}`);
                }
                if (sitter.experience_years && sitter.experience_years > 0) {
                  const eduLabel = educations.length > 0 ? ` als ${educations[0].label}` : "";
                  parts.push(`${sitter.experience_years} J. Erfahrung${eduLabel}`);
                } else if (educations.length > 0) {
                  parts.push(`Ausbildung: ${educations[0].label}`);
                }
                if (parts.length === 0) return null;
                return (
                  <p className="text-xs text-muted-foreground italic mt-1">
                    „{parts.join(". ")}."
                  </p>
                );
              })()}
            </div>
          </motion.div>
        )}

        <Button
          onClick={() => {
            if (!user) { toast.error("Bitte melde dich an."); navigate("/auth"); return; }
            if (timeSlots.length === 0) { toast.error("Keine Verfügbarkeiten eingetragen."); return; }
            setAvailabilityDialogOpen(true);
          }}
          className="w-full py-6 rounded-[1.25rem] font-bold text-base"
        >
          <Calendar className="w-5 h-5 mr-2" />
          Jetzt anfragen
        </Button>

        {/* Bio */}
        {sitter.profiles?.bio && (
          <div className="bg-card rounded-[1.25rem] border border-border p-4 shadow-[0_2px_12px_rgba(0,0,0,0.04)]">
            <h2 className="font-bold text-foreground text-sm flex items-center gap-2 mb-2">
              <Clock className="w-4 h-4 text-primary" /> Über mich
            </h2>
            <p className="text-sm text-muted-foreground italic">"{sitter.profiles.bio}"</p>
          </div>
        )}

        {/* Qualifikationen & Erfahrung */}
        {(educations.length > 0 || verifications.length > 0) && (
          <div className="bg-gradient-to-br from-sky-50/60 to-card rounded-[1.25rem] border border-sky-100 p-4 space-y-3 shadow-[0_2px_12px_rgba(0,0,0,0.04)]">
            <h2 className="font-bold text-foreground text-sm flex items-center gap-2 mb-2">
              <Briefcase className="w-4 h-4 text-sky-500" /> Qualifikationen {"&"} Erfahrung
            </h2>
            {sitter.experience_years > 0 && (
              <div className="flex items-baseline gap-2">
                <span className="text-2xl font-extrabold text-sky-600">{sitter.experience_years}</span>
                <span className="text-sm text-muted-foreground font-medium">Jahre Praxiserfahrung</span>
              </div>
            )}
            {educations.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {educations.map((edu: any, i: number) => (
                  <Badge key={i} variant="secondary" className="text-xs rounded-lg bg-sky-50 text-sky-700 border-sky-200">{edu.label}</Badge>
                ))}
              </div>
            )}
            {verifications.filter((v: any) => v.verification_source === "referenz" && v.status !== "rejected").length > 0 && (
              <div className="space-y-1.5 mt-2">
                <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Durch Referenz verifiziert</p>
                <div className="flex flex-wrap gap-1.5">
                  {verifications
                    .filter((v: any) => v.verification_source === "referenz" && v.status !== "rejected")
                    .map((v: any, i: number) => (
                      <Badge key={i} className="text-[10px] rounded-lg bg-rose-50 text-rose-600 border-rose-200">
                        ❤️ {v.skills_summary ? v.skills_summary.split(",")[0].trim() : v.qualification_type || "Praxiserfahrung"}
                      </Badge>
                    ))}
                </div>
              </div>
            )}
            {sitter.is_career_changer && (
              <Badge className="text-xs rounded-lg bg-amber-50 text-amber-700 border-amber-200 mt-1">
                💪 Quereinsteiger/in mit Praxiserfahrung
              </Badge>
            )}
          </div>
        )}

        {/* Fachkompetenzen */}
        {competencies.length > 0 && (
          <div className="bg-gradient-to-br from-emerald-50/60 to-card rounded-[1.25rem] border border-emerald-100 p-4 space-y-2 shadow-[0_2px_12px_rgba(0,0,0,0.04)]">
            <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mb-1.5">Fachkompetenzen</p>
            <div className="flex flex-wrap gap-1.5">
              {competencies.map((c: any, i: number) => (
                <Badge
                  key={i}
                  variant="secondary"
                  className={`text-xs rounded-lg flex items-center gap-1 ${
                    c.is_ai_verified
                      ? "bg-sky-50 text-sky-700 border-sky-200"
                      : "bg-emerald-50 text-emerald-700 border-emerald-200"
                  }`}
                >
                  {c.is_ai_verified ? (
                    <ShieldCheck className="w-3 h-3 text-sky-500" />
                  ) : (
                    <CheckCircle2 className="w-3 h-3 text-emerald-500" />
                  )}
                  {CARE_NEED_LABELS[c.care_need_type] || c.care_need_type}
                  {c.is_ai_verified && <span className="text-[9px] opacity-70 ml-0.5">🛡️</span>}
                </Badge>
              ))}
            </div>
          </div>
        )}

        <div className="bg-gradient-to-br from-rose-50/40 to-card rounded-[1.25rem] border border-rose-100/50 p-4 space-y-3 shadow-[0_2px_12px_rgba(0,0,0,0.04)]">
          <div>
            <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mb-1.5">Sprachen</p>
            {(sitter.native_languages || []).length > 0 && (
              <div className="flex flex-wrap gap-1.5 mb-1.5">
                {(sitter.native_languages as string[]).map((lang: string) => (
                  <Badge key={lang} className="text-xs rounded-lg bg-emerald-50 text-emerald-700 border-emerald-200">🏠 {lang}</Badge>
                ))}
              </div>
            )}
            <div className="flex flex-wrap gap-1.5">
              {(sitter.languages || []).map((lang: string) => (
                <Badge key={lang} variant="secondary" className="text-xs rounded-lg">{lang}</Badge>
              ))}
              {(!sitter.languages || sitter.languages.length === 0) && (!sitter.native_languages || sitter.native_languages.length === 0) && <span className="text-xs text-muted-foreground">Keine Angabe</span>}
            </div>
          </div>
          <div>
            <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mb-1.5">Besonderes</p>
            <div className="flex flex-wrap gap-1.5">
              {sitter.has_pets && <Badge variant="secondary" className="text-xs rounded-lg"><PawPrint className="w-3 h-3 mr-1" /> Tierlieb</Badge>}
              {sitter.has_pets === false && <Badge variant="secondary" className="text-xs rounded-lg"><PawPrint className="w-3 h-3 mr-1 opacity-50" /> Keine Haustiere</Badge>}
              {!sitter.is_smoker && <Badge variant="secondary" className="text-xs rounded-lg"><CigaretteOff className="w-3 h-3 mr-1" /> NR</Badge>}
              {sitter.is_smoker && <Badge variant="secondary" className="text-xs rounded-lg">Raucher</Badge>}
            </div>
          </div>
        </div>

        <div className="bg-card rounded-[1.25rem] border border-border p-4 shadow-[0_2px_12px_rgba(0,0,0,0.04)]">
          <h2 className="font-bold text-foreground text-sm flex items-center gap-2 mb-3">
            <Calendar className="w-4 h-4 text-primary" /> Verfügbarkeit
          </h2>
          {timeSlots.length > 0 ? (
            <TimeSlotGrid
              selected={timeSlots}
              onChange={() => {}}
              readOnly
            />
          ) : (
            <p className="text-sm text-muted-foreground text-center py-4">Keine Verfügbarkeiten eingetragen.</p>
          )}
        </div>

        {/* Reviews */}
        <div className="bg-card rounded-[1.25rem] border border-border p-4 shadow-[0_2px_12px_rgba(0,0,0,0.04)]">
          <h2 className="font-bold text-foreground text-sm flex items-center gap-2 mb-3">
            <Star className="w-4 h-4 text-amber-400" /> Bewertungen
            {avgRating && <span className="text-amber-500 font-extrabold">{avgRating} ★</span>}
            <span className="text-xs text-muted-foreground">({reviews.length})</span>
          </h2>
          {reviews.length > 0 ? (
            <div className="space-y-2">
              {reviews.slice(0, 5).map((rev, i) => (
                <div key={i} className="p-3 bg-muted/50 rounded-xl">
                  <div className="flex items-center gap-1 mb-1">
                    {Array.from({ length: 5 }).map((_, s) => (
                      <Star key={s} className={`w-3 h-3 ${s < rev.rating ? "text-amber-400 fill-amber-400" : "text-muted-foreground/20"}`} />
                    ))}
                    <span className="text-[10px] text-muted-foreground ml-auto">
                      {new Date(rev.created_at).toLocaleDateString("de-DE")}
                    </span>
                  </div>
                  {rev.comment && <p className="text-xs text-muted-foreground italic">"{rev.comment}"</p>}
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">Noch keine Bewertungen.</p>
          )}
        </div>

        <p className="text-[10px] text-muted-foreground text-center">Anfrage ist kostenlos {"&"} unverbindlich.</p>
      </div>

      {/* Verfügbarkeits-Popup */}
      <Dialog open={availabilityDialogOpen} onOpenChange={setAvailabilityDialogOpen}>
        <DialogContent className="sm:max-w-md rounded-[1.25rem]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Calendar className="w-5 h-5 text-primary" />
              Verfügbarkeit
            </DialogTitle>
            <DialogDescription>
              Tippe auf einen grünen Block, um eine Anfrage zu senden.
            </DialogDescription>
          </DialogHeader>
          <TimeSlotGrid
            selected={timeSlots}
            onChange={() => {}}
            readOnly
            onSlotClick={(day, slot) => {
              setAvailabilityDialogOpen(false);
              setBookingSlot({ day, slot });
              setBookingDialogOpen(true);
            }}
          />
        </DialogContent>
      </Dialog>

      {bookingSlot && (
        <SlotBookingDialog
          open={bookingDialogOpen}
          onOpenChange={setBookingDialogOpen}
          dayOfWeek={bookingSlot.day}
          timeSlot={bookingSlot.slot}
          sitterProfileId={id!}
          sitterName={sitter.profiles?.full_name || "Sitter"}
          sitterUserId={sitter.profiles?.user_id || ""}
        />
      )}
    </AppShell>
  );
};

export default SitterDetail;
