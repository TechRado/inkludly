import { useNavigate } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { MapPin, Shield, CheckCircle2, Heart, GraduationCap, Wrench } from "lucide-react";
import VerifiedBadge from "@/components/VerifiedBadge";
import { QUALIFICATION_LABELS, SPECIAL_SKILL_LABELS } from "@/lib/matchingCatalog";
import { motion } from "framer-motion";

interface SitterCardProps {
  sitter: any;
  matchScore: number;
  matchedNeeds: string[];
  matchedQualifications?: string[];
  matchedSkills?: string[];
  isFavorite?: boolean;
  onToggleFavorite?: (sitterProfileId: string) => void;
  showFavorite?: boolean;
}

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

function getMatchColor(score: number) {
  if (score >= 90) return "bg-emerald-500 text-white";
  if (score >= 75) return "bg-sky-500 text-white";
  if (score >= 50) return "bg-amber-500 text-white";
  return "bg-muted text-muted-foreground";
}

export default function SitterCard({ sitter, matchScore, matchedNeeds, matchedQualifications = [], matchedSkills = [], isFavorite = false, onToggleFavorite, showFavorite = true }: SitterCardProps) {
  const navigate = useNavigate();
  const trustScore = 70 + (sitter.is_verified ? 20 : 0) + (sitter.experience_years ? Math.min(sitter.experience_years, 10) : 0);
  const competencies: string[] = sitter.sitter_care_competencies?.map((c: any) => c.care_need_type) || [];
  const hasMatchReasons = matchedQualifications.length > 0 || matchedNeeds.length > 0 || matchedSkills.length > 0;

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      className="bg-card rounded-[1.5rem] p-4 border border-border shadow-sm hover:shadow-md transition-shadow relative"
    >
      {/* Favorite heart */}
      {showFavorite && onToggleFavorite && (
        <button
          onClick={(e) => { e.stopPropagation(); onToggleFavorite(sitter.id); }}
          className="absolute top-3 left-3 w-8 h-8 rounded-full bg-white/90 shadow-sm flex items-center justify-center hover:scale-110 transition-transform z-10"
        >
          <Heart
            className={`w-4 h-4 transition-colors ${isFavorite ? "fill-rose-500 text-rose-500" : "text-slate-300"}`}
          />
        </button>
      )}

      {/* Match badge */}
      {matchScore > 0 && (
        <div className={`absolute top-3 right-3 px-2.5 py-1 rounded-xl text-[11px] font-bold ${getMatchColor(matchScore)}`}>
          {matchScore >= 90 ? "🔥 " : ""}{matchScore}% Match
        </div>
      )}

      <div className="flex items-start gap-3">
        {/* Avatar */}
        <div className="relative w-16 h-16 flex-shrink-0">
          <div className="w-full h-full rounded-2xl overflow-hidden bg-muted ring-2 ring-white shadow">
            <img
              src={sitter.profiles?.avatar_url || "/placeholder.svg"}
              alt={sitter.profiles?.full_name}
              className="w-full h-full object-cover"
            />
          </div>
          <div className="absolute -bottom-1 -right-1">
            <VerifiedBadge
              trustScore={trustScore}
              isVerified={sitter.is_verified}
              fullName={sitter.profiles?.full_name}
              experienceYears={sitter.experience_years}
              size="sm"
            />
          </div>
        </div>

        <div className="flex-1 min-w-0 pr-16">
          {/* Name */}
          <h3 className="font-bold text-foreground text-sm truncate">{sitter.profiles?.full_name || "Unbekannt"}</h3>

          {/* Location */}
          <p className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
            <MapPin className="w-3 h-3" /> {sitter.profiles?.city || "Ort unbekannt"}
          </p>

          {/* Trust + Rate */}
          <div className="flex items-center gap-3 mt-1.5">
            <span className="flex items-center gap-1 text-[11px] text-muted-foreground">
              <Shield className="w-3.5 h-3.5 text-primary/70" /> {trustScore}
            </span>
            <span className="text-sm font-extrabold text-foreground">{sitter.hourly_rate ?? "–"}€<span className="text-[10px] font-normal text-muted-foreground">/Std.</span></span>
          </div>
        </div>
      </div>

      {/* Bio */}
      {sitter.profiles?.bio && (
        <p className="text-xs text-muted-foreground mt-2.5 line-clamp-2 italic leading-relaxed">
          {sitter.profiles.bio}
        </p>
      )}

      {/* Competencies */}
      {competencies.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mt-3">
          {competencies.slice(0, 5).map((need) => {
            const isMatched = matchedNeeds.includes(need);
            return (
              <Badge
                key={need}
                variant="secondary"
                className={`text-[10px] px-2 py-0.5 rounded-lg flex items-center gap-1 ${isMatched ? "bg-emerald-100 text-emerald-700 border-emerald-200" : ""}`}
              >
                {isMatched && <CheckCircle2 className="w-3 h-3" />}
                {CARE_NEED_LABELS[need] || need}
              </Badge>
            );
          })}
          {competencies.length > 5 && (
            <Badge variant="secondary" className="text-[10px] px-2 py-0.5 rounded-lg">
              +{competencies.length - 5}
            </Badge>
          )}
        </div>
      )}

      {/* Tags */}
      <div className="flex flex-wrap gap-1.5 mt-2">
        {sitter.languages?.slice(0, 2).map((lang: string) => (
          <Badge key={lang} variant="outline" className="text-[10px] px-2 py-0.5 rounded-lg">
            {lang}
          </Badge>
        ))}
        {!sitter.is_smoker && <Badge variant="outline" className="text-[10px] px-2 py-0.5 rounded-lg">🚭</Badge>}
        {sitter.has_pets && <Badge variant="outline" className="text-[10px] px-2 py-0.5 rounded-lg">🐾</Badge>}
      </div>

      {/* Match reasons */}
      {hasMatchReasons && matchScore > 0 && (
        <div className="flex flex-wrap gap-1.5 mt-2">
          {matchedQualifications.map((q) => (
            <Badge key={q} className="text-[10px] px-2 py-0.5 rounded-lg bg-blue-50 text-blue-700 border-blue-200 flex items-center gap-1">
              <GraduationCap className="w-3 h-3" />
              {QUALIFICATION_LABELS[q] || q}
            </Badge>
          ))}
          {matchedNeeds.slice(0, 3).map((n) => (
            <Badge key={n} className="text-[10px] px-2 py-0.5 rounded-lg bg-emerald-50 text-emerald-700 border-emerald-200 flex items-center gap-1">
              <CheckCircle2 className="w-3 h-3" />
              {CARE_NEED_LABELS[n] || n}
            </Badge>
          ))}
          {matchedSkills.map((s) => (
            <Badge key={s} className="text-[10px] px-2 py-0.5 rounded-lg bg-violet-50 text-violet-700 border-violet-200 flex items-center gap-1">
              <Wrench className="w-3 h-3" />
              {SPECIAL_SKILL_LABELS[s] || s}
            </Badge>
          ))}
        </div>
      )}

      {/* CTA */}
      <Button
        onClick={() => navigate(`/fachkraft/${sitter.id}`)}
        className="w-full mt-3 rounded-xl text-xs h-9"
        size="sm"
      >
        Profil ansehen
      </Button>
    </motion.div>
  );
}
