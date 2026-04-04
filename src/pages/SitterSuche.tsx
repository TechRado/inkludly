import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import Navbar from "@/components/Navbar";
import TrustScore from "@/components/TrustScore";
import TrustBadge, { SPECIALIZATION_BADGES } from "@/components/TrustBadge";
import { CARE_NEEDS_CATALOG, CATEGORY_META, type CareNeedType, type CareNeedCategory } from "@/components/CareNeedsSelector";
import TimeSlotGrid, { type TimeSlotEntry, type TimeSlotType } from "@/components/TimeSlotGrid";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Search, MapPin, Clock, Euro, Filter, X, Loader2, UserRound, CalendarDays, CheckCircle2, Target, Shield, Star, Info } from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import StarRating from "@/components/StarRating";
import type { Database } from "@/integrations/supabase/types";

type SpecType = Database["public"]["Enums"]["specialization_type"];

const SPECIALIZATIONS: { value: SpecType; label: string }[] = [
  { value: "autismus_buddy", label: "Autismus-Buddy" },
  { value: "gebaerdensprache", label: "Gebärdensprache" },
  { value: "rollstuhl", label: "Rollstuhl-erfahren" },
  { value: "pflege_erfahren", label: "Medizinische Begleitung" },
];

const DAYS = [
  { value: 0, label: "Mo" },
  { value: 1, label: "Di" },
  { value: 2, label: "Mi" },
  { value: 3, label: "Do" },
  { value: 4, label: "Fr" },
  { value: 5, label: "Sa" },
  { value: 6, label: "So" },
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
  max_radius_km: number;
  specializations: SpecType[];
  validated_docs_count: number;
  available_days: number[];
  care_competencies: CareNeedType[];
  time_slots: TimeSlotEntry[];
  distance_km?: number | null;
  match_score?: number;
  sitter_user_id?: string;
  completed_bookings: number;
  avg_rating: number | null;
  review_count: number;
}

interface PlzGeo {
  plz: string;
  lat: number;
  lon: number;
}

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.asin(Math.sqrt(a));
}

const SitterSuche = () => {
  const { user } = useAuth();
  const [results, setResults] = useState<SitterResult[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchPlz, setSearchPlz] = useState("");
  const [searchRadius, setSearchRadius] = useState(25);
  const [selectedSpecs, setSelectedSpecs] = useState<SpecType[]>([]);
  const [showFilters, setShowFilters] = useState(false);
  const [selectedTimeSlots, setSelectedTimeSlots] = useState<TimeSlotEntry[]>([]);
  const [selectedCareNeeds, setSelectedCareNeeds] = useState<CareNeedType[]>([]);
  const [childCareNeeds, setChildCareNeeds] = useState<CareNeedType[]>([]);
  const [plzCache, setPlzCache] = useState<Map<string, PlzGeo>>(new Map());
  const [expandedCategories, setExpandedCategories] = useState<CareNeedCategory[]>([]);
  const [unlockedSitterUserIds, setUnlockedSitterUserIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    fetchSitters();
    if (user) {
      fetchChildCareNeeds();
      fetchUnlockedContacts();
    }
  }, [user]);

  const fetchPlzGeo = async (plzList: string[]): Promise<Map<string, PlzGeo>> => {
    const unique = [...new Set(plzList.filter(Boolean))];
    const missing = unique.filter((p) => !plzCache.has(p));
    if (missing.length > 0) {
      const { data } = await supabase
        .from("plz_geodata")
        .select("plz, lat, lon")
        .in("plz", missing);
      if (data) {
        const newCache = new Map(plzCache);
        data.forEach((d) => newCache.set(d.plz, { plz: d.plz, lat: Number(d.lat), lon: Number(d.lon) }));
        setPlzCache(newCache);
        return newCache;
      }
    }
    return plzCache;
  };

  const fetchSitters = async () => {
    setLoading(true);

    const { data: sitterProfiles } = await supabase
      .from("sitter_profiles")
      .select(`
        id, experience_years, hourly_rate, qualifications, is_highlighted, highlight_expires_at, profile_id, max_radius_km,
        profiles!sitter_profiles_profile_id_fkey (user_id, full_name, bio, city, postal_code, avatar_url)
      `);

    if (!sitterProfiles) { setLoading(false); return; }

    const sitterIds = sitterProfiles.map((sp) => sp.id);
    const inIds = sitterIds.length > 0 ? sitterIds : ["none"];

    const [specsRes, docsRes, slotsRes, compsRes, timeSlotsRes, bookingsRes, reviewsRes] = await Promise.all([
      supabase.from("sitter_profile_specializations").select("sitter_profile_id, specialization").in("sitter_profile_id", inIds),
      supabase.from("sitter_documents").select("sitter_profile_id, validation_status").in("sitter_profile_id", inIds).eq("validation_status", "validated"),
      supabase.from("availability_slots").select("sitter_profile_id, day_of_week").in("sitter_profile_id", inIds),
      supabase.from("sitter_care_competencies").select("sitter_profile_id, care_need_type").in("sitter_profile_id", inIds),
      supabase.from("sitter_time_slots").select("sitter_profile_id, day_of_week, time_slot").in("sitter_profile_id", inIds),
      supabase.from("bookings").select("sitter_profile_id").in("sitter_profile_id", inIds).eq("status", "completed"),
      supabase.from("reviews").select("sitter_profile_id, rating").in("sitter_profile_id", inIds),
    ]);

    // Pre-fetch PLZ geodata for all sitters
    const allPlz = sitterProfiles
      .map((sp) => (sp.profiles as any)?.postal_code)
      .filter(Boolean);
    await fetchPlzGeo(allPlz);

    const mapped: SitterResult[] = sitterProfiles.map((sp) => {
      const profile = sp.profiles as unknown as {
        user_id: string; full_name: string; bio: string | null; city: string | null; postal_code: string | null; avatar_url: string | null;
      };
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
        max_radius_km: sp.max_radius_km ?? 10,
        specializations: specsRes.data?.filter((s) => s.sitter_profile_id === sp.id).map((s) => s.specialization) ?? [],
        validated_docs_count: docsRes.data?.filter((d) => d.sitter_profile_id === sp.id).length ?? 0,
        available_days: [...new Set(slotsRes.data?.filter((s) => s.sitter_profile_id === sp.id).map((s) => s.day_of_week) ?? [])],
        care_competencies: compsRes.data?.filter((c) => c.sitter_profile_id === sp.id).map((c) => c.care_need_type as CareNeedType) ?? [],
        time_slots: timeSlotsRes.data?.filter((t) => t.sitter_profile_id === sp.id).map((t) => ({
          day_of_week: t.day_of_week,
          time_slot: t.time_slot as TimeSlotType,
        })) ?? [],
        sitter_user_id: profile?.user_id,
        completed_bookings: bookingsRes.data?.filter((b) => b.sitter_profile_id === sp.id).length ?? 0,
        avg_rating: (() => {
          const r = reviewsRes.data?.filter((rv) => rv.sitter_profile_id === sp.id) ?? [];
          if (r.length === 0) return null;
          return Math.round((r.reduce((sum, rv) => sum + rv.rating, 0) / r.length) * 10) / 10;
        })(),
        review_count: reviewsRes.data?.filter((rv) => rv.sitter_profile_id === sp.id).length ?? 0,
      };
    });

    setResults(mapped);
    setLoading(false);
  };

  const toggleSpec = (spec: SpecType) => {
    setSelectedSpecs((prev) => prev.includes(spec) ? prev.filter((s) => s !== spec) : [...prev, spec]);
  };

  const fetchUnlockedContacts = async () => {
    if (!user) return;
    const { data: convos } = await supabase
      .from("conversations")
      .select("sitter_user_id")
      .eq("parent_id", user.id);
    if (convos) {
      setUnlockedSitterUserIds(new Set(convos.map((c) => c.sitter_user_id)));
    }
  };

  const fetchChildCareNeeds = async () => {
    if (!user) return;
    const { data: kids } = await supabase.from("children").select("id").eq("parent_id", user.id);
    if (!kids || kids.length === 0) return;
    const { data: needs } = await supabase
      .from("child_care_needs").select("care_need_type").in("child_id", kids.map((k) => k.id));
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

  // Triple-match scoring
  const calcMatchScore = (sitter: SitterResult): { total: number; qual: number; time: number; loc: number } => {
    const activeNeeds = selectedCareNeeds.length > 0 ? selectedCareNeeds : childCareNeeds;

    // Qualification score (0-1)
    let qualScore = 0;
    if (activeNeeds.length > 0) {
      const matched = sitter.care_competencies.filter((c) => activeNeeds.includes(c)).length;
      qualScore = matched / activeNeeds.length;
    } else if (sitter.care_competencies.length > 0) {
      qualScore = 0.5; // some competencies = baseline
    }

    // Time score (0-1)
    let timeScore = 0;
    if (selectedTimeSlots.length > 0) {
      const matched = selectedTimeSlots.filter((req) =>
        sitter.time_slots.some((s) => s.day_of_week === req.day_of_week && s.time_slot === req.time_slot)
      ).length;
      timeScore = matched / selectedTimeSlots.length;
    } else {
      timeScore = sitter.time_slots.length > 0 ? 0.5 : 0;
    }

    // Location score (0-1)
    let locScore = 0;
    if (searchPlz && sitter.postal_code) {
      const parentGeo = plzCache.get(searchPlz);
      const sitterGeo = plzCache.get(sitter.postal_code);
      if (parentGeo && sitterGeo) {
        const dist = haversineKm(parentGeo.lat, parentGeo.lon, sitterGeo.lat, sitterGeo.lon);
        sitter.distance_km = Math.round(dist);
        const maxDist = Math.max(searchRadius, sitter.max_radius_km);
        if (dist <= maxDist) {
          locScore = 1 - dist / (maxDist * 1.5); // closer = higher
          locScore = Math.max(0, Math.min(1, locScore));
        }
      }
    } else {
      locScore = 0.3; // no location filter = neutral baseline
    }

    // Weighted: Qual 40%, Time 30%, Location 30%
    const hasActiveFilters = activeNeeds.length > 0 || selectedTimeSlots.length > 0 || searchPlz;
    const total = hasActiveFilters
      ? qualScore * 0.4 + timeScore * 0.3 + locScore * 0.3
      : 0;

    return { total: Math.round(total * 100), qual: Math.round(qualScore * 100), time: Math.round(timeScore * 100), loc: Math.round(locScore * 100) };
  };

  // Handle PLZ search - fetch geo on change
  const handlePlzSearch = async (plz: string) => {
    setSearchPlz(plz);
    if (plz.length === 5) {
      const allPlz = [plz, ...results.map((r) => r.postal_code).filter(Boolean) as string[]];
      await fetchPlzGeo(allPlz);
    }
  };

  // Filter & sort
  const filtered = results
    .map((s) => ({ ...s, match_score: calcMatchScore(s).total }))
    .filter((s) => {
      // Location filter
      if (searchPlz && searchPlz.length === 5 && s.postal_code) {
        const parentGeo = plzCache.get(searchPlz);
        const sitterGeo = plzCache.get(s.postal_code);
        if (parentGeo && sitterGeo) {
          const dist = haversineKm(parentGeo.lat, parentGeo.lon, sitterGeo.lat, sitterGeo.lon);
          if (dist > Math.max(searchRadius, s.max_radius_km)) return false;
        }
      }
      if (selectedSpecs.length > 0 && !selectedSpecs.some((spec) => s.specializations.includes(spec))) return false;
      if (selectedCareNeeds.length > 0 && !selectedCareNeeds.some((need) => s.care_competencies.includes(need))) return false;
      if (selectedTimeSlots.length > 0) {
        const hasAnySlot = selectedTimeSlots.some((req) =>
          s.time_slots.some((ts) => ts.day_of_week === req.day_of_week && ts.time_slot === req.time_slot)
        );
        if (!hasAnySlot) return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (a.is_highlighted !== b.is_highlighted) return a.is_highlighted ? -1 : 1;
      if (a.match_score !== b.match_score) return (b.match_score ?? 0) - (a.match_score ?? 0);
      return calcTrustScore(b) - calcTrustScore(a);
    });

  const hasActiveFilters = selectedSpecs.length + selectedTimeSlots.length + selectedCareNeeds.length > 0 || searchPlz.length > 0;
  const activeNeeds = selectedCareNeeds.length > 0 ? selectedCareNeeds : childCareNeeds;

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <div className="pt-24 pb-16">
        <div className="container mx-auto px-4 max-w-5xl">
          <div className="mb-8">
            <h1 className="font-heading text-3xl font-bold text-foreground">Fachkraft finden</h1>
            <p className="text-muted-foreground mt-1">
              Finde die passende Betreuungsperson – gefiltert nach Qualifikation, Zeitfenster und Standort.
            </p>
          </div>

          {/* Search & Filters */}
          <div className="bg-card rounded-xl p-5 border border-border mb-6 space-y-4">
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="flex-1 relative">
                <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  placeholder="PLZ eingeben (z.B. 80331)..."
                  value={searchPlz}
                  onChange={(e) => handlePlzSearch(e.target.value.replace(/\D/g, "").slice(0, 5))}
                  className="pl-10"
                  maxLength={5}
                />
              </div>
              <div className="w-32">
                <Select value={searchRadius.toString()} onValueChange={(v) => setSearchRadius(parseInt(v))}>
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
              <Button
                variant="outline"
                onClick={() => setShowFilters(!showFilters)}
                className="flex items-center gap-2"
              >
                <Filter className="w-4 h-4" />
                Filter
                {(selectedSpecs.length + selectedTimeSlots.length + selectedCareNeeds.length) > 0 && (
                  <span className="ml-1 bg-primary text-primary-foreground text-xs rounded-full w-5 h-5 flex items-center justify-center">
                    {selectedSpecs.length + (selectedTimeSlots.length > 0 ? 1 : 0) + (selectedCareNeeds.length > 0 ? 1 : 0)}
                  </span>
                )}
              </Button>
            </div>

            {showFilters && (
              <div className="pt-3 border-t border-border space-y-4">
                {/* Time Slots */}
                <div>
                  <TimeSlotGrid
                    selected={selectedTimeSlots}
                    onChange={setSelectedTimeSlots}
                    compact
                    title="Gewünschte Zeitfenster"
                  />
                </div>

                {/* Care Need Clusters with subcategories */}
                <div>
                  <Label className="text-sm font-medium text-foreground mb-3 block">Fachgebiete / Bedürfnisse</Label>
                  <div className="space-y-3">
                    {CATEGORY_META.map(({ key, label, icon: Icon }) => {
                      const categoryItems = CARE_NEEDS_CATALOG.filter((c) => c.category === key);
                      const categoryNeeds = categoryItems.map((c) => c.need_type);
                      const matchCount = categoryNeeds.filter((n) => selectedCareNeeds.includes(n)).length;
                      const allSelected = categoryNeeds.every((n) => selectedCareNeeds.includes(n));
                      const isExpanded = expandedCategories.includes(key);
                      return (
                        <div key={key} className="border border-border rounded-lg overflow-hidden">
                          <div className="flex items-center">
                            <button
                              type="button"
                              onClick={() => toggleCareCategory(key)}
                              className={`flex-1 flex items-center gap-1.5 px-3 py-2.5 text-sm font-medium transition-colors ${
                                allSelected
                                  ? "bg-primary text-primary-foreground"
                                  : matchCount > 0
                                  ? "bg-primary/10 text-foreground"
                                  : "hover:bg-muted/50 text-muted-foreground"
                              }`}
                            >
                              <Icon className="w-3.5 h-3.5" />
                              {label}
                              {matchCount > 0 && !allSelected && (
                                <span className="ml-1 text-xs opacity-70">({matchCount}/{categoryNeeds.length})</span>
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => setExpandedCategories((prev) =>
                                prev.includes(key) ? prev.filter((c) => c !== key) : [...prev, key]
                              )}
                              className="px-3 py-2.5 text-muted-foreground hover:text-foreground transition-colors border-l border-border"
                            >
                              <svg className={`w-4 h-4 transition-transform ${isExpanded ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                              </svg>
                            </button>
                          </div>
                          {isExpanded && (
                            <div className="px-3 py-2 border-t border-border bg-muted/30 grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                              {categoryItems.map((item) => (
                                <label
                                  key={item.need_type}
                                  className={`flex items-center gap-2 px-2.5 py-1.5 rounded-md cursor-pointer text-sm transition-colors ${
                                    selectedCareNeeds.includes(item.need_type)
                                      ? "text-foreground font-medium"
                                      : "text-muted-foreground hover:text-foreground"
                                  }`}
                                >
                                  <Checkbox
                                    checked={selectedCareNeeds.includes(item.need_type)}
                                    onCheckedChange={() =>
                                      setSelectedCareNeeds((prev) =>
                                        prev.includes(item.need_type)
                                          ? prev.filter((n) => n !== item.need_type)
                                          : [...prev, item.need_type]
                                      )
                                    }
                                  />
                                  {item.label}
                                </label>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Specializations */}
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

                {hasActiveFilters && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => { setSelectedSpecs([]); setSelectedTimeSlots([]); setSelectedCareNeeds([]); setSearchPlz(""); }}
                    className="text-xs text-muted-foreground"
                  >
                    <X className="w-3 h-3 mr-1" /> Alle Filter zurücksetzen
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
              <p className="text-sm text-muted-foreground">Passe deine Filter an oder erweitere den Suchradius.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {filtered.map((sitter) => {
                const matchInfo = calcMatchScore(sitter);
                const showMatch = matchInfo.total > 0 && hasActiveFilters;
                const isUnlocked = !user || !sitter.sitter_user_id || unlockedSitterUserIds.has(sitter.sitter_user_id);
                // Always show first name, anonymize last name
                const nameParts = sitter.full_name.trim().split(/\s+/);
                const displayName = nameParts.length > 1
                  ? `${nameParts[0]} ${nameParts[nameParts.length - 1].charAt(0)}.`
                  : nameParts[0];

                return (
                  <Link
                    to={`/fachkraft/${sitter.sitter_profile_id}${showMatch ? `?mq=${matchInfo.qual}&mt=${matchInfo.time}&ml=${matchInfo.loc}&ms=${matchInfo.total}` : ''}`}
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
                      <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0 overflow-hidden">
                        {sitter.avatar_url ? (
                          <img src={sitter.avatar_url} alt={displayName} className="w-full h-full object-cover" />
                        ) : (
                          <UserRound className="w-8 h-8 text-primary/60" />
                        )}
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <h3 className="font-heading font-semibold text-foreground text-lg">{displayName}</h3>
                            <div className="flex items-center gap-3 mt-0.5">
                              {sitter.city && (
                                <p className="flex items-center gap-1 text-sm text-muted-foreground">
                                  <MapPin className="w-3.5 h-3.5" />
                                  {sitter.city}
                                </p>
                              )}
                              {sitter.distance_km != null && (
                                <span className="text-xs text-muted-foreground bg-muted px-1.5 py-0.5 rounded">
                                  ~{sitter.distance_km} km
                                </span>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            {showMatch && (
                              <div className={`flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold ${
                                matchInfo.total >= 75
                                  ? "bg-sage/15 text-sage border border-sage/20"
                                  : matchInfo.total >= 40
                                  ? "bg-primary/10 text-primary border border-primary/20"
                                  : "bg-muted text-muted-foreground"
                              }`}>
                                <Target className="w-3 h-3" />
                                {matchInfo.total}% Match
                              </div>
                            )}
                            <TrustScore score={calcTrustScore(sitter)} size="sm" showLabel />
                          </div>
                        </div>

                        {sitter.bio && (
                          <p className="text-sm text-muted-foreground mt-2 line-clamp-2">
                            {isUnlocked ? sitter.bio : `${sitter.bio.slice(0, 60)}…`}
                          </p>
                        )}

                        {!isUnlocked && user && (
                          <p className="text-xs text-primary/70 mt-1 flex items-center gap-1">
                            <Shield className="w-3 h-3" />
                            Kontaktdaten nach Freischaltung sichtbar
                          </p>
                        )}

                        <div className="flex flex-wrap items-center gap-3 mt-3">
                          {sitter.completed_bookings > 0 && (
                            <span className="flex items-center gap-1 text-xs text-muted-foreground">
                              <CalendarDays className="w-3.5 h-3.5" />
                              {sitter.completed_bookings} Einsätze
                            </span>
                          )}
                          {sitter.avg_rating != null && (
                            <span className="flex items-center gap-1 text-xs text-muted-foreground">
                              <StarRating value={Math.round(sitter.avg_rating)} readonly size="sm" />
                              <span className="font-medium text-foreground">{sitter.avg_rating.toFixed(1)}</span>
                              <span>({sitter.review_count})</span>
                            </span>
                          )}
                          {sitter.experience_years != null && sitter.experience_years > 0 && (
                            <span className="flex items-center gap-1 text-xs text-muted-foreground">
                              <Clock className="w-3.5 h-3.5" />
                              {sitter.experience_years} Jahre Erfahrung
                            </span>
                          )}
                          {sitter.hourly_rate != null && (
                            <TooltipProvider>
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <span className="flex items-center gap-1 text-xs text-muted-foreground cursor-help">
                                    <Euro className="w-3.5 h-3.5" />
                                    {(sitter.hourly_rate + 2.5).toFixed(2).replace(".", ",")} €/Std. inkl. Service
                                    <Info className="w-3 h-3 text-muted-foreground/60" />
                                  </span>
                                </TooltipTrigger>
                                <TooltipContent side="top" className="max-w-[240px] text-xs">
                                  Dieser Preis enthält den individuellen Lohn des Sitters ({sitter.hourly_rate.toFixed(2).replace(".", ",")} €) sowie unsere Service-Gebühr (2,50 €) für die Kassen-Abrechnung.
                                </TooltipContent>
                              </Tooltip>
                            </TooltipProvider>
                          )}
                          {sitter.max_radius_km > 0 && (
                            <span className="flex items-center gap-1 text-xs text-muted-foreground">
                              <MapPin className="w-3.5 h-3.5" />
                              {sitter.max_radius_km} km Radius
                            </span>
                          )}
                        </div>

                        {/* Time slot indicators */}
                        {sitter.time_slots.length > 0 && (
                          <div className="flex items-center gap-1.5 mt-3">
                            <Clock className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" />
                            <div className="flex gap-1">
                              {DAYS.map((day) => {
                                const daySlots = sitter.time_slots.filter((s) => s.day_of_week === day.value);
                                const isRequested = selectedTimeSlots.some((s) => s.day_of_week === day.value);
                                const hasMatch = selectedTimeSlots.length > 0 && selectedTimeSlots.some((req) =>
                                  daySlots.some((s) => s.day_of_week === req.day_of_week && s.time_slot === req.time_slot)
                                );
                                return (
                                  <span
                                    key={day.value}
                                    className={`w-6 h-6 rounded text-[10px] font-medium flex items-center justify-center ${
                                      hasMatch
                                        ? "bg-sage/20 text-sage border border-sage/30"
                                        : daySlots.length > 0
                                        ? "bg-primary/10 text-primary"
                                        : "bg-muted/50 text-muted-foreground/40"
                                    }`}
                                    title={daySlots.map((s) => s.time_slot).join(", ")}
                                  >
                                    {day.label}
                                  </span>
                                );
                              })}
                            </div>
                          </div>
                        )}

                        {/* Care competency match badges */}
                        {sitter.care_competencies.length > 0 && (() => {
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
                              const badge = SPECIALIZATION_BADGES[spec];
                              return badge ? (
                                <span key={spec} className="badge-trust text-[11px]">
                                  {(() => { const Icon = badge.icon; return <Icon className="w-3 h-3" />; })()}
                                  {badge.label}
                                </span>
                              ) : null;
                            })}
                          </div>
                        )}
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default SitterSuche;
