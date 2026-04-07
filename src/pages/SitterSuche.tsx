import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import AppShell from "@/components/AppShell";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Search, Languages, CigaretteOff, PawPrint, Filter, MapPin, BadgeCheck, Shield, Sparkles,
} from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { motion, AnimatePresence } from "framer-motion";

const COMMON_LANGUAGES = ["Deutsch", "Englisch", "Französisch", "Spanisch", "Türkisch", "Gebärdensprache", "Leichte Sprache"];

const SitterSearch = () => {
  const navigate = useNavigate();
  const [sitters, setSitters] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedLanguage, setSelectedLanguage] = useState<string>("all");
  const [filterSetting, setFilterSetting] = useState<string>("all");
  const [onlyNonSmokers, setOnlyNonSmokers] = useState(false);
  const [onlyPetFriendly, setOnlyPetFriendly] = useState(false);
  const [maxRate, setMaxRate] = useState<string>("all");
  const [showFilters, setShowFilters] = useState(false);

  useEffect(() => { fetchSitters(); }, [selectedLanguage, filterSetting, onlyNonSmokers, onlyPetFriendly, maxRate]);

  const fetchSitters = async () => {
    setLoading(true);
    try {
      let query = supabase.from("sitter_profiles").select(`*, profiles:profile_id (full_name, avatar_url, city, bio)`);
      if (selectedLanguage !== "all") query = query.contains("languages", [selectedLanguage]);
      if (filterSetting !== "all") query = query.contains("setting_preference", [filterSetting]);
      if (onlyNonSmokers) query = query.eq("is_smoker", false);
      if (onlyPetFriendly) query = query.eq("has_pets", true);
      if (maxRate !== "all") query = query.lte("hourly_rate", parseInt(maxRate));
      const { data, error } = await query;
      if (error) throw error;
      setSitters(data || []);
    } catch (error) {
      console.error("Error fetching sitters:", error);
    } finally {
      setLoading(false);
    }
  };

  const filteredSitters = sitters.filter((sitter) => {
    if (!searchTerm) return true;
    const term = searchTerm.toLowerCase();
    return sitter.profiles?.full_name?.toLowerCase().includes(term) || sitter.profiles?.city?.toLowerCase().includes(term);
  });

  return (
    <AppShell>
      <div className="px-4 pt-4 pb-4 space-y-4">
        {/* Search */}
        <div className="relative">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground w-5 h-5" />
          <Input
            placeholder="Stadt oder Name..."
            className="pl-11 py-6 rounded-2xl text-base"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>

        {/* Filter toggle */}
        <Button
          variant="outline"
          size="sm"
          className="rounded-full text-xs"
          onClick={() => setShowFilters(!showFilters)}
        >
          <Filter className="w-3.5 h-3.5 mr-1.5" />
          Filter {showFilters ? "ausblenden" : "anzeigen"}
        </Button>

        {/* Filters */}
        {showFilters && (
          <div className="flex flex-wrap gap-2">
            <Select value={filterSetting} onValueChange={setFilterSetting}>
              <SelectTrigger className="w-[150px] rounded-full text-xs h-9">
                <SelectValue placeholder="Bereich" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Alle Bereiche</SelectItem>
                <SelectItem value="home">Hausbesuch</SelectItem>
                <SelectItem value="escort">Begleitung</SelectItem>
                <SelectItem value="leisure">Freizeit</SelectItem>
              </SelectContent>
            </Select>
            <Select value={selectedLanguage} onValueChange={setSelectedLanguage}>
              <SelectTrigger className="w-[140px] rounded-full text-xs h-9">
                <SelectValue placeholder="Sprache" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Alle Sprachen</SelectItem>
                {COMMON_LANGUAGES.map((l) => <SelectItem key={l} value={l}>{l}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={maxRate} onValueChange={setMaxRate}>
              <SelectTrigger className="w-[130px] rounded-full text-xs h-9">
                <SelectValue placeholder="Preis" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Jeder Preis</SelectItem>
                <SelectItem value="15">Bis 15€</SelectItem>
                <SelectItem value="25">Bis 25€</SelectItem>
                <SelectItem value="40">Bis 40€</SelectItem>
              </SelectContent>
            </Select>
            <Button
              variant={onlyNonSmokers ? "default" : "outline"}
              size="sm"
              onClick={() => setOnlyNonSmokers(!onlyNonSmokers)}
              className="rounded-full text-xs h-9"
            >
              <CigaretteOff className="w-3.5 h-3.5 mr-1" /> NR
            </Button>
            <Button
              variant={onlyPetFriendly ? "default" : "outline"}
              size="sm"
              onClick={() => setOnlyPetFriendly(!onlyPetFriendly)}
              className="rounded-full text-xs h-9"
            >
              <PawPrint className="w-3.5 h-3.5 mr-1" /> Tiere
            </Button>
          </div>
        )}

        {/* Results */}
        <div className="space-y-4">
          <AnimatePresence>
            {filteredSitters.map((sitter) => {
              const trustScore = 75 + (sitter.is_verified ? 20 : 0);
              return (
                <motion.div
                  layout
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  key={sitter.id}
                  className="bg-card rounded-2xl p-4 border border-border"
                  onClick={() => navigate(`/fachkraft/${sitter.id}`)}
                >
                  <div className="flex items-start gap-3">
                    <div className="w-14 h-14 rounded-2xl overflow-hidden bg-muted flex-shrink-0">
                      <img
                        src={sitter.profiles?.avatar_url || "/placeholder.svg"}
                        alt={sitter.profiles?.full_name}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <h3 className="font-bold text-foreground text-sm truncate">{sitter.profiles?.full_name}</h3>
                        {sitter.is_verified && <BadgeCheck className="w-4 h-4 text-primary flex-shrink-0" fill="currentColor" />}
                      </div>
                      <p className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
                        <MapPin className="w-3 h-3" /> {sitter.profiles?.city || "Ort unbekannt"}
                      </p>
                      <p className="text-xs text-muted-foreground mt-1 line-clamp-1 italic">
                        {sitter.profiles?.bio || "Noch keine Bio..."}
                      </p>
                    </div>
                    <div className="text-right flex-shrink-0">
                      <p className="text-lg font-extrabold text-foreground">{sitter.hourly_rate}€</p>
                      <p className="text-[10px] text-muted-foreground">/Std.</p>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-1.5 mt-3">
                    {sitter.languages?.slice(0, 2).map((lang: string) => (
                      <Badge key={lang} variant="secondary" className="text-[10px] px-2 py-0.5 rounded-lg">
                        {lang}
                      </Badge>
                    ))}
                    {sitter.has_pets && <Badge variant="secondary" className="text-[10px] px-2 py-0.5 rounded-lg">🐾 Tierlieb</Badge>}
                    {!sitter.is_smoker && <Badge variant="secondary" className="text-[10px] px-2 py-0.5 rounded-lg">🚭 NR</Badge>}
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>

        {!loading && filteredSitters.length === 0 && (
          <div className="text-center py-12">
            <Filter className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
            <h3 className="font-bold text-foreground">Keine Sitter gefunden</h3>
            <p className="text-sm text-muted-foreground mt-1">Versuche es mit weniger Filtern.</p>
            <Button
              variant="link"
              onClick={() => { setSearchTerm(""); setSelectedLanguage("all"); setFilterSetting("all"); setOnlyNonSmokers(false); setOnlyPetFriendly(false); setMaxRate("all"); }}
              className="mt-2 text-primary text-sm"
            >
              Filter zurücksetzen
            </Button>
          </div>
        )}
      </div>
    </AppShell>
  );
};

export default SitterSearch;
