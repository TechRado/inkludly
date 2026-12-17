import { useState, useMemo, useEffect } from "react";
import { useFavorites } from "@/hooks/useFavorites";
import { useAuth } from "@/hooks/useAuth";
import { useChildMatching } from "@/hooks/useChildMatching";
import AppShell from "@/components/AppShell";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Search, Filter, SlidersHorizontal, X, ArrowUpDown, Sparkles, AlertTriangle, RotateCw, Users, MapPin } from "lucide-react";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AnimatePresence, motion } from "framer-motion";
import { Skeleton } from "@/components/ui/skeleton";
import SitterSearchFilters, { type SitterFilters, INITIAL_FILTERS } from "@/components/SitterSearchFilters";
import SitterCard from "@/components/SitterCard";
import { verificationRankingPoints } from "@/lib/fuehrungszeugnisSighting";
import {
  SEARCH_EMPTY_TEXT,
  SEARCH_ERROR_TEXT,
  SEARCH_MISSING_PLZ_LINK,
  SEARCH_MISSING_PLZ_TEXT,
  SEARCH_MISSING_PLZ_TITLE,
  SEARCH_RETRY_LABEL,
  SEARCH_PAGE_SIZE,
  SEARCH_SHOW_MORE_LABEL,
  withinRadiusFilter,
} from "@/lib/sitterSearch";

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
    childrenError,
    reloadChildren,
    searchStatus,
    retrySearch,
  } = useChildMatching();

  const [searchTerm, setSearchTerm] = useState("");
  const [filters, setFilters] = useState<SitterFilters>(INITIAL_FILTERS);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [sortBy, setSortBy] = useState<SortOption>("match");
  const [visibleCount, setVisibleCount] = useState(SEARCH_PAGE_SIZE);

  // Neue Auswahl, neue Filter: wieder mit den ersten 5 beginnen.
  useEffect(() => {
    setVisibleCount(SEARCH_PAGE_SIZE);
  }, [selectedChildId, searchTerm, filters, sortBy]);

  const selectedChild = children.find((c) => c.id === selectedChildId);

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

    if (filters.radius !== "all") {
      results = results.filter((m) => withinRadiusFilter(m.distanceKm, filters.radius));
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

    const sorted = [...results];
    sorted.sort((a, b) => {
      switch (sortBy) {
        case "price_asc":
          return (a.sitter.hourly_rate ?? 999) - (b.sitter.hourly_rate ?? 999);
        case "price_desc":
          return (b.sitter.hourly_rate ?? 0) - (a.sitter.hourly_rate ?? 0);
        case "trust": {
          const tA =
            (verificationRankingPoints(a.sitter)) +
            Math.min((a.sitter.experience_years || 0) * 5, 30) +
            (a.sitter.hourly_rate ? 10 : 0) +
            (a.sitter.has_pets !== null ? 5 : 0) +
            (a.sitter.is_smoker === false ? 5 : 0);
          const tB =
            (verificationRankingPoints(b.sitter)) +
            Math.min((b.sitter.experience_years || 0) * 5, 30) +
            (b.sitter.hourly_rate ? 10 : 0) +
            (b.sitter.has_pets !== null ? 5 : 0) +
            (b.sitter.is_smoker === false ? 5 : 0);
          return tB - tA;
        }
        case "match":
        default:
          // Reihenfolge vom Server (stabile Sortierung).
          return 0;
      }
    });

    return sorted;
  }, [matchedSitters, searchTerm, filters, sortBy, isFavorite, childrenLoaded]);

  const visibleSitters = displaySitters.slice(0, visibleCount);
  const hasMore = displaySitters.length > visibleCount;
  const searchOk = searchStatus === "ok";
  const noMatchesNearby = searchOk && matchedSitters.length === 0;

  const activeFilterCount =
    (filters.radius !== "all" ? 1 : 0) +
    filters.careNeeds.length +
    filters.settings.length +
    (filters.nonSmoker ? 1 : 0) +
    (filters.petFriendly ? 1 : 0) +
    (filters.favoritesOnly ? 1 : 0);

  const resetFilters = () => setFilters(INITIAL_FILTERS);

  return (
    <AppShell bgClassName="bg-[#FBF9F3]">
      <div className="px-4 pt-4 pb-8">
        {/* Matching header — Eltern mit Kind-Profil */}
        {isParentWithChildren && (
          <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} className="mb-4 space-y-3">
            <div className="bg-gradient-to-br from-emerald-50 via-emerald-50/30 to-transparent rounded-2xl p-4 border border-emerald-100">
              <div className="flex items-start gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-emerald-100 flex items-center justify-center flex-shrink-0 mt-0.5">
                  <Sparkles className="w-4 h-4 text-emerald-600" />
                </div>
                <div>
                  <h1 className="text-base font-bold text-slate-800 leading-tight">
                    Passende Fachkräfte für {selectedChild?.first_name || "euer Kind"}
                  </h1>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                    Ihr seht nur Fachkräfte bis 50 km von euch. Sie haben alle Bedürfnisse eures Kindes als Erfahrung
                    angegeben.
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
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${
                        child.id === selectedChildId
                          ? "bg-emerald-500 text-white shadow-sm"
                          : "bg-white/70 text-slate-500 hover:bg-white border border-slate-200"
                      }`}
                    >
                      {child.first_name}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Warning: Kind ohne Diagnosen */}
            {selectedChild && selectedChild.care_needs.length === 0 && (
              <motion.div
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-amber-50 border border-amber-200 rounded-2xl p-3 flex items-start gap-2.5"
              >
                <span className="text-amber-500 text-base mt-0.5">⚠️</span>
                <div>
                  <p className="text-xs font-bold text-amber-800">
                    Keine Bedürfnisse für {selectedChild.first_name} hinterlegt
                  </p>
                  <p className="text-xs text-amber-700 mt-0.5 leading-relaxed">
                    Vervollständige das Profil, damit wir passendere Fachkräfte empfehlen können.
                  </p>
                  <a
                    href="/eltern/profil"
                    className="text-xs font-bold text-amber-800 hover:underline mt-1 inline-block"
                  >
                    Profil bearbeiten →
                  </a>
                </div>
              </motion.div>
            )}
          </motion.div>
        )}

        {/* Fallback header — kein Kind-Profil */}
        {!isParentWithChildren && !childrenLoaded && (
          <div className="mb-4">
            <h1 className="text-xl font-bold text-slate-800">Fachkraft finden</h1>
            <p className="text-xs text-slate-500 mt-0.5">Smart Matching für passende Betreuung</p>
          </div>
        )}

        {!isParentWithChildren && childrenLoaded && !childrenError && (
          <div className="mb-4 space-y-3">
            <div>
              <h1 className="text-xl font-bold text-slate-800">Fachkraft finden</h1>
              <p className="text-xs text-slate-500 mt-0.5">Smart Matching für passende Betreuung</p>
            </div>
            <div className="p-4 bg-amber-50 border-2 border-amber-200 rounded-2xl flex items-start gap-3">
              <span className="text-xl shrink-0">👶</span>
              <div>
                <p className="text-sm font-bold text-amber-800">Kein Kind-Profil gefunden</p>
                <p className="text-xs text-amber-700 mt-1 leading-relaxed">
                  Lege erst ein Kind-Profil mit Diagnosen an — dann findet unsere KI automatisch die passendsten
                  Fachkräfte.
                </p>
                <a
                  href="/eltern/profil"
                  className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-amber-800 underline"
                >
                  Kind-Profil anlegen →
                </a>
              </div>
            </div>
          </div>
        )}

        {/* Suche + Filter-Toggle */}
        <div className="flex gap-2 mb-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 w-4 h-4" />
            <Input
              placeholder="Stadt oder Name..."
              className="pl-9 rounded-xl text-sm h-10 border-slate-200"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          {childrenLoaded && (
            <div className="lg:hidden">
              <Sheet open={mobileFiltersOpen} onOpenChange={setMobileFiltersOpen}>
                <SheetTrigger asChild>
                  <Button variant="outline" size="icon" className="rounded-xl h-10 w-10 relative border-slate-200">
                    <SlidersHorizontal className="w-4 h-4" />
                    {activeFilterCount > 0 && (
                      <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-emerald-500 text-white text-xs flex items-center justify-center font-bold">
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
                  <Button
                    className="w-full mt-6 rounded-xl bg-emerald-600 hover:bg-emerald-700"
                    onClick={() => setMobileFiltersOpen(false)}
                  >
                    {displaySitters.length} Ergebnisse anzeigen
                  </Button>
                </SheetContent>
              </Sheet>
            </div>
          )}
        </div>

        {/* Desktop Layout */}
        <div className="lg:grid lg:grid-cols-4 lg:gap-6">
          {/* Desktop Filter Sidebar */}
          {childrenLoaded && (
            <div className="hidden lg:block lg:col-span-1">
              <div className="bg-white rounded-2xl border border-slate-100 p-4 shadow-sm sticky top-4">
                <SitterSearchFilters
                  filters={filters}
                  onChange={setFilters}
                  onReset={resetFilters}
                  showFavoritesFilter={!!user}
                />
              </div>
            </div>
          )}

          {/* Ergebnisse */}
          <div className="lg:col-span-3 space-y-3">
            {/* Sort + Filter-Reset Zeile */}
            {childrenLoaded && (
              <div className="flex items-center justify-between flex-wrap gap-2">
                <p className="text-xs text-slate-500 font-medium">
                  {matchLoading ? "Matching läuft..." : `${displaySitters.length} Fachkräfte gefunden`}
                </p>
                <div className="flex items-center gap-2">
                  <Select value={sortBy} onValueChange={(v) => setSortBy(v as SortOption)}>
                    <SelectTrigger className="h-7 text-xs rounded-lg w-auto gap-1 border-slate-200 px-2">
                      <ArrowUpDown className="w-3 h-3 text-slate-500" />
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="match">Passend</SelectItem>
                      <SelectItem value="trust">Vertrauen</SelectItem>
                      <SelectItem value="price_asc">Preis ↑</SelectItem>
                      <SelectItem value="price_desc">Preis ↓</SelectItem>
                    </SelectContent>
                  </Select>
                  {activeFilterCount > 0 && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={resetFilters}
                      className="text-xs h-7 px-2 text-slate-500 hover:text-slate-600"
                    >
                      <X className="w-3 h-3 mr-1" /> Filter löschen
                    </Button>
                  )}
                </div>
              </div>
            )}

            {/* Fehler beim Laden der Kinddaten */}
            {childrenError && (
              <motion.div
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                role="alert"
                className="flex items-start gap-3 p-4 bg-rose-50 border border-rose-200 rounded-2xl"
              >
                <div className="w-9 h-9 rounded-xl bg-rose-100 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-4 h-4 text-rose-600" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-rose-800">Kinddaten konnten nicht geladen werden</p>
                  <p className="text-xs text-rose-700 mt-1 leading-relaxed">
                    Bitte prüfe deine Internetverbindung und versuche es erneut. Solange werden keine passenden
                    Fachkräfte angezeigt.
                  </p>
                  <Button
                    size="sm"
                    onClick={reloadChildren}
                    className="mt-3 h-8 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs"
                  >
                    <RotateCw className="w-3.5 h-3.5 mr-1.5" /> Erneut laden
                  </Button>
                </div>
              </motion.div>
            )}

            {/* Loading Skeletons */}
            {!childrenError && (!childrenLoaded || matchLoading) && (
              <div className="space-y-3">
                {!childrenLoaded && (
                  <motion.div
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="flex items-center gap-2.5 px-3.5 py-2.5 bg-sky-50 border border-sky-100 rounded-2xl"
                    role="status"
                    aria-live="polite"
                  >
                    <span className="w-3.5 h-3.5 border-2 border-sky-400 border-t-transparent rounded-full animate-spin shrink-0" />
                    <p className="text-xs font-bold text-sky-700">Laden der Kinddaten…</p>
                  </motion.div>
                )}
                {[1, 2, 3].map((i) => (
                  <div key={i} className="bg-white rounded-2xl p-4 border border-slate-100 space-y-3">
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

            {/* Demo-Hinweis: nur wenn Demo-Sitter in den Ergebnissen */}
            {childrenLoaded && !matchLoading && displaySitters.some(({ sitter }) =>
              sitter.profiles?.full_name?.startsWith("[DEMO]")
            ) && (
              <div className="bg-amber-50 border border-amber-200 rounded-2xl p-3 flex items-start gap-2.5 mb-3">
                <span className="text-amber-500 text-base mt-0.5">🧪</span>
                <div>
                  <p className="text-xs font-bold text-amber-800">
                    Demo-Profile in den Ergebnissen
                  </p>
                  <p className="text-xs text-amber-700 mt-0.5 leading-relaxed">
                    Karten mit dem Präfix <strong>[DEMO]</strong> sind reine Test-Profile zur Erkundung der Suche &amp; Filter. Sie sind keine echten Personen und nehmen keine Anfragen entgegen.
                  </p>
                </div>
              </div>
            )}

            {/* Sitter Cards */}
            {childrenLoaded && !matchLoading && (
              <AnimatePresence>
                {visibleSitters.map(
                  ({ sitter, matchedNeeds, distanceKm, languageMatch }, index) => (
                    <motion.div
                      key={sitter.id}
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      transition={{ duration: 0.3, delay: index * 0.05 }}
                    >
                      <SitterCard
                        sitter={sitter}
                        matchedNeeds={matchedNeeds}
                        distanceKm={distanceKm}
                        isFavorite={isFavorite(sitter.id)}
                        onToggleFavorite={toggleFavorite}
                        languageMatch={languageMatch}
                      />
                    </motion.div>
                  ),
                )}
              </AnimatePresence>
            )}

            {/* Weitere 5 */}
            {childrenLoaded && !matchLoading && hasMore && (
              <Button
                variant="outline"
                onClick={() => setVisibleCount((n) => n + SEARCH_PAGE_SIZE)}
                className="w-full rounded-xl text-sm h-10 border-slate-200"
              >
                {SEARCH_SHOW_MORE_LABEL}
              </Button>
            )}

            {/* Eltern ohne PLZ oder PLZ ohne Geodaten */}
            {childrenLoaded && !matchLoading && !childrenError && searchStatus === "missing_plz" && (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                role="status"
                className="flex items-start gap-3 p-4 bg-amber-50 border border-amber-200 rounded-2xl"
              >
                <div className="w-9 h-9 rounded-xl bg-amber-100 flex items-center justify-center shrink-0">
                  <MapPin className="w-4 h-4 text-amber-700" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-amber-800">{SEARCH_MISSING_PLZ_TITLE}</p>
                  <p className="text-xs text-amber-700 mt-1 leading-relaxed">{SEARCH_MISSING_PLZ_TEXT}</p>
                  <a
                    href="/eltern/profil"
                    className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-amber-800 underline"
                  >
                    {SEARCH_MISSING_PLZ_LINK} →
                  </a>
                </div>
              </motion.div>
            )}

            {/* Fehler bei Geodaten oder Suche */}
            {childrenLoaded && !matchLoading && !childrenError && searchStatus === "error" && (
              <motion.div
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                role="alert"
                className="flex items-start gap-3 p-4 bg-rose-50 border border-rose-200 rounded-2xl"
              >
                <div className="w-9 h-9 rounded-xl bg-rose-100 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-4 h-4 text-rose-600" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-rose-800">{SEARCH_ERROR_TEXT}</p>
                  <Button
                    size="sm"
                    onClick={retrySearch}
                    className="mt-3 h-8 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs"
                  >
                    <RotateCw className="w-3.5 h-3.5 mr-1.5" /> {SEARCH_RETRY_LABEL}
                  </Button>
                </div>
              </motion.div>
            )}

            {/* Leer: der Server hat niemanden in der Nähe gefunden */}
            {childrenLoaded && !matchLoading && !childrenError && noMatchesNearby && (
              <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="text-center py-16">
                <div className="w-14 h-14 rounded-full bg-slate-100 flex items-center justify-center mx-auto mb-3">
                  <Users className="w-6 h-6 text-slate-600" />
                </div>
                <p className="text-sm text-slate-600 max-w-sm mx-auto leading-relaxed">{SEARCH_EMPTY_TEXT}</p>
              </motion.div>
            )}

            {/* Leer nach eigenen Filtern */}
            {childrenLoaded && !matchLoading && !noMatchesNearby && displaySitters.length === 0 && (
              <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="text-center py-16">
                <div className="w-14 h-14 rounded-full bg-slate-100 flex items-center justify-center mx-auto mb-3">
                  <Filter className="w-6 h-6 text-slate-600" />
                </div>
                <h3 className="font-bold text-slate-700">Keine Fachkräfte gefunden</h3>
                <p className="text-sm text-slate-500 mt-1">Versuche es mit weniger Filtern.</p>
                <Button variant="link" onClick={resetFilters} className="mt-2 text-emerald-600 text-sm font-bold">
                  Filter zurücksetzen
                </Button>
              </motion.div>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
};

export default SitterSearch;
