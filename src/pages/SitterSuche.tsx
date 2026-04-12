import { useState, useEffect, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useFavorites } from "@/hooks/useFavorites";
import { useAuth } from "@/hooks/useAuth";
import AppShell from "@/components/AppShell";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Search, Filter, SlidersHorizontal, X, ArrowUpDown } from "lucide-react";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AnimatePresence } from "framer-motion";
import { Skeleton } from "@/components/ui/skeleton";
import SitterSearchFilters, { type SitterFilters, INITIAL_FILTERS } from "@/components/SitterSearchFilters";
import SitterCard from "@/components/SitterCard";

type SortOption = "match" | "price_asc" | "price_desc" | "trust";

const SitterSearch = () => {
  const { isFavorite, toggleFavorite } = useFavorites();
  const { user } = useAuth();
  const [sitters, setSitters] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [filters, setFilters] = useState<SitterFilters>(INITIAL_FILTERS);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [sortBy, setSortBy] = useState<SortOption>("match");

  useEffect(() => {
    fetchSitters();
  }, [filters]);

  const fetchSitters = async () => {
    setLoading(true);
    try {
      let query = supabase
        .from("sitter_profiles")
        .select(`*, profiles:profile_id (full_name, avatar_url, city, bio, postal_code), sitter_care_competencies (care_need_type)`);

      if (filters.settings.length > 0) {
        query = query.overlaps("setting_preference", filters.settings);
      }
      if (filters.nonSmoker) query = query.eq("is_smoker", false);
      if (filters.petFriendly) query = query.eq("has_pets", true);
      if (filters.radius !== "all") {
        query = query.gte("max_radius_km", parseInt(filters.radius));
      }

      const { data, error } = await query;
      if (error) throw error;
      setSitters(data || []);
    } catch (error) {
      console.error("Error fetching sitters:", error);
    } finally {
      setLoading(false);
    }
  };

  const calculateMatchScore = (sitter: any): { score: number; matchedNeeds: string[] } => {
    const competencies: string[] = sitter.sitter_care_competencies?.map((c: any) => c.care_need_type) || [];
    const matchedNeeds: string[] = [];

    if (filters.careNeeds.length === 0 && filters.settings.length === 0) {
      return { score: 0, matchedNeeds: [] };
    }

    let score = 70;

    // Care needs matching (+10 each)
    for (const need of filters.careNeeds) {
      if (competencies.includes(need)) {
        score += 10;
        matchedNeeds.push(need);
      }
    }

    // Setting matching (+5 each)
    const sitterSettings: string[] = sitter.setting_preference || [];
    for (const setting of filters.settings) {
      if (sitterSettings.includes(setting)) {
        score += 5;
      }
    }

    return { score: Math.min(score, 100), matchedNeeds };
  };

  const filteredAndScoredSitters = useMemo(() => {
    let results = sitters;

    // Favorites filter
    if (filters.favoritesOnly) {
      results = results.filter((s) => isFavorite(s.id));
    }

    // Text search
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      results = results.filter(
        (s) =>
          s.profiles?.full_name?.toLowerCase().includes(term) ||
          s.profiles?.city?.toLowerCase().includes(term)
      );
    }

    // Care needs filter: only show sitters that have ALL selected needs
    if (filters.careNeeds.length > 0) {
      results = results.filter((s) => {
        const competencies: string[] = s.sitter_care_competencies?.map((c: any) => c.care_need_type) || [];
        return filters.careNeeds.every((need) => competencies.includes(need));
      });
    }

    // Score
    const scored = results.map((s) => {
      const { score, matchedNeeds } = calculateMatchScore(s);
      const trustScore = 70 + (s.is_verified ? 20 : 0) + (s.experience_years ? Math.min(s.experience_years, 10) : 0);
      return { sitter: s, score, matchedNeeds, trustScore };
    });

    // Sort
    scored.sort((a, b) => {
      switch (sortBy) {
        case "price_asc":
          return (a.sitter.hourly_rate ?? 999) - (b.sitter.hourly_rate ?? 999);
        case "price_desc":
          return (b.sitter.hourly_rate ?? 0) - (a.sitter.hourly_rate ?? 0);
        case "trust":
          return b.trustScore - a.trustScore;
        case "match":
        default:
          return b.score - a.score || (b.sitter.is_verified ? 1 : 0) - (a.sitter.is_verified ? 1 : 0);
      }
    });

    return scored;
  }, [sitters, searchTerm, filters, sortBy, isFavorite]);

  const activeFilterCount =
    (filters.radius !== "all" ? 1 : 0) +
    filters.careNeeds.length +
    filters.settings.length +
    (filters.nonSmoker ? 1 : 0) +
    (filters.petFriendly ? 1 : 0) +
    (filters.favoritesOnly ? 1 : 0);

  const resetFilters = () => setFilters(INITIAL_FILTERS);

  return (
    <AppShell>
      <div className="px-4 pt-4 pb-4">
        {/* Header */}
        <div className="mb-4">
          <h1 className="text-xl font-black text-foreground">Fachkraft finden</h1>
          <p className="text-xs text-muted-foreground mt-0.5">Smart Matching für passende Betreuung</p>
        </div>

        {/* Search + filter toggle */}
        <div className="flex gap-2 mb-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground w-4 h-4" />
            <Input
              placeholder="Stadt oder Name..."
              className="pl-9 rounded-xl text-sm h-10"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          {/* Mobile filter trigger */}
          <div className="lg:hidden">
            <Sheet open={mobileFiltersOpen} onOpenChange={setMobileFiltersOpen}>
              <SheetTrigger asChild>
                <Button variant="outline" size="icon" className="rounded-xl h-10 w-10 relative">
                  <SlidersHorizontal className="w-4 h-4" />
                  {activeFilterCount > 0 && (
                    <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-primary text-primary-foreground text-[10px] flex items-center justify-center font-bold">
                      {activeFilterCount}
                    </span>
                  )}
                </Button>
              </SheetTrigger>
              <SheetContent side="bottom" className="rounded-t-[1.5rem] max-h-[85vh] overflow-y-auto">
                <SheetHeader>
                  <SheetTitle>Filter</SheetTitle>
                </SheetHeader>
                <div className="mt-4">
                  <SitterSearchFilters filters={filters} onChange={setFilters} onReset={resetFilters} showFavoritesFilter={!!user} />
                </div>
                <Button className="w-full mt-6 rounded-xl" onClick={() => setMobileFiltersOpen(false)}>
                  {filteredAndScoredSitters.length} Ergebnisse anzeigen
                </Button>
              </SheetContent>
            </Sheet>
          </div>
        </div>

        {/* Desktop layout */}
        <div className="lg:grid lg:grid-cols-4 lg:gap-6">
          {/* Desktop sidebar */}
          <div className="hidden lg:block lg:col-span-1">
            <div className="bg-card rounded-[1.5rem] border border-border p-4 shadow-sm sticky top-4">
              <SitterSearchFilters filters={filters} onChange={setFilters} onReset={resetFilters} showFavoritesFilter={!!user} />
            </div>
          </div>

          {/* Results */}
          <div className="lg:col-span-3 space-y-3">
            {/* Result count */}
            <div className="flex items-center justify-between flex-wrap gap-2">
              <p className="text-xs text-muted-foreground">
                {loading ? "Suche..." : `${filteredAndScoredSitters.length} Fachkräfte gefunden`}
              </p>
              <div className="flex items-center gap-2">
                <Select value={sortBy} onValueChange={(v) => setSortBy(v as SortOption)}>
                  <SelectTrigger className="h-7 text-xs rounded-lg w-auto gap-1 border-border px-2">
                    <ArrowUpDown className="w-3 h-3 text-muted-foreground" />
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="match">Match-Score</SelectItem>
                    <SelectItem value="trust">Trust-Score</SelectItem>
                    <SelectItem value="price_asc">Preis ↑</SelectItem>
                    <SelectItem value="price_desc">Preis ↓</SelectItem>
                  </SelectContent>
                </Select>
                {activeFilterCount > 0 && (
                  <Button variant="ghost" size="sm" onClick={resetFilters} className="text-xs h-7 px-2 text-muted-foreground">
                    <X className="w-3 h-3 mr-1" /> Filter löschen
                  </Button>
                )}
              </div>
            </div>

            {/* Loading skeleton */}
            {loading && (
              <div className="space-y-3">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="bg-card rounded-[1.5rem] p-4 border border-border space-y-3">
                    <div className="flex gap-3">
                      <Skeleton className="w-16 h-16 rounded-2xl" />
                      <div className="flex-1 space-y-2">
                        <Skeleton className="h-4 w-32" />
                        <Skeleton className="h-3 w-20" />
                        <Skeleton className="h-3 w-24" />
                      </div>
                    </div>
                    <Skeleton className="h-8 w-full rounded-xl" />
                  </div>
                ))}
              </div>
            )}

            {/* Results */}
            {!loading && (
              <AnimatePresence>
                {filteredAndScoredSitters.map(({ sitter, score, matchedNeeds }) => (
                  <SitterCard
                    key={sitter.id}
                    sitter={sitter}
                    matchScore={score}
                    matchedNeeds={matchedNeeds}
                    isFavorite={isFavorite(sitter.id)}
                    onToggleFavorite={toggleFavorite}
                  />
                ))}
              </AnimatePresence>
            )}

            {/* Empty state */}
            {!loading && filteredAndScoredSitters.length === 0 && (
              <div className="text-center py-16">
                <Filter className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
                <h3 className="font-bold text-foreground">Keine Fachkräfte gefunden</h3>
                <p className="text-sm text-muted-foreground mt-1">Versuche es mit weniger Filtern.</p>
                <Button variant="link" onClick={resetFilters} className="mt-2 text-primary text-sm">
                  Filter zurücksetzen
                </Button>
              </div>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
};

export default SitterSearch;
