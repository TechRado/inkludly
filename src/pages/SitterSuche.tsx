import { useState, useMemo } from "react";
import { useFavorites } from "@/hooks/useFavorites";
import { useAuth } from "@/hooks/useAuth";
import { useChildMatching } from "@/hooks/useChildMatching";
import AppShell from "@/components/AppShell";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Search, Filter, SlidersHorizontal, X, ArrowUpDown, Sparkles } from "lucide-react";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AnimatePresence, motion } from "framer-motion";
import { Skeleton } from "@/components/ui/skeleton";
import SitterSearchFilters, { type SitterFilters, INITIAL_FILTERS } from "@/components/SitterSearchFilters";
import SitterCard from "@/components/SitterCard";

type SortOption = "match" | "price_asc" | "price_desc" | "trust";

const SitterSearch = () => {
  const { isFavorite, toggleFavorite } = useFavorites();
  const { user } = useAuth();
  const {
    children,
    selectedChildId,
    setSelectedChildId,
    matchedSitters,
    loading: matchLoading,
    isParentWithChildren,
    childrenLoaded,
  } = useChildMatching();

  const [searchTerm, setSearchTerm] = useState("");
  const [filters, setFilters] = useState<SitterFilters>(INITIAL_FILTERS);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [sortBy, setSortBy] = useState<SortOption>("match");

  const selectedChild = children.find((c) => c.id === selectedChildId);

  // Apply text search + filters on top of matched sitters
  const displaySitters = useMemo(() => {
    if (!childrenLoaded) return [];
    let results = matchedSitters;

    if (filters.favoritesOnly) {
      results = results.filter((m) => isFavorite(m.sitter.id));
    }

    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      results = results.filter(
        (m) =>
          m.sitter.profiles?.full_name?.toLowerCase().includes(term) ||
          m.sitter.profiles?.city?.toLowerCase().includes(term),
      );
    }

    if (filters.careNeeds.length > 0) {
      results = results.filter((m) => {
        const competencies: string[] = m.sitter.sitter_care_competencies?.map((c: any) => c.care_need_type) || [];
        return filters.careNeeds.every((need) => competencies.includes(need));
      });
    }

    if (filters.settings.length > 0) {
      results = results.filter((m) => {
        const prefs: string[] = m.sitter.setting_preference || [];
        return filters.settings.some((s) => prefs.includes(s));
      });
    }

    if (filters.nonSmoker) {
      results = results.filter((m) => !m.sitter.is_smoker);
    }
    if (filters.petFriendly) {
      results = results.filter((m) => m.sitter.has_pets);
    }

    // Sort
    const sorted = [...results];
    sorted.sort((a, b) => {
      switch (sortBy) {
        case "price_asc":
          return (a.sitter.hourly_rate ?? 999) - (b.sitter.hourly_rate ?? 999);
        case "price_desc":
          return (b.sitter.hourly_rate ?? 0) - (a.sitter.hourly_rate ?? 0);
        case "trust": {
          const tA =
            (a.sitter.is_verified ? 50 : 0) +
            Math.min((a.sitter.experience_years || 0) * 5, 30) +
            (a.sitter.hourly_rate ? 10 : 0) +
            (a.sitter.has_pets !== null ? 5 : 0) +
            (a.sitter.is_smoker === false ? 5 : 0);
          const tB =
            (b.sitter.is_verified ? 50 : 0) +
            Math.min((b.sitter.experience_years || 0) * 5, 30) +
            (b.sitter.hourly_rate ? 10 : 0) +
            (b.sitter.has_pets !== null ? 5 : 0) +
            (b.sitter.is_smoker === false ? 5 : 0);
          return tB - tA;
        }
        case "match":
        default:
          if (b.score !== a.score) return b.score - a.score;
          return (b.sitter.experience_years || 0) - (a.sitter.experience_years || 0);
      }
    });

    return sorted;
  }, [matchedSitters, searchTerm, filters, sortBy, isFavorite, childrenLoaded]);

  const activeFilterCount =
    (filters.radius !== "all" ? 1 : 0) +
    filters.careNeeds.length +
    filters.settings.length +
    (filters.nonSmoker ? 1 : 0) +
    (filters.petFriendly ? 1 : 0) +
    (filters.favoritesOnly ? 1 : 0);

  const resetFilters = () => setFilters(INITIAL_FILTERS);

  return (
    <AppShell bgClassName="bg-gradient-to-br from-sky-50 via-white to-emerald-50">
      <div className="px-4 pt-4 pb-4">
        {/* Matching header for parents with children */}
        {isParentWithChildren && (
          <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} className="mb-4 space-y-3">
            <div className="bg-gradient-to-br from-primary/10 via-primary/5 to-transparent rounded-2xl p-4 border border-primary/15">
              <div className="flex items-start gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-primary/15 flex items-center justify-center flex-shrink-0 mt-0.5">
                  <Sparkles className="w-4 h-4 text-primary" />
                </div>
                <div>
                  <h1 className="text-base font-bold text-foreground leading-tight">
                    Passende Fachkräfte für {selectedChild?.first_name || "dein Kind"}
                  </h1>
                  <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                    Unsere KI hat automatisch die Fachkräfte gefunden, die am besten zu den Bedürfnissen deines Kindes
                    passen!
                  </p>
                </div>
              </div>

              {/* Child selector chips */}
              {children.length > 1 && (
                <div className="flex gap-2 mt-3 overflow-x-auto pb-1">
                  {children.map((child) => (
                    <button
                      key={child.id}
                      onClick={() => setSelectedChildId(child.id)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
                        child.id === selectedChildId
                          ? "bg-primary text-primary-foreground shadow-sm"
                          : "bg-white/70 text-muted-foreground hover:bg-white border border-border"
                      }`}
                    >
                      {child.first_name}
                    </button>
                  ))}
                </div>
              )}

              <div className="mt-3 flex items-start gap-2 p-2.5 bg-white/60 rounded-xl border border-primary/10">
                <Sparkles className="w-3.5 h-3.5 text-primary shrink-0 mt-0.5" />
                <p className="text-[10px] text-muted-foreground leading-snug">
                  <strong className="text-foreground">100% Match</strong>{" "}
                  = Fachkraft deckt alle Bedürfnisse deines Kindes ab und ist in deiner Nähe.
                  Teilmatches werden ebenfalls angezeigt.
                </p>
              </div>
            </div>

            {/* Hint when selected child has no care needs */}
            {selectedChild && selectedChild.care_needs.length === 0 && (
              <motion.div
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-amber-50 border border-amber-200 rounded-2xl p-3 flex items-start gap-2.5"
              >
                <span className="text-amber-500 text-base mt-0.5">⚠️</span>
                <div>
                  <p className="text-xs font-semibold text-amber-800">
                    Keine Bedürfnisse für {selectedChild.first_name} hinterlegt
                  </p>
                  <p className="text-xs text-amber-700 mt-0.5 leading-relaxed">
                    Vervollständige das Profil, damit wir passendere Fachkräfte empfehlen können.
                  </p>
                  <a
                    href="/eltern/profil"
                    className="text-xs font-semibold text-primary hover:underline mt-1 inline-block"
                  >
                    Profil bearbeiten →
                  </a>
                </div>
              </motion.div>
            )}
          </motion.div>
        )}

        {/* Fallback header */}
        {!isParentWithChildren && childrenLoaded && (
          <div className="mb-4 space-y-3">
            <div>
              <h1 className="text-xl font-black text-foreground">Fachkraft finden</h1>
              <p className="text-xs text-muted-foreground mt-0.5">Smart Matching für passende Betreuung</p>
            </div>
            <div className="p-4 bg-amber-50 border-2 border-amber-200 rounded-2xl flex items-start gap-3">
              <span className="text-xl shrink-0">👶</span>
              <div>
                <p className="text-sm font-black text-amber-800">Kein Kind-Profil gefunden</p>
                <p className="text-xs text-amber-700 mt-1 leading-relaxed">
                  Lege erst ein Kind-Profil mit Diagnosen an — dann findet unsere KI automatisch die passendsten Fachkräfte.
                </p>
                <a
                  href="/eltern/profil"
                  className="mt-2 inline-flex items-center gap-1 text-xs font-black text-amber-800 underline"
                >
                  Kind-Profil anlegen →
                </a>
              </div>
            </div>
          </div>
        )}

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
                  <SitterSearchFilters
                    filters={filters}
                    onChange={setFilters}
                    onReset={resetFilters}
                    showFavoritesFilter={!!user}
                  />
                </div>
                <Button className="w-full mt-6 rounded-xl" onClick={() => setMobileFiltersOpen(false)}>
                  {displaySitters.length} Ergebnisse anzeigen
                </Button>
              </SheetContent>
            </Sheet>
          </div>
        </div>

        {/* Desktop layout */}
        <div className="lg:grid lg:grid-cols-4 lg:gap-6">
          <div className="hidden lg:block lg:col-span-1">
            <div className="bg-card rounded-[1.5rem] border border-border p-4 shadow-sm sticky top-4">
              <SitterSearchFilters
                filters={filters}
                onChange={setFilters}
                onReset={resetFilters}
                showFavoritesFilter={!!user}
              />
            </div>
          </div>

          <div className="lg:col-span-3 space-y-3">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <p className="text-xs text-muted-foreground">
                {!childrenLoaded || matchLoading ? "Matching läuft..." : `${displaySitters.length} Fachkräfte gefunden`}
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
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={resetFilters}
                    className="text-xs h-7 px-2 text-muted-foreground"
                  >
                    <X className="w-3 h-3 mr-1" /> Filter löschen
                  </Button>
                )}
              </div>
            </div>

            {(!childrenLoaded || matchLoading) && (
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

            {childrenLoaded && !matchLoading && (
              <AnimatePresence>
                {displaySitters.map(
                  ({ sitter, score, matchedNeeds, isFullMatch, radiusOk, skillsOk, languageMatch }) => (
                    <SitterCard
                      key={sitter.id}
                      sitter={sitter}
                      matchScore={score}
                      matchedNeeds={matchedNeeds}
                      isFullMatch={isFullMatch}
                      radiusOk={radiusOk}
                      skillsOk={skillsOk}
                      isFavorite={isFavorite(sitter.id)}
                      onToggleFavorite={toggleFavorite}
                      languageMatch={languageMatch}
                    />
                  ),
                )}
              </AnimatePresence>
            )}

            {childrenLoaded && !matchLoading && displaySitters.length === 0 && (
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
