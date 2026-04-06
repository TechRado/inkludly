import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import Navbar from "@/components/Navbar";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Search,
  Languages,
  CigaretteOff,
  PawPrint,
  Filter,
  MapPin,
  Star,
  CheckCircle2,
  ShieldCheck,
  Sparkles,
  Home,
  Smile,
} from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import TrustScore from "@/components/TrustScore";
import { motion, AnimatePresence } from "framer-motion";

const COMMON_LANGUAGES = [
  "Deutsch",
  "Englisch",
  "Französisch",
  "Spanisch",
  "Türkisch",
  "Gebärdensprache",
  "Leichte Sprache",
];

const SitterSearch = () => {
  const [sitters, setSitters] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Filter States
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedLanguage, setSelectedLanguage] = useState<string>("all");
  const [filterSetting, setFilterSetting] = useState<string>("all");
  const [onlyNonSmokers, setOnlyNonSmokers] = useState(false);
  const [onlyPetFriendly, setOnlyPetFriendly] = useState(false);
  const [maxRate, setMaxRate] = useState<string>("all");

  useEffect(() => {
    fetchSitters();
  }, [selectedLanguage, filterSetting, onlyNonSmokers, onlyPetFriendly, maxRate]);

  const fetchSitters = async () => {
    setLoading(true);
    try {
      // Da die Typen jetzt synchronisiert sind, brauchen wir kein "as any" mehr!
      let query = supabase.from("sitter_profiles").select(`
          *,
          profiles:profile_id (
            full_name,
            avatar_url,
            city,
            bio
          )
        `);

      if (selectedLanguage !== "all") {
        query = query.contains("languages", [selectedLanguage]);
      }

      if (filterSetting !== "all") {
        query = query.contains("setting_preference", [filterSetting]);
      }

      if (onlyNonSmokers) {
        query = query.eq("is_smoker", false);
      }

      if (onlyPetFriendly) {
        query = query.eq("has_pets", true);
      }

      if (maxRate !== "all") {
        query = query.lte("hourly_rate", parseInt(maxRate));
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

  // Lokaler Filter für die Textsuche (Name & Stadt)
  const filteredSitters = sitters.filter((sitter) => {
    if (!searchTerm) return true;
    const term = searchTerm.toLowerCase();
    const nameMatch = sitter.profiles?.full_name?.toLowerCase().includes(term);
    const cityMatch = sitter.profiles?.city?.toLowerCase().includes(term);
    return nameMatch || cityMatch;
  });

  return (
    <div className="min-h-screen bg-slate-50/50">
      <Navbar />

      <div className="pt-24 pb-12 container mx-auto px-4">
        {/* TITEL & TEXTSUCHE */}
        <div className="max-w-3xl mx-auto text-center mb-10">
          <h1 className="text-4xl font-black text-slate-800 tracking-tight mb-4">Finde die perfekte Unterstützung</h1>
          <div className="relative group">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-rose-400 transition-colors" />
            <Input
              placeholder="Nach Stadt oder Name suchen..."
              className="pl-12 py-7 rounded-[2rem] border-slate-200 shadow-sm focus-visible:ring-rose-500/20 text-lg"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
        </div>

        {/* FILTER BAR */}
        <div className="flex flex-wrap items-center justify-center gap-3 mb-12">
          {/* Einsatzbereich Filter */}
          <Select value={filterSetting} onValueChange={setFilterSetting}>
            <SelectTrigger className="w-[180px] rounded-full bg-white border-slate-200 font-semibold text-slate-600">
              <Sparkles className="w-4 h-4 mr-2 text-rose-500" />
              <SelectValue placeholder="Einsatzbereich" />
            </SelectTrigger>
            <SelectContent className="rounded-2xl">
              <SelectItem value="all">Alle Bereiche</SelectItem>
              <SelectItem value="home">Hausbesuch</SelectItem>
              <SelectItem value="escort">Begleitung</SelectItem>
              <SelectItem value="leisure">Freizeit</SelectItem>
            </SelectContent>
          </Select>

          {/* Sprache */}
          <Select value={selectedLanguage} onValueChange={setSelectedLanguage}>
            <SelectTrigger className="w-[180px] rounded-full bg-white border-slate-200 font-semibold text-slate-600">
              <Languages className="w-4 h-4 mr-2 text-sky-500" />
              <SelectValue placeholder="Sprache" />
            </SelectTrigger>
            <SelectContent className="rounded-2xl">
              <SelectItem value="all">Alle Sprachen</SelectItem>
              {COMMON_LANGUAGES.map((l) => (
                <SelectItem key={l} value={l}>
                  {l}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* Stundensatz */}
          <Select value={maxRate} onValueChange={setMaxRate}>
            <SelectTrigger className="w-[180px] rounded-full bg-white border-slate-200 font-semibold text-slate-600">
              <span className="mr-2 text-emerald-500 font-bold">€</span>
              <SelectValue placeholder="Max. Preis" />
            </SelectTrigger>
            <SelectContent className="rounded-2xl">
              <SelectItem value="all">Beliebiger Preis</SelectItem>
              <SelectItem value="15">Bis 15€ / Std.</SelectItem>
              <SelectItem value="25">Bis 25€ / Std.</SelectItem>
              <SelectItem value="40">Bis 40€ / Std.</SelectItem>
            </SelectContent>
          </Select>

          {/* Toggles */}
          <Button
            variant={onlyNonSmokers ? "default" : "outline"}
            onClick={() => setOnlyNonSmokers(!onlyNonSmokers)}
            className={`rounded-full font-bold transition-all ${onlyNonSmokers ? "bg-slate-800" : "bg-white"}`}
          >
            <CigaretteOff className="w-4 h-4 mr-2" /> Nichtraucher
          </Button>

          <Button
            variant={onlyPetFriendly ? "default" : "outline"}
            onClick={() => setOnlyPetFriendly(!onlyPetFriendly)}
            className={`rounded-full font-bold transition-all ${onlyPetFriendly ? "bg-slate-800" : "bg-white"}`}
          >
            <PawPrint className="w-4 h-4 mr-2" /> Tierlieb
          </Button>
        </div>

        {/* ERGEBNIS-GRID */}
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
          <AnimatePresence>
            {filteredSitters.map((sitter) => {
              // Dummy-Berechnung für den Trust-Score (in einer echten App aus der DB)
              const trustScore = 75 + (sitter.is_verified ? 20 : 0);

              return (
                <motion.div
                  layout
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.9 }}
                  key={sitter.id}
                  className="bg-white rounded-[2.5rem] p-6 border border-slate-100 shadow-[0_10px_40px_rgb(0,0,0,0.03)] hover:shadow-xl transition-all group relative overflow-hidden"
                >
                  {/* Verified Glow Effect */}
                  {sitter.is_verified && (
                    <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-sky-400 via-indigo-400 to-sky-400" />
                  )}

                  <div className="flex items-start justify-between mb-6">
                    <div className="relative">
                      <div className="w-20 h-20 rounded-3xl overflow-hidden shadow-inner ring-4 ring-slate-50">
                        <img
                          src={sitter.profiles?.avatar_url || "/placeholder-avatar.png"}
                          alt={sitter.profiles?.full_name}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      {/* Zeige das blaue Schild, wenn verifiziert */}
                      {sitter.is_verified && (
                        <div className="absolute -bottom-2 -right-2 bg-sky-500 text-white p-1.5 rounded-xl shadow-lg border-2 border-white">
                          <ShieldCheck className="w-4 h-4 fill-current" />
                        </div>
                      )}
                    </div>
                    <div className="text-right">
                      <TrustScore score={trustScore} size="sm" />
                      <p className="text-emerald-600 font-black text-xl mt-2">
                        {sitter.hourly_rate}€<span className="text-xs text-slate-400 font-bold ml-1">/ Std.</span>
                      </p>
                    </div>
                  </div>

                  <h3 className="text-xl font-black text-slate-800 mb-1 flex items-center gap-2">
                    {sitter.profiles?.full_name}
                    {sitter.is_verified && (
                      <CheckCircle2 className="w-5 h-5 text-sky-500 opacity-80" fill="currentColor" />
                    )}
                  </h3>

                  <p className="text-slate-400 text-sm font-bold flex items-center gap-1 mb-4">
                    <MapPin className="w-3.5 h-3.5" /> {sitter.profiles?.city || "Ort unbekannt"}
                  </p>

                  <p className="text-slate-500 text-sm leading-relaxed line-clamp-2 mb-6 italic">
                    "{sitter.profiles?.bio || "Noch keine Bio vorhanden..."}"
                  </p>

                  {/* MATCHING BADGES */}
                  <div className="flex flex-wrap gap-2 pt-4 border-t border-slate-50">
                    {sitter.languages?.slice(0, 2).map((lang: string) => (
                      <Badge
                        key={lang}
                        variant="secondary"
                        className="bg-sky-50 text-sky-600 border-none rounded-lg px-2 py-1 text-[10px] font-bold uppercase tracking-wider"
                      >
                        <Languages className="w-3 h-3 mr-1" /> {lang}
                      </Badge>
                    ))}
                    {sitter.has_pets && (
                      <Badge className="bg-emerald-50 text-emerald-600 border-none rounded-lg px-2 py-1 text-[10px] font-bold uppercase tracking-wider">
                        <PawPrint className="w-3 h-3 mr-1" /> Tierlieb
                      </Badge>
                    )}
                    {!sitter.is_smoker && (
                      <Badge className="bg-orange-50 text-orange-600 border-none rounded-lg px-2 py-1 text-[10px] font-bold uppercase tracking-wider">
                        <CigaretteOff className="w-3 h-3 mr-1" /> Nichtraucher
                      </Badge>
                    )}
                  </div>

                  <Button className="w-full mt-6 py-6 rounded-2xl bg-slate-900 hover:bg-rose-500 text-white font-bold transition-all shadow-lg shadow-slate-200">
                    Profil ansehen
                  </Button>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>

        {/* EMPTY STATE */}
        {!loading && filteredSitters.length === 0 && (
          <div className="text-center py-20">
            <div className="w-20 h-20 bg-slate-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <Filter className="w-10 h-10 text-slate-300" />
            </div>
            <h3 className="text-xl font-bold text-slate-800">Keine Sitter gefunden</h3>
            <p className="text-slate-400 mt-2">Versuche es mit weniger Filtern oder einem anderen Ort.</p>
            <Button
              variant="link"
              onClick={() => {
                setSearchTerm("");
                setSelectedLanguage("all");
                setFilterSetting("all");
                setOnlyNonSmokers(false);
                setOnlyPetFriendly(false);
                setMaxRate("all");
              }}
              className="mt-4 text-rose-500 font-bold"
            >
              Alle Filter zurücksetzen
            </Button>
          </div>
        )}
      </div>
    </div>
  );
};

export default SitterSearch;
