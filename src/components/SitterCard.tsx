import { useNavigate } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { MapPin, CheckCircle2, Heart, BadgeCheck, Languages } from "lucide-react";
import { motion } from "framer-motion";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

interface SitterCardProps {
  sitter: any;
  matchedNeeds: string[];
  distanceKm?: number | null;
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

import { matchSummaryLine } from "@/lib/sitterSearch";
import { showVerifiedBadge, verificationRankingPoints } from "@/lib/fuehrungszeugnisSighting";
import { REFERENCE_SEEN_LABEL, TRUST_SCORE_HINT, fuehrungszeugnisPublicBadgeLabel } from "@/lib/verificationCopy";

function calcTrustScore(sitter: any): number {
  return Math.min(
    100,
    (verificationRankingPoints(sitter)) +
      Math.min((sitter.experience_years || 0) * 5, 30) +
      (sitter.hourly_rate ? 10 : 0) +
      (sitter.has_pets !== null ? 5 : 0) +
      (sitter.is_smoker === false ? 5 : 0),
  );
}

export default function SitterCard({
  sitter,
  matchedNeeds,
  distanceKm = null,
  isFavorite = false,
  onToggleFavorite,
  showFavorite = true,
  hasReferenceVerification = false,
  languageMatch,
}: SitterCardProps) {
  const navigate = useNavigate();
  const trustScore = calcTrustScore(sitter);
  const educations: { label: string; education_type: string }[] = sitter.sitter_educations || [];
  const validEducations = educations.filter((e) => e.label);
  const isManualApproved = showVerifiedBadge(sitter);
  const isCareerChanger = sitter.is_career_changer === true;
  const expYears = sitter.experience_years || 0;
  const isDemo = (sitter.profiles?.full_name as string | undefined)?.startsWith("[DEMO]") ?? false;

  const summary = matchSummaryLine(matchedNeeds, distanceKm);

  return (
    <TooltipProvider delayDuration={200}>
      <motion.div
        layout
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -8 }}
        className="bg-card rounded-card p-4 border-2 border-border shadow-sm hover:shadow-md transition-all relative overflow-hidden"
      >

        {/* Demo-Ribbon */}
        {isDemo && (
          <div className="absolute top-2 left-2 z-10">
            <Badge className="text-xs px-1.5 py-0.5 rounded-md bg-amber-100 text-amber-800 border border-amber-300 font-bold uppercase tracking-wide">
              🧪 Demo
            </Badge>
          </div>
        )}

        {/* Favorite */}
        {showFavorite && onToggleFavorite && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onToggleFavorite(sitter.id);
            }}
            className="absolute top-4 right-4 w-8 h-8 
            rounded-full bg-white/90 shadow-sm flex items-center 
            justify-center hover:scale-110 transition-transform z-10"
          >
            <Heart
              className={`w-4 h-4 transition-colors ${isFavorite ? "fill-rose-500 text-rose-500" : "text-slate-600"}`}
            />
          </button>
        )}

        {/* ── MAIN ROW ── */}
        <div className="flex items-center gap-3">
          {/* Avatar */}
          <div className="relative shrink-0">
            <div
              className="w-16 h-16 rounded-2xl overflow-hidden 
            bg-muted ring-2 ring-white shadow-md"
            >
              <img
                src={sitter.profiles?.avatar_url || "/placeholder.svg"}
                alt={sitter.profiles?.full_name}
                className="w-full h-full object-cover"
              />
            </div>
            {isManualApproved && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <span
                    className="absolute -bottom-1 -right-1 
                  inline-flex bg-white rounded-full p-[2px] shadow-md"
                  >
                    <BadgeCheck className="w-4 h-4 text-primary" fill="currentColor" stroke="white" strokeWidth={1.5} />
                  </span>
                </TooltipTrigger>
                <TooltipContent side="bottom">
                  <p className="text-xs">{fuehrungszeugnisPublicBadgeLabel(sitter.fuehrungszeugnis_viewed_at)}</p>
                </TooltipContent>
              </Tooltip>
            )}
          </div>

          {/* Name + Info */}
          <div className="flex-1 min-w-0">
            <h3
              className="font-bold text-foreground text-base 
            truncate leading-tight"
            >
              {sitter.profiles?.full_name || "Unbekannt"}
            </h3>
            <p
              className="text-xs text-muted-foreground flex 
            items-center gap-1 mt-0.5"
            >
              <MapPin className="w-3 h-3 shrink-0" />
              {sitter.profiles?.city || "Ort unbekannt"}
            </p>
            <div className="flex items-center gap-2 mt-1">
              <span className="text-base font-bold text-foreground">
                {sitter.hourly_rate ?? "–"}€
                <span
                  className="text-xs font-normal 
                text-muted-foreground"
                >
                  /Std.
                </span>
              </span>
              {/* Trust Score */}
              <Tooltip>
                <TooltipTrigger asChild>
                  <span
                    className="text-xs font-bold 
                  text-slate-500 cursor-help"
                  >
                    · Trust {trustScore}
                  </span>
                </TooltipTrigger>
                <TooltipContent side="bottom">
                  <p className="text-xs">{TRUST_SCORE_HINT}</p>
                </TooltipContent>
              </Tooltip>
            </div>
          </div>
        </div>

        {/* ── BADGES ROW ── */}
        <div className="flex flex-wrap gap-1.5 mt-3">
          {/* Ausbildung */}
          {validEducations.map((edu, i) => (
            <Badge key={i} variant="secondary" className="text-xs px-2 py-0.5 rounded-lg">
              {edu.label}
            </Badge>
          ))}

          {/* Erfahrungs-Badges */}
          {isCareerChanger && expYears >= 3 && (
            <Badge
              className="text-xs px-2 py-0.5 rounded-lg 
            bg-amber-50 text-amber-700 border-amber-200"
            >
              💪 Erfahrene/r Quereinsteiger/in
            </Badge>
          )}
          {!isCareerChanger && expYears >= 3 && validEducations.length === 0 && (
            <Badge
              className="text-xs px-2 py-0.5 rounded-lg 
            bg-sky-50 text-sky-700 border-sky-200"
            >
              {expYears} Jahre Praxis
            </Badge>
          )}
          {expYears > 3 && matchedNeeds.length > 0 && (
            <Badge
              className="text-xs px-2 py-0.5 rounded-lg 
            bg-violet-50 text-violet-700 border-violet-200"
            >
              ⭐ Hohe Praxiserfahrung
            </Badge>
          )}
          {hasReferenceVerification && (
            <Badge
              className="text-xs px-2 py-0.5 rounded-lg 
            bg-rose-50 text-rose-600 border-rose-200 
            flex items-center gap-1"
            >
              <Heart className="w-3 h-3 fill-rose-400" />
              {REFERENCE_SEEN_LABEL}
            </Badge>
          )}
        </div>

        {/* ── PASST ZU ── */}
        {summary && (
          <Tooltip>
            <TooltipTrigger asChild>
              <p
                data-testid="sitter-match-summary"
                className="text-xs text-emerald-700 mt-2 leading-snug flex items-start gap-1"
              >
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-px" />
                <span>{summary}</span>
              </p>
            </TooltipTrigger>
            <TooltipContent side="bottom">
              <p className="text-xs">Selbstangabe</p>
            </TooltipContent>
          </Tooltip>
        )}

        {/* ── SPRACH-MATCH ── */}
        {languageMatch?.hasMatch && (
          <div className="mt-2">
            <Tooltip>
              <TooltipTrigger asChild>
                <Badge
                  className="text-xs px-2 py-0.5 rounded-lg 
                flex items-center gap-1 bg-sky-50 text-sky-700 
                border-sky-200 w-fit"
                >
                  <Languages className="w-3 h-3" />
                  {languageMatch.sharedNative.length > 0
                    ? `🏠 ${languageMatch.sharedNative.join(", ")}`
                    : languageMatch.sharedLanguages.join(", ")}
                </Badge>
              </TooltipTrigger>
              <TooltipContent side="bottom">
                <p className="text-xs">
                  {languageMatch.sharedNative.length > 0
                    ? "Gemeinsame Muttersprache"
                    : "Spricht eine Sprache deines Kindes"}
                </p>
              </TooltipContent>
            </Tooltip>
          </div>
        )}

        {/* ── CTA ── */}
        <Button
          onClick={() => navigate(`/fachkraft/${sitter.id}`)}
          className="w-full mt-3 rounded-xl text-xs h-9"
          size="sm"
          variant="default"
        >
          Profil ansehen
        </Button>
      </motion.div>
    </TooltipProvider>
  );
}
