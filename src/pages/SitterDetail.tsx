import { useState, useEffect } from "react";
import { useParams, Link, useNavigate, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import Navbar from "@/components/Navbar";
import TrustScore from "@/components/TrustScore";
import TrustBadge, { SPECIALIZATION_BADGES, computeDynamicBadges, type TrustBadgeData } from "@/components/TrustBadge";
import { CARE_NEEDS_CATALOG, CATEGORY_META, type CareNeedType } from "@/components/CareNeedsSelector";
import { Button } from "@/components/ui/button";
import {
  MapPin, Clock, Euro, Shield, CheckCircle2, ArrowLeft, Loader2, UserRound, FileText, Briefcase, CalendarDays, Target, Star,
} from "lucide-react";
import StarRating from "@/components/StarRating";
import type { Database } from "@/integrations/supabase/types";
import AvailabilityCalendar from "@/components/AvailabilityCalendar";
import BookingRequest from "@/components/BookingRequest";
import TimeSlotGrid, { type TimeSlotEntry } from "@/components/TimeSlotGrid";

type SpecType = Database["public"]["Enums"]["specialization_type"];

const SitterDetail = () => {
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const { user, roles } = useAuth();
  const navigate = useNavigate();

  // Match scores from search page
  const matchTotal = parseInt(searchParams.get("ms") || "0");
  const matchQual = parseInt(searchParams.get("mq") || "0");
  const matchTime = parseInt(searchParams.get("mt") || "0");
  const matchLoc = parseInt(searchParams.get("ml") || "0");
  const hasMatchData = matchTotal > 0;
  const [loading, setLoading] = useState(true);
  const [sitterUserId, setSitterUserId] = useState<string | null>(null);
  const [startingChat, setStartingChat] = useState(false);
  const [profile, setProfile] = useState<{
    full_name: string;
    bio: string | null;
    city: string | null;
    postal_code: string | null;
    avatar_url: string | null;
  } | null>(null);
  const [sitter, setSitter] = useState<Database["public"]["Tables"]["sitter_profiles"]["Row"] | null>(null);
  const [specializations, setSpecializations] = useState<SpecType[]>([]);
  const [careCompetencies, setCareCompetencies] = useState<CareNeedType[]>([]);
  const [validatedDocsCount, setValidatedDocsCount] = useState(0);
  const [timeSlots, setTimeSlots] = useState<TimeSlotEntry[]>([]);
  const [completedBookings, setCompletedBookings] = useState(0);
  const [confirmedBookings, setConfirmedBookings] = useState(0);
  const [totalBookings, setTotalBookings] = useState(0);
  const [noShowCount, setNoShowCount] = useState(0);
  const [avgRating, setAvgRating] = useState<number | null>(null);
  const [reviewCount, setReviewCount] = useState(0);

  useEffect(() => {
    if (id) fetchSitter(id);
  }, [id]);

  const fetchSitter = async (sitterId: string) => {
    setLoading(true);

    const { data: sp } = await supabase
      .from("sitter_profiles")
      .select(`
        *,
        profiles!sitter_profiles_profile_id_fkey (
          user_id, full_name, bio, city, postal_code, avatar_url
        )
      `)
      .eq("id", sitterId)
      .single();

    if (!sp) {
      setLoading(false);
      return;
    }

    setSitter(sp);
    const p = sp.profiles as unknown as (typeof profile & { user_id: string });
    setProfile(p);
    if (p) setSitterUserId(p.user_id);

    const [specsRes, docsRes, compsRes, timeSlotsRes, bookingsRes, reviewsRes] = await Promise.all([
      supabase
        .from("sitter_profile_specializations")
        .select("specialization")
        .eq("sitter_profile_id", sitterId),
      supabase
        .from("sitter_documents")
        .select("id")
        .eq("sitter_profile_id", sitterId)
        .eq("validation_status", "validated"),
      supabase
        .from("sitter_care_competencies")
        .select("care_need_type")
        .eq("sitter_profile_id", sitterId),
      supabase
        .from("sitter_time_slots")
        .select("day_of_week, time_slot")
        .eq("sitter_profile_id", sitterId),
      supabase
        .from("bookings")
        .select("id, status")
        .eq("sitter_profile_id", sitterId),
      supabase
        .from("reviews")
        .select("rating")
        .eq("sitter_profile_id", sitterId),
    ]);

    if (specsRes.data) setSpecializations(specsRes.data.map((s) => s.specialization));
    setValidatedDocsCount(docsRes.data?.length ?? 0);
    if (compsRes.data) setCareCompetencies(compsRes.data.map((c) => c.care_need_type as CareNeedType));
    if (timeSlotsRes.data) setTimeSlots(timeSlotsRes.data.map((t) => ({ day_of_week: t.day_of_week, time_slot: t.time_slot as TimeSlotEntry["time_slot"] })));

    // Reviews
    const reviewData = reviewsRes.data ?? [];
    setReviewCount(reviewData.length);
    if (reviewData.length > 0) {
      const sum = reviewData.reduce((acc, r) => acc + r.rating, 0);
      setAvgRating(Math.round((sum / reviewData.length) * 10) / 10);
    } else {
      setAvgRating(null);
    }
    if (timeSlotsRes.data) setTimeSlots(timeSlotsRes.data.map((t) => ({ day_of_week: t.day_of_week, time_slot: t.time_slot as TimeSlotEntry["time_slot"] })));
    const allBookings = bookingsRes.data ?? [];
    // Exclude cancelled from total for reliability calc
    const nonCancelled = allBookings.filter((b) => b.status !== "cancelled");
    setTotalBookings(nonCancelled.length);
    setCompletedBookings(nonCancelled.filter((b) => b.status === "completed").length);
    setConfirmedBookings(nonCancelled.filter((b) => b.status === "confirmed").length);
    setNoShowCount(nonCancelled.filter((b) => b.status === "no_show").length);
    setLoading(false);
  };

  const calcTrustScore = () => {
    if (!sitter || !profile) return 0;
    let score = 0;
    if (profile.full_name) score += 10;
    if (profile.bio) score += 10;
    score += validatedDocsCount * 30;
    score += Math.min((sitter.experience_years ?? 0) * 2, 20);
    return Math.min(score, 100);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background">
        <Navbar />
        <div className="flex items-center justify-center pt-32">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      </div>
    );
  }

  if (!sitter || !profile) {
    return (
      <div className="min-h-screen bg-background">
        <Navbar />
        <div className="pt-24 container mx-auto px-4 max-w-3xl text-center">
          <UserRound className="w-16 h-16 text-muted-foreground mx-auto mb-4" />
          <h1 className="font-heading text-2xl font-bold text-foreground mb-2">Profil nicht gefunden</h1>
          <p className="text-muted-foreground mb-6">Diese Fachkraft existiert nicht oder wurde entfernt.</p>
          <Link to="/suche">
            <Button variant="outline"><ArrowLeft className="w-4 h-4 mr-2" />Zurück zur Suche</Button>
          </Link>
        </div>
      </div>
    );
  }

  const trustScore = calcTrustScore();

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <div className="pt-24 pb-16">
        <div className="container mx-auto px-4 max-w-4xl">
          {/* Back link */}
          <Link to="/suche" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors mb-6">
            <ArrowLeft className="w-4 h-4" />
            Zurück zur Suche
          </Link>

          <div className="grid md:grid-cols-3 gap-6">
            {/* Main content */}
            <div className="md:col-span-2 space-y-6">
              {/* Header card */}
              <div className="bg-card rounded-xl p-6 border border-border">
                <div className="flex items-start gap-5">
                  <div className="w-20 h-20 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0 overflow-hidden">
                    {profile.avatar_url ? (
                      <img src={profile.avatar_url} alt={profile.full_name} className="w-full h-full object-cover" />
                    ) : (
                      <UserRound className="w-10 h-10 text-primary/60" />
                    )}
                  </div>
                  <div className="flex-1">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h1 className="font-heading text-2xl font-bold text-foreground">
                          {(() => {
                            const parts = profile.full_name.trim().split(/\s+/);
                            if (parts.length <= 1) return profile.full_name;
                            return `${parts[0]} ${parts[parts.length - 1][0]}.`;
                          })()}
                        </h1>
                        {profile.city && (
                          <p className="flex items-center gap-1.5 text-sm text-muted-foreground mt-1">
                            <MapPin className="w-4 h-4" />
                            {profile.city}{profile.postal_code ? ` (${profile.postal_code})` : ""}
                          </p>
                        )}
                      </div>
                      <TrustScore score={trustScore} size="sm" showLabel />
                    </div>

                    {/* Contact button for parents */}
                    {user && sitterUserId && user.id !== sitterUserId && roles.includes("eltern") && (
                      <Button
                        size="sm"
                        className="mt-2 w-fit"
                        disabled={startingChat}
                        onClick={async () => {
                          if (!user || !sitterUserId) return;
                          setStartingChat(true);
                          const { data: existing } = await supabase
                            .from("conversations")
                            .select("id")
                            .eq("parent_id", user.id)
                            .eq("sitter_user_id", sitterUserId)
                            .maybeSingle();
                          if (existing) {
                            navigate(`/nachrichten?conv=${existing.id}`);
                          } else {
                            const { data: created } = await supabase
                              .from("conversations")
                              .insert({ parent_id: user.id, sitter_user_id: sitterUserId })
                              .select("id")
                              .single();
                            if (created) navigate(`/nachrichten?conv=${created.id}`);
                          }
                          setStartingChat(false);
                        }}
                      >
                        {startingChat ? "Wird geöffnet..." : "Nachricht senden"}
                      </Button>
                    )}

                    <div className="flex flex-wrap items-center gap-3 mt-3">
                      {sitter.experience_years != null && sitter.experience_years > 0 && (
                        <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
                          <Clock className="w-4 h-4" />
                          {sitter.experience_years} J. Erfahrung
                        </span>
                      )}
                      {sitter.hourly_rate != null && (
                        <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
                          <Euro className="w-4 h-4" />
                          {sitter.hourly_rate}€/Std.
                        </span>
                      )}
                      {validatedDocsCount > 0 && (
                        <span className="flex items-center gap-1.5 text-sm text-sage">
                          <Shield className="w-4 h-4" />
                          Geprüft
                        </span>
                      )}
                      <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
                        <CheckCircle2 className="w-4 h-4" />
                        {completedBookings} Einsätze
                      </span>
                      {avgRating != null && (
                        <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
                          <StarRating value={Math.round(avgRating)} readonly size="sm" />
                          <span className="font-medium text-foreground">{avgRating.toFixed(1)}</span>
                          <span>({reviewCount})</span>
                        </span>
                      )}
                      {/* Compact specialization badges */}
                      {specializations.map((spec) => {
                        const badge = SPECIALIZATION_BADGES[spec];
                        if (!badge) return null;
                        const Icon = badge.icon;
                        return (
                          <span key={spec} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-primary/10 text-primary border border-primary/15">
                            <Icon className="w-3 h-3" />
                            {badge.label}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>

              {/* Bio */}
              {profile.bio && (
                <div className="bg-card rounded-xl p-6 border border-border">
                  <h2 className="font-heading font-semibold text-foreground mb-3">Über mich</h2>
                  <p className="text-sm text-muted-foreground leading-relaxed whitespace-pre-line">{profile.bio}</p>
                </div>
              )}

              {/* Qualifications */}
              {sitter.qualifications && (
                <div className="bg-card rounded-xl p-6 border border-border">
                  <h2 className="font-heading font-semibold text-foreground mb-3 flex items-center gap-2">
                    <Briefcase className="w-4 h-4 text-primary" />
                    Qualifikationen
                  </h2>
                  <p className="text-sm text-muted-foreground leading-relaxed whitespace-pre-line">{sitter.qualifications}</p>
                </div>
              )}

              {/* Spezialisierungen & Auszeichnungen */}
              {(() => {
                const specBadges: TrustBadgeData[] = specializations
                  .map((spec) => SPECIALIZATION_BADGES[spec])
                  .filter(Boolean);
                const dynamicBadges = computeDynamicBadges({ completedBookings, confirmedBookings, totalBookings, noShowCount });
                if (specBadges.length === 0 && dynamicBadges.length === 0) return null;
                return (
                  <>
                    {specBadges.length > 0 && (
                      <div className="bg-card rounded-xl p-6 border border-border">
                        <h2 className="font-heading font-semibold text-foreground mb-4 flex items-center gap-2">
                          <Shield className="w-5 h-5 text-primary" />
                          Spezialisierungen
                        </h2>
                        <div className="grid gap-3 sm:grid-cols-2">
                          {specBadges.map((badge) => (
                            <TrustBadge key={badge.id} badge={badge} />
                          ))}
                        </div>
                      </div>
                    )}
                    {dynamicBadges.length > 0 && (
                      <div className="bg-gradient-to-br from-amber-50/50 to-card dark:from-amber-950/20 dark:to-card rounded-xl p-6 border-2 border-amber-200 dark:border-amber-800">
                        <h2 className="font-heading font-semibold text-foreground mb-4 flex items-center gap-2">
                          <span className="text-amber-500">🏆</span>
                          Auszeichnungen
                        </h2>
                        <div className="grid gap-3 sm:grid-cols-2">
                          {dynamicBadges.map((badge) => (
                            <TrustBadge key={badge.id} badge={badge} />
                          ))}
                        </div>
                      </div>
                    )}
                  </>
                );
              })()}

              {/* Care Competencies */}
              {careCompetencies.length > 0 && (
                <div className="bg-card rounded-xl p-6 border border-border">
                  <h2 className="font-heading font-semibold text-foreground mb-4">Fachgebiete & Erfahrungen</h2>
                  <div className="space-y-4">
                    {CATEGORY_META.map(({ key, label, icon: Icon }) => {
                      const items = careCompetencies
                        .map((c) => CARE_NEEDS_CATALOG.find((cat) => cat.need_type === c && cat.category === key))
                        .filter(Boolean);
                      if (items.length === 0) return null;
                      return (
                        <div key={key}>
                          <p className="text-xs font-medium text-muted-foreground flex items-center gap-1.5 mb-2">
                            <Icon className="w-3.5 h-3.5" />
                            {label}
                          </p>
                          <div className="flex flex-wrap gap-1.5">
                            {items.map((item) => (
                              <span key={item!.need_type} className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-primary/10 text-primary border border-primary/15">
                                {item!.label}
                              </span>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Availability */}
              {sitter && (
                <div className="bg-card rounded-xl p-6 border border-border">
                  <h2 className="font-heading font-semibold text-foreground mb-4 flex items-center gap-2">
                    <CalendarDays className="w-4 h-4 text-primary" />
                    Verfügbarkeit
                  </h2>
                  <AvailabilityCalendar sitterProfileId={sitter.id} />
                </div>
              )}

              {/* Booking Request for parents */}
              {sitter && profile && user && user.id !== sitterUserId && (
                <BookingRequest sitterProfileId={sitter.id} sitterName={profile.full_name} sitterUserId={sitterUserId!} />
              )}
            </div>

            {/* Sidebar */}
            <div className="space-y-6">
              {/* Match Score Breakdown */}
              {hasMatchData && (
                <div className="bg-card rounded-xl p-6 border border-border">
                  <h3 className="font-heading font-semibold text-foreground mb-4 flex items-center gap-2">
                    <Target className="w-4 h-4 text-primary" />
                    Match-Rating
                  </h3>
                  <div className="text-center mb-4">
                    <div className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-lg font-bold ${
                      matchTotal >= 75
                        ? "bg-sage/15 text-sage border border-sage/20"
                        : matchTotal >= 40
                        ? "bg-primary/10 text-primary border border-primary/20"
                        : "bg-muted text-muted-foreground"
                    }`}>
                      {matchTotal}%
                    </div>
                  </div>
                  <div className="space-y-3">
                    {/* Qualification */}
                    <div>
                      <div className="flex items-center justify-between text-xs mb-1">
                        <span className="text-muted-foreground">Qualifikation</span>
                        <span className="font-semibold text-foreground">{matchQual}%</span>
                      </div>
                      <div className="h-2 bg-muted rounded-full overflow-hidden">
                        <div className="h-full bg-primary rounded-full transition-all" style={{ width: `${matchQual}%` }} />
                      </div>
                    </div>
                    {/* Time */}
                    <div>
                      <div className="flex items-center justify-between text-xs mb-1">
                        <span className="text-muted-foreground">Zeitfenster</span>
                        <span className="font-semibold text-foreground">{matchTime}%</span>
                      </div>
                      <div className="h-2 bg-muted rounded-full overflow-hidden">
                        <div className="h-full bg-primary rounded-full transition-all" style={{ width: `${matchTime}%` }} />
                      </div>
                    </div>
                    {/* Location */}
                    <div>
                      <div className="flex items-center justify-between text-xs mb-1">
                        <span className="text-muted-foreground">Standort</span>
                        <span className="font-semibold text-foreground">{matchLoc}%</span>
                      </div>
                      <div className="h-2 bg-muted rounded-full overflow-hidden">
                        <div className="h-full bg-sage rounded-full transition-all" style={{ width: `${matchLoc}%` }} />
                      </div>
                    </div>
                  </div>
                  <p className="text-[10px] text-muted-foreground/60 mt-3 text-center">
                    Gewichtung: Qualifikation 40% · Zeit 30% · Ort 30%
                  </p>
                </div>
              )}

              {/* Trust Score breakdown */}
              <div className="bg-card rounded-xl p-6 border border-border text-center">
                <h3 className="font-heading font-semibold text-foreground mb-3">Trust-Score</h3>
                <TrustScore score={trustScore} size="lg" />
                <div className="mt-4 space-y-2 text-left">
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <CheckCircle2 className={`w-3.5 h-3.5 ${profile.full_name ? "text-sage" : "text-border"}`} />
                    Profil ausgefüllt
                  </div>
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <CheckCircle2 className={`w-3.5 h-3.5 ${profile.bio ? "text-sage" : "text-border"}`} />
                    Bio vorhanden
                  </div>
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <CheckCircle2 className={`w-3.5 h-3.5 ${validatedDocsCount > 0 ? "text-sage" : "text-border"}`} />
                    Dokumente geprüft ({validatedDocsCount})
                  </div>
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <CheckCircle2 className={`w-3.5 h-3.5 ${(sitter.experience_years ?? 0) > 0 ? "text-sage" : "text-border"}`} />
                    Erfahrung: {sitter.experience_years ?? 0} Jahre
                  </div>
                </div>
              </div>

              {/* Time Slot Overview */}
              {timeSlots.length > 0 && (
                <div className="bg-card rounded-xl p-6 border border-border">
                  <TimeSlotGrid
                    selected={timeSlots}
                    onChange={() => {}}
                    compact
                    readOnly
                    title="Wochenübersicht"
                  />
                </div>
              )}

              {/* Contact CTA */}
              <div className="bg-card rounded-xl p-6 border border-border">
                <h3 className="font-heading font-semibold text-foreground mb-2">Kontakt aufnehmen</h3>
                <p className="text-xs text-muted-foreground mb-4">
                  Sende eine Nachricht direkt über die Plattform.
                </p>
                <Button
                  className="w-full"
                  disabled={!user || !sitterUserId || user.id === sitterUserId || startingChat}
                  onClick={async () => {
                    if (!user || !sitterUserId) return;
                    setStartingChat(true);
                    // Check existing conversation
                    const { data: existing } = await supabase
                      .from("conversations")
                      .select("id")
                      .eq("parent_id", user.id)
                      .eq("sitter_user_id", sitterUserId)
                      .maybeSingle();

                    if (existing) {
                      navigate(`/nachrichten?conv=${existing.id}`);
                    } else {
                      const { data: created } = await supabase
                        .from("conversations")
                        .insert({ parent_id: user.id, sitter_user_id: sitterUserId })
                        .select("id")
                        .single();
                      if (created) navigate(`/nachrichten?conv=${created.id}`);
                    }
                    setStartingChat(false);
                  }}
                >
                  {startingChat ? "Wird geöffnet..." : user ? "Nachricht senden" : "Einloggen zum Schreiben"}
                </Button>
              </div>

              {/* Verified badge */}
              {validatedDocsCount > 0 && (
                <div className="p-4 bg-accent/30 rounded-lg border border-border">
                  <div className="flex items-start gap-2">
                    <Shield className="w-4 h-4 text-sage mt-0.5" />
                    <div>
                      <p className="text-xs font-medium text-foreground">Geprüfte Fachkraft</p>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {validatedDocsCount} Dokument{validatedDocsCount > 1 ? "e" : ""} vom Admin verifiziert.
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SitterDetail;
