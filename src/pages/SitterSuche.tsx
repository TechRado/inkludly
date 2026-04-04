import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import Navbar from "@/components/Navbar";
import TrustScore from "@/components/TrustScore";
import SpecializationBadge, { type BadgeType } from "@/components/SpecializationBadge";
import { CARE_NEEDS_CATALOG, CATEGORY_META, type CareNeedType, type CareNeedCategory } from "@/components/CareNeedsSelector";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import { Search, MapPin, Clock, Euro, Filter, X, Loader2, UserRound, CalendarDays, CheckCircle2 } from "lucide-react";
import type { Database } from "@/integrations/supabase/types";

type SpecType = Database["public"]["Enums"]["specialization_type"];

const SPECIALIZATIONS: { value: SpecType; label: string; badge: BadgeType }[] = [
  { value: "autismus_buddy", label: "Autismus-Buddy", badge: "autismus-buddy" },
  { value: "uk_profi", label: "UK-Profi", badge: "uk-profi" },
  { value: "krisensicher", label: "Krisensicher", badge: "krisensicher" },
  { value: "pflege_erfahren", label: "Pflege-erfahren", badge: "pflege-erfahren" },
];

const DAYS = [
  { value: 0, label: "So" },
  { value: 1, label: "Mo" },
  { value: 2, label: "Di" },
  { value: 3, label: "Mi" },
  { value: 4, label: "Do" },
  { value: 5, label: "Fr" },
  { value: 6, label: "Sa" },
];

interface SitterResult {
  sitter_profile_id: string;
  full_name: string;
  bio: string | null;
  city: string | null;
  postal_code: string | null;
  avatar_url: string | null;
  experience_years: number | null;
  hourly_rate: number | null;
  qualifications: string | null;
  is_highlighted: boolean;
  specializations: SpecType[];
  validated_docs_count: number;
  available_days: number[];
  care_competencies: CareNeedType[];
}

const SitterSuche = () => {
  const { user } = useAuth();
  const [results, setResults] = useState<SitterResult[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchCity, setSearchCity] = useState("");
  const [selectedSpecs, setSelectedSpecs] = useState<SpecType[]>([]);
  const [showFilters, setShowFilters] = useState(false);
  const [selectedDays, setSelectedDays] = useState<number[]>([]);
  const [selectedCareNeeds, setSelectedCareNeeds] = useState<CareNeedType[]>([]);
  const [childCareNeeds, setChildCareNeeds] = useState<CareNeedType[]>([]);

  useEffect(() => {
    fetchSitters();
    if (user) fetchChildCareNeeds();
  }, [user]);

  const fetchSitters = async () => {
    setLoading(true);

    // Fetch sitter profiles with joined profile data
    const { data: sitterProfiles } = await supabase
      .from("sitter_profiles")
      .select(`
        id,
        experience_years,
        hourly_rate,
        qualifications,
        is_highlighted,
        highlight_expires_at,
        profile_id,
        profiles!sitter_profiles_profile_id_fkey (
          full_name,
          bio,
          city,
          postal_code,
          avatar_url
        )
      `);

    if (!sitterProfiles) {
      setLoading(false);
      return;
    }

    // Fetch all specializations
    const sitterIds = sitterProfiles.map((sp) => sp.id);
    const { data: allSpecs } = await supabase
      .from("sitter_profile_specializations")
      .select("sitter_profile_id, specialization")
      .in("sitter_profile_id", sitterIds.length > 0 ? sitterIds : ["none"]);

    // Fetch validated docs count
    const { data: allDocs } = await supabase
      .from("sitter_documents")
      .select("sitter_profile_id, validation_status")
      .in("sitter_profile_id", sitterIds.length > 0 ? sitterIds : ["none"])
      .eq("validation_status", "validated");

    // Fetch availability slots
    const { data: allSlots } = await supabase
      .from("availability_slots")
      .select("sitter_profile_id, day_of_week")
      .in("sitter_profile_id", sitterIds.length > 0 ? sitterIds : ["none"]);

    // Fetch care competencies
    const { data: allCompetencies } = await supabase
      .from("sitter_care_competencies")
      .select("sitter_profile_id, care_need_type")
      .in("sitter_profile_id", sitterIds.length > 0 ? sitterIds : ["none"]);

    const mapped: SitterResult[] = sitterProfiles.map((sp) => {
      const profile = sp.profiles as unknown as {
        full_name: string;
        bio: string | null;
        city: string | null;
        postal_code: string | null;
        avatar_url: string | null;
      };
      const specs = allSpecs?.filter((s) => s.sitter_profile_id === sp.id).map((s) => s.specialization) ?? [];
      const validDocs = allDocs?.filter((d) => d.sitter_profile_id === sp.id).length ?? 0;
      const days = [...new Set(allSlots?.filter((s) => s.sitter_profile_id === sp.id).map((s) => s.day_of_week) ?? [])];
      const comps = allCompetencies?.filter((c) => c.sitter_profile_id === sp.id).map((c) => c.care_need_type as CareNeedType) ?? [];

      return {
        sitter_profile_id: sp.id,
        full_name: profile?.full_name ?? "Unbekannt",
        bio: profile?.bio,
        city: profile?.city,
        postal_code: profile?.postal_code,
        avatar_url: profile?.avatar_url ?? null,
        experience_years: sp.experience_years,
        hourly_rate: sp.hourly_rate,
        qualifications: sp.qualifications,
        is_highlighted: sp.is_highlighted && sp.highlight_expires_at ? new Date(sp.highlight_expires_at) > new Date() : false,
        specializations: specs,
        validated_docs_count: validDocs,
        available_days: days,
        care_competencies: comps,
      };
    });

    setResults(mapped);
    setLoading(false);
  };

  const toggleSpec = (spec: SpecType) => {
    setSelectedSpecs((prev) =>
      prev.includes(spec) ? prev.filter((s) => s !== spec) : [...prev, spec]
    );
  };

  const toggleDay = (day: number) => {
    setSelectedDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
    );
  };

  const fetchChildCareNeeds = async () => {
    if (!user) return;
    const { data: kids } = await supabase.from("children").select("id").eq("parent_id", user.id);
    if (!kids || kids.length === 0) return;
    const { data: needs } = await supabase
      .from("child_care_needs")
      .select("care_need_type")
      .in("child_id", kids.map((k) => k.id));
    if (needs) setChildCareNeeds([...new Set(needs.map((n) => n.care_need_type as CareNeedType))]);
  };

  const toggleCareCategory = (category: CareNeedCategory) => {
    const categoryNeeds = CARE_NEEDS_CATALOG.filter((c) => c.category === category).map((c) => c.need_type);
    const allSelected = categoryNeeds.every((n) => selectedCareNeeds.includes(n));
    if (allSelected) {
      setSelectedCareNeeds((prev) => prev.filter((n) => !categoryNeeds.includes(n)));
    } else {
      setSelectedCareNeeds((prev) => [...new Set([...prev, ...categoryNeeds])]);
    }
  };
  const calcTrustScore = (sitter: SitterResult) => {
    let score = 0;
    if (sitter.full_name) score += 10;
    if (sitter.bio) score += 10;
    score += sitter.validated_docs_count * 30;
    score += Math.min((sitter.experience_years ?? 0) * 2, 20);
    return Math.min(score, 100);
  };

  // Filter results
  const filtered = results
    .filter((s) => {
      if (searchCity && !s.city?.toLowerCase().includes(searchCity.toLowerCase()) && !s.postal_code?.startsWith(searchCity)) {
        return false;
      }
      if (selectedSpecs.length > 0 && !selectedSpecs.some((spec) => s.specializations.includes(spec))) {
        return false;
      }
      if (selectedDays.length > 0 && !selectedDays.some((day) => s.available_days.includes(day))) {
        return false;
      }
      if (selectedCareNeeds.length > 0 && !selectedCareNeeds.some((need) => s.care_competencies.includes(need))) {
        return false;
      }
      return true;
    })
    .sort((a, b) => {
      // Highlighted first
      if (a.is_highlighted !== b.is_highlighted) return a.is_highlighted ? -1 : 1;
      // Then by match score if child care needs exist
      const activeNeeds = selectedCareNeeds.length > 0 ? selectedCareNeeds : childCareNeeds;
      if (activeNeeds.length > 0) {
        const matchA = a.care_competencies.filter((c) => activeNeeds.includes(c)).length;
        const matchB = b.care_competencies.filter((c) => activeNeeds.includes(c)).length;
        if (matchA !== matchB) return matchB - matchA;
      }
      return calcTrustScore(b) - calcTrustScore(a);
    });

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <div className="pt-24 pb-16">
        <div className="container mx-auto px-4 max-w-5xl">
          {/* Header */}
          <div className="mb-8">
            <h1 className="font-heading text-3xl font-bold text-foreground">Fachkraft finden</h1>
            <p className="text-muted-foreground mt-1">
              Finde die passende Betreuungsperson für dein Kind – gefiltert nach Spezialisierung und Standort.
            </p>
          </div>

          {/* Search & Filters */}
          <div className="bg-card rounded-xl p-5 border border-border mb-6 space-y-4">
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="flex-1 relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  placeholder="Stadt oder PLZ eingeben..."
                  value={searchCity}
                  onChange={(e) => setSearchCity(e.target.value)}
                  className="pl-10"
                />
              </div>
              <Button
                variant="outline"
                onClick={() => setShowFilters(!showFilters)}
                className="flex items-center gap-2"
              >
                <Filter className="w-4 h-4" />
                Filter
                {(selectedSpecs.length + selectedDays.length + selectedCareNeeds.length) > 0 && (
                  <span className="ml-1 bg-primary text-primary-foreground text-xs rounded-full w-5 h-5 flex items-center justify-center">
                    {selectedSpecs.length + selectedDays.length + selectedCareNeeds.length}
                  </span>
                )}
              </Button>
            </div>

            {showFilters && (
              <div className="pt-3 border-t border-border space-y-4">
                <div>
                  <Label className="text-sm font-medium text-foreground mb-3 block">Spezialisierungen</Label>
                  <div className="flex flex-wrap gap-3">
                    {SPECIALIZATIONS.map((spec) => (
                      <label
                        key={spec.value}
                        className={`flex items-center gap-2 px-3 py-2 rounded-lg border cursor-pointer transition-colors text-sm ${
                          selectedSpecs.includes(spec.value)
                            ? "border-primary bg-primary/5 text-foreground"
                            : "border-border hover:border-primary/30 text-muted-foreground"
                        }`}
                      >
                        <Checkbox
                          checked={selectedSpecs.includes(spec.value)}
                          onCheckedChange={() => toggleSpec(spec.value)}
                        />
                        {spec.label}
                      </label>
                    ))}
                  </div>
                </div>

                <div>
                  <Label className="text-sm font-medium text-foreground mb-3 flex items-center gap-1.5">
                    <CalendarDays className="w-4 h-4" />
                    Verfügbarkeit (Wochentage)
                  </Label>
                  <div className="flex flex-wrap gap-2">
                    {DAYS.map((day) => (
                      <button
                        key={day.value}
                        type="button"
                        onClick={() => toggleDay(day.value)}
                        className={`w-10 h-10 rounded-lg border text-sm font-medium transition-colors ${
                          selectedDays.includes(day.value)
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-border hover:border-primary/30 text-muted-foreground"
                        }`}
                      >
                        {day.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Care Need Clusters */}
                <div>
                  <Label className="text-sm font-medium text-foreground mb-3 block">Fachgebiete / Bedürfnisse</Label>
                  <div className="flex flex-wrap gap-2">
                    {CATEGORY_META.map(({ key, label, icon: Icon }) => {
                      const categoryNeeds = CARE_NEEDS_CATALOG.filter((c) => c.category === key).map((c) => c.need_type);
                      const matchCount = categoryNeeds.filter((n) => selectedCareNeeds.includes(n)).length;
                      const allSelected = categoryNeeds.every((n) => selectedCareNeeds.includes(n));
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => toggleCareCategory(key)}
                          className={`flex items-center gap-1.5 px-3 py-2 rounded-lg border text-sm font-medium transition-colors ${
                            allSelected
                              ? "border-primary bg-primary text-primary-foreground"
                              : matchCount > 0
                              ? "border-primary bg-primary/10 text-foreground"
                              : "border-border hover:border-primary/30 text-muted-foreground"
                          }`}
                        >
                          <Icon className="w-3.5 h-3.5" />
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {(selectedSpecs.length + selectedDays.length + selectedCareNeeds.length) > 0 && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => { setSelectedSpecs([]); setSelectedDays([]); setSelectedCareNeeds([]); }}
                    className="text-xs text-muted-foreground"
                  >
                    <X className="w-3 h-3 mr-1" /> Filter zurücksetzen
                  </Button>
                )}
              </div>
            )}
          </div>

          {/* Results count */}
          <p className="text-sm text-muted-foreground mb-4">
            {loading ? "Suche läuft..." : `${filtered.length} Fachkräfte gefunden`}
          </p>

          {/* Results */}
          {loading ? (
            <div className="flex justify-center py-16">
              <Loader2 className="w-8 h-8 animate-spin text-primary" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-16 bg-card rounded-xl border border-border">
              <UserRound className="w-12 h-12 text-muted-foreground mx-auto mb-3" />
              <h3 className="font-heading font-semibold text-foreground mb-1">Keine Fachkräfte gefunden</h3>
              <p className="text-sm text-muted-foreground">Passe deine Filter an oder erweitere die Suche.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {filtered.map((sitter) => (
                <Link
                  to={`/fachkraft/${sitter.sitter_profile_id}`}
                  key={sitter.sitter_profile_id}
                  className={`block bg-card rounded-xl p-5 border transition-shadow cursor-pointer ${
                    sitter.is_highlighted
                      ? "border-warm shadow-[0_0_0_1px_hsl(var(--warm)/0.3)] ring-1 ring-warm/20"
                      : "border-border hover:shadow-[var(--card-hover-shadow)]"
                  }`}
                >
                  {sitter.is_highlighted && (
                    <div className="flex items-center gap-1.5 text-xs font-medium text-warm mb-3">
                      <span className="w-1.5 h-1.5 rounded-full bg-warm" />
                      Top-Sitter
                    </div>
                  )}

                  <div className="flex flex-col sm:flex-row gap-4">
                    {/* Avatar placeholder */}
                    <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0 overflow-hidden">
                      {sitter.avatar_url ? (
                        <img src={sitter.avatar_url} alt={sitter.full_name} className="w-full h-full object-cover" />
                      ) : (
                        <UserRound className="w-8 h-8 text-primary/60" />
                      )}
                    </div>

                    {/* Info */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <h3 className="font-heading font-semibold text-foreground text-lg">{sitter.full_name}</h3>
                          {sitter.city && (
                            <p className="flex items-center gap-1 text-sm text-muted-foreground mt-0.5">
                              <MapPin className="w-3.5 h-3.5" />
                              {sitter.city}{sitter.postal_code ? ` (${sitter.postal_code})` : ""}
                            </p>
                          )}
                        </div>
                        <TrustScore score={calcTrustScore(sitter)} size="sm" />
                      </div>

                      {sitter.bio && (
                        <p className="text-sm text-muted-foreground mt-2 line-clamp-2">{sitter.bio}</p>
                      )}

                      <div className="flex flex-wrap items-center gap-3 mt-3">
                        {sitter.experience_years != null && sitter.experience_years > 0 && (
                          <span className="flex items-center gap-1 text-xs text-muted-foreground">
                            <Clock className="w-3.5 h-3.5" />
                            {sitter.experience_years} Jahre Erfahrung
                          </span>
                        )}
                        {sitter.hourly_rate != null && (
                          <span className="flex items-center gap-1 text-xs text-muted-foreground">
                            <Euro className="w-3.5 h-3.5" />
                            {sitter.hourly_rate}€/Std.
                          </span>
                        )}
                      </div>

                      {sitter.available_days.length > 0 && (
                        <div className="flex items-center gap-1.5 mt-3">
                          <CalendarDays className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" />
                          <div className="flex gap-1">
                            {DAYS.map((day) => (
                              <span
                                key={day.value}
                                className={`w-6 h-6 rounded text-[10px] font-medium flex items-center justify-center ${
                                  sitter.available_days.includes(day.value)
                                    ? "bg-primary/10 text-primary"
                                    : "bg-muted/50 text-muted-foreground/40"
                                }`}
                              >
                                {day.label}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Care competency match badges */}
                      {sitter.care_competencies.length > 0 && (() => {
                        const activeNeeds = selectedCareNeeds.length > 0 ? selectedCareNeeds : childCareNeeds;
                        const matched = activeNeeds.length > 0
                          ? sitter.care_competencies.filter((c) => activeNeeds.includes(c))
                          : [];
                        const unmatched = activeNeeds.length > 0
                          ? sitter.care_competencies.filter((c) => !activeNeeds.includes(c))
                          : sitter.care_competencies;

                        return (
                          <div className="flex flex-wrap gap-1.5 mt-3">
                            {matched.map((comp) => {
                              const item = CARE_NEEDS_CATALOG.find((c) => c.need_type === comp);
                              return item ? (
                                <span key={comp} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-sage/15 text-sage border border-sage/20">
                                  <CheckCircle2 className="w-3 h-3" />
                                  {item.label}
                                </span>
                              ) : null;
                            })}
                            {unmatched.slice(0, 3).map((comp) => {
                              const item = CARE_NEEDS_CATALOG.find((c) => c.need_type === comp);
                              return item ? (
                                <span key={comp} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-muted text-muted-foreground">
                                  {item.label}
                                </span>
                              ) : null;
                            })}
                            {unmatched.length > 3 && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-muted text-muted-foreground">
                                +{unmatched.length - 3}
                              </span>
                            )}
                          </div>
                        );
                      })()}

                      {sitter.specializations.length > 0 && (
                        <div className="flex flex-wrap gap-2 mt-2">
                          {sitter.specializations.map((spec) => {
                            const match = SPECIALIZATIONS.find((s) => s.value === spec);
                            return match ? (
                              <SpecializationBadge key={spec} type={match.badge} variant="trust" />
                            ) : null;
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default SitterSuche;
