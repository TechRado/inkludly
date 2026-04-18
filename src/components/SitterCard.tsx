import { useNavigate } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { MapPin, CheckCircle2, Heart, BadgeCheck, ShieldCheck, Languages, Sparkles } from "lucide-react";
import { motion } from "framer-motion";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

interface SitterCardProps {
  sitter: any;
  matchScore: number;
  matchedNeeds: string[];
  isFullMatch?: boolean;
  radiusOk?: boolean;
  skillsOk?: boolean;
  isFavorite?: boolean;
  onToggleFavorite?: (sitterProfileId: string) => void;
  showFavorite?: boolean;
  hasReferenceVerification?: boolean;
  languageMatch?: {
    sharedLanguages: string[];
    sharedNative: string[];
    hasMatch: boolean;
  };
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

export default function SitterCard({ sitter, matchScore, matchedNeeds, isFullMatch = false, radiusOk = false, skillsOk = false, isFavorite = false, onToggleFavorite, showFavorite = true, hasReferenceVerification = false, languageMatch }: SitterCardProps) {
  const navigate = useNavigate();
  const trustScore = 70 + (sitter.is_verified ? 20 : 0) + (sitter.experience_years ? Math.min(sitter.experience_years, 10) : 0);
  const educations: { label: string; education_type: string }[] = sitter.sitter_educations || [];
  const validEducations = educations.filter((edu) => edu.label);
  const hasMatchReasons = matchedNeeds.length > 0;
  const verificationStatus: "pending" | "ai_pre_verified" | "manual_approved" =
    sitter.verification_status ?? (sitter.is_verified === true ? "manual_approved" : "pending");
  const isManualApproved = verificationStatus === "manual_approved";
  const isAiPreVerified = verificationStatus === "ai_pre_verified";
  const isCareerChanger = sitter.is_career_changer === true;
  const expYears = sitter.experience_years || 0;

  return (
    <TooltipProvider delayDuration={200}>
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

        {/* Trust + Match badges top right */}
        <div className="absolute top-3 right-3 flex flex-col items-end gap-1 z-10">
          {isFullMatch ? (
            <Tooltip>
              <TooltipTrigger asChild>
                <span className="px-2.5 py-1 rounded-xl text-[11px] font-bold cursor-help bg-emerald-500 text-white shadow-sm">
                  🛡️ 100% Match
                </span>
              </TooltipTrigger>
              <TooltipContent side="bottom">
                <p className="text-xs">Dieser Sitter deckt alle Anforderungen deines Kindes ab und ist in Reichweite</p>
              </TooltipContent>
            </Tooltip>
          ) : matchScore > 0 && (
            <Tooltip>
              <TooltipTrigger asChild>
                <span className={`px-2.5 py-1 rounded-xl text-[11px] font-bold cursor-help ${getMatchColor(matchScore)}`}>
                  {matchScore}% Match
                </span>
              </TooltipTrigger>
              <TooltipContent side="bottom">
                <p className="text-xs">
                  {skillsOk && !radiusOk ? "Alle Skills abgedeckt, aber außerhalb des Radius" : 
                   radiusOk && !skillsOk ? "In Reichweite, aber nicht alle Skills abgedeckt" :
                   "Teilweise Übereinstimmung mit den Anforderungen"}
                </p>
              </TooltipContent>
            </Tooltip>
          )}
          <Tooltip>
            <TooltipTrigger asChild>
              <span className="flex items-center gap-1 px-2 py-1 rounded-xl text-[11px] font-semibold bg-muted text-muted-foreground cursor-help">
                Trust {trustScore}
              </span>
            </TooltipTrigger>
            <TooltipContent side="bottom">
              <p className="text-xs">Vertrauensscore basierend auf Verifizierung und Erfahrung</p>
            </TooltipContent>
          </Tooltip>
        </div>

        <div className="flex items-start gap-3">
          {/* Avatar */}
          <div className="relative w-14 h-14 flex-shrink-0">
            <div className="w-14 h-14 rounded-2xl overflow-hidden bg-muted ring-2 ring-white shadow">
              <img
                src={sitter.profiles?.avatar_url || "/placeholder.svg"}
                alt={sitter.profiles?.full_name}
                className="w-full h-full object-cover"
              />
            </div>
            {isManualApproved && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <span className="absolute -bottom-1 -right-1 inline-flex bg-white rounded-full p-[1px] shadow">
                    <BadgeCheck
                      className="w-4 h-4 text-primary drop-shadow-[0_0_4px_hsl(var(--primary)/0.4)]"
                      fill="currentColor"
                      stroke="white"
                      strokeWidth={1.5}
                    />
                  </span>
                </TooltipTrigger>
                <TooltipContent side="bottom">
                  <p className="text-xs">Manuell verifizierte Fachkraft</p>
                </TooltipContent>
              </Tooltip>
            )}
            {isAiPreVerified && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <span className="absolute -bottom-1 -right-1 inline-flex bg-white rounded-full p-[1px] shadow">
                    <Sparkles
                      className="w-4 h-4 text-amber-500 drop-shadow-[0_0_4px_hsl(45_93%_47%/0.4)]"
                      fill="currentColor"
                      stroke="white"
                      strokeWidth={1.5}
                    />
                  </span>
                </TooltipTrigger>
                <TooltipContent side="bottom" className="max-w-[240px]">
                  <p className="text-xs font-semibold">✨ KI-vorgeprüft</p>
                  <p className="text-[11px] text-muted-foreground mt-0.5">
                    Wir empfehlen eine zusätzliche Sichtung beim Kennenlernen.
                  </p>
                </TooltipContent>
              </Tooltip>
            )}
          </div>

          <div className="flex-1 min-w-0 pr-24">
            <h3 className="font-bold text-foreground text-sm truncate">
              {sitter.profiles?.full_name || "Unbekannt"}
            </h3>
            <p className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
              <MapPin className="w-3 h-3" /> {sitter.profiles?.city || "Ort unbekannt"}
            </p>
            <span className="text-sm font-extrabold text-foreground mt-1 inline-block">
              {sitter.hourly_rate ?? "–"}€<span className="text-[10px] font-normal text-muted-foreground">/Std.</span>
            </span>
          </div>
        </div>


        {/* Ausbildung */}
        {validEducations.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mt-3">
            {validEducations.map((edu, i) => (
              <Badge key={i} variant="secondary" className="text-[10px] px-2 py-0.5 rounded-lg">
                {edu.label}
              </Badge>
            ))}
          </div>
        )}

        {/* Praxiserfahrung / Quereinsteiger Badges */}
        {(expYears >= 3 || isCareerChanger || hasReferenceVerification) && (
          <div className="flex flex-wrap gap-1.5 mt-2">
            {isCareerChanger && expYears >= 3 && (
              <Badge className="text-[10px] px-2 py-0.5 rounded-lg bg-amber-50 text-amber-700 border-amber-200">
                💪 Erfahrene/r Quereinsteiger/in
              </Badge>
            )}
            {!isCareerChanger && expYears >= 3 && validEducations.length === 0 && (
              <Badge className="text-[10px] px-2 py-0.5 rounded-lg bg-sky-50 text-sky-700 border-sky-200">
                Expertise: {expYears} Jahre Praxis
              </Badge>
            )}
            {expYears > 3 && hasMatchReasons && (
              <Badge className="text-[10px] px-2 py-0.5 rounded-lg bg-violet-50 text-violet-700 border-violet-200">
                ⭐ Hohe Praxiserfahrung
              </Badge>
            )}
            {hasReferenceVerification && (
              <Badge className="text-[10px] px-2 py-0.5 rounded-lg bg-rose-50 text-rose-600 border-rose-200 flex items-center gap-1">
                <Heart className="w-3 h-3 fill-rose-400" /> Durch Referenz verifiziert
              </Badge>
            )}
          </div>
        )}

        {/* Diagnose-Match */}
        {hasMatchReasons && matchScore > 0 && (
          <div className="flex flex-wrap gap-1.5 mt-2">
            {matchedNeeds.map((n) => {
              const comp = (sitter.sitter_care_competencies || []).find((c: any) => c.care_need_type === n);
              const isVerified = comp?.is_ai_verified === true;
              return (
                <Tooltip key={n}>
                  <TooltipTrigger asChild>
                    <div>
                      <Badge className={`text-[10px] px-2 py-0.5 rounded-lg flex items-center gap-1 ${isVerified ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-emerald-50/60 text-emerald-600 border-emerald-100"}`}>
                        {isVerified ? <ShieldCheck className="w-3 h-3" /> : <CheckCircle2 className="w-3 h-3" />}
                        {CARE_NEED_LABELS[n] || n}
                      </Badge>
                    </div>
                  </TooltipTrigger>
                  <TooltipContent side="bottom">
                    <p className="text-xs">{isVerified ? "🛡️ Fachlich geprüft" : "Selbstangabe"}</p>
                  </TooltipContent>
                </Tooltip>
              );
            })}
          </div>
        )}

        {/* Sprach-Match */}
        {languageMatch?.hasMatch && (
          <div className="flex flex-wrap gap-1.5 mt-2">
            <Tooltip>
              <TooltipTrigger asChild>
                <Badge className="text-[10px] px-2 py-0.5 rounded-lg flex items-center gap-1 bg-sky-50 text-sky-700 border-sky-200">
                  <Languages className="w-3 h-3" />
                  {languageMatch.sharedNative.length > 0
                    ? `🏠 ${languageMatch.sharedNative.join(", ")}`
                    : languageMatch.sharedLanguages.join(", ")}
                </Badge>
              </TooltipTrigger>
              <TooltipContent side="bottom">
                <p className="text-xs">
                  {languageMatch.sharedNative.length > 0
                    ? "Gemeinsame Muttersprache mit deinem Kind"
                    : "Spricht eine Sprache deines Kindes"}
                </p>
              </TooltipContent>
            </Tooltip>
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
    </TooltipProvider>
  );
}
