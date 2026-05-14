import { useNavigate } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { MapPin, CheckCircle2, Heart, BadgeCheck, ShieldCheck, Languages, Sparkles } from "lucide-react";
import { motion } from "framer-motion";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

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
  lernbehinderungen: "Lernbehinderung",
  fasd: "FASD",
  tourette: "Tourette",
  bindungsstoerung: "Bindungsstörung",
};

function calcTrustScore(sitter: any): number {
  return Math.min(
    100,
    (sitter.is_verified ? 50 : 0) +
      Math.min((sitter.experience_years || 0) * 5, 30) +
      (sitter.hourly_rate ? 10 : 0) +
      (sitter.has_pets !== null ? 5 : 0) +
      (sitter.is_smoker === false ? 5 : 0),
  );
}

function MatchRing({ score, isFullMatch }: { score: number; isFullMatch: boolean }) {
  const size = 52;
  const stroke = 4;
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const pct = isFullMatch ? 100 : score;
  const dash = (pct / 100) * circ;

  const color = isFullMatch ? "#10b981" : score >= 75 ? "#0ea5e9" : score >= 50 ? "#f59e0b" : "#94a3b8";

  return (
    <div className="flex flex-col items-center gap-0.5 shrink-0">
      <div className="relative" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90">
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#e2e8f0" strokeWidth={stroke} />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke={color}
            strokeWidth={stroke}
            strokeDasharray={`${dash} ${circ}`}
            strokeLinecap="round"
          />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="text-[11px] font-black text-slate-800">{isFullMatch ? "100%" : `${score}%`}</span>
        </div>
      </div>
      <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wide">Match</span>
    </div>
  );
}

export default function SitterCard({
  sitter,
  matchScore,
  matchedNeeds,
  isFullMatch = false,
  radiusOk = false,
  skillsOk = false,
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
  const verificationStatus =
    sitter.verification_status ?? (sitter.is_verified === true ? "manual_approved" : "pending");
  const isManualApproved = verificationStatus === "manual_approved";
  const isAiPreVerified = verificationStatus === "ai_pre_verified";
  const isCareerChanger = sitter.is_career_changer === true;
  const expYears = sitter.experience_years || 0;
  const isDemo = (sitter.profiles?.full_name as string | undefined)?.startsWith("[DEMO]") ?? false;

  // Card accent color based on match
  const accentBorder = isFullMatch ? "border-emerald-300" : matchScore >= 75 ? "border-sky-200" : "border-border";

  const ctaLabel = isFullMatch ? "✨ Jetzt anfragen" : matchScore >= 75 ? "Profil ansehen" : "Mehr erfahren";

  const ctaClass = isFullMatch
    ? "bg-emerald-600 hover:bg-emerald-700 text-white shadow-lg shadow-emerald-200"
    : matchScore >= 75
      ? "bg-primary hover:bg-primary/90 text-primary-foreground"
      : "";

  return (
    <TooltipProvider delayDuration={200}>
      <motion.div
        layout
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -8 }}
        className={`bg-card rounded-[1.5rem] p-4 border-2 
        ${accentBorder} shadow-sm hover:shadow-md 
        transition-all relative overflow-hidden`}
      >
        {/* Full-match glow strip */}
        {isFullMatch && (
          <div
            className="absolute top-0 left-0 right-0 h-1 
          bg-gradient-to-r from-emerald-400 to-sky-400"
          />
        )}

        {/* Demo-Ribbon */}
        {isDemo && (
          <div className="absolute top-2 left-2 z-10">
            <Badge className="text-[9px] px-1.5 py-0.5 rounded-md bg-amber-100 text-amber-800 border border-amber-300 font-black uppercase tracking-wide">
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
              className={`w-4 h-4 transition-colors ${isFavorite ? "fill-rose-500 text-rose-500" : "text-slate-300"}`}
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
                  <p className="text-xs">Manuell verifiziert</p>
                </TooltipContent>
              </Tooltip>
            )}
            {isAiPreVerified && !isManualApproved && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <span
                    className="absolute -bottom-1 -right-1 
                  inline-flex bg-white rounded-full p-[2px] shadow-md"
                  >
                    <Sparkles className="w-4 h-4 text-amber-500" fill="currentColor" stroke="white" strokeWidth={1.5} />
                  </span>
                </TooltipTrigger>
                <TooltipContent side="bottom" className="max-w-[200px]">
                  <p className="text-xs font-semibold">KI-vorgeprüft</p>
                  <p className="text-[11px] text-muted-foreground mt-0.5">Bitte beim Kennenlernen nochmals prüfen.</p>
                </TooltipContent>
              </Tooltip>
            )}
          </div>

          {/* Name + Info */}
          <div className="flex-1 min-w-0">
            <h3
              className="font-black text-foreground text-base 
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
              <span className="text-base font-black text-foreground">
                {sitter.hourly_rate ?? "–"}€
                <span
                  className="text-[10px] font-normal 
                text-muted-foreground"
                >
                  /Std.
                </span>
              </span>
              {/* Trust Score */}
              <Tooltip>
                <TooltipTrigger asChild>
                  <span
                    className="text-[10px] font-bold 
                  text-slate-400 cursor-help"
                  >
                    · Trust {trustScore}
                  </span>
                </TooltipTrigger>
                <TooltipContent side="bottom">
                  <p className="text-xs">Vertrauensscore aus Verifizierung + Erfahrung</p>
                </TooltipContent>
              </Tooltip>
            </div>
          </div>

          {/* Match Ring */}
          <MatchRing score={matchScore} isFullMatch={isFullMatch} />
        </div>

        {/* ── BADGES ROW ── */}
        <div className="flex flex-wrap gap-1.5 mt-3">
          {/* Ausbildung */}
          {validEducations.map((edu, i) => (
            <Badge key={i} variant="secondary" className="text-[10px] px-2 py-0.5 rounded-lg">
              {edu.label}
            </Badge>
          ))}

          {/* Erfahrungs-Badges */}
          {isCareerChanger && expYears >= 3 && (
            <Badge
              className="text-[10px] px-2 py-0.5 rounded-lg 
            bg-amber-50 text-amber-700 border-amber-200"
            >
              💪 Erfahrene/r Quereinsteiger/in
            </Badge>
          )}
          {!isCareerChanger && expYears >= 3 && validEducations.length === 0 && (
            <Badge
              className="text-[10px] px-2 py-0.5 rounded-lg 
            bg-sky-50 text-sky-700 border-sky-200"
            >
              {expYears} Jahre Praxis
            </Badge>
          )}
          {expYears > 3 && matchedNeeds.length > 0 && (
            <Badge
              className="text-[10px] px-2 py-0.5 rounded-lg 
            bg-violet-50 text-violet-700 border-violet-200"
            >
              ⭐ Hohe Praxiserfahrung
            </Badge>
          )}
          {hasReferenceVerification && (
            <Badge
              className="text-[10px] px-2 py-0.5 rounded-lg 
            bg-rose-50 text-rose-600 border-rose-200 
            flex items-center gap-1"
            >
              <Heart className="w-3 h-3 fill-rose-400" />
              Durch Referenz verifiziert
            </Badge>
          )}
        </div>

        {/* ── DIAGNOSE MATCH ── */}
        {matchedNeeds.length > 0 && matchScore > 0 && (
          <div className="flex flex-wrap gap-1.5 mt-2">
            {matchedNeeds.map((n) => {
              const comp = (sitter.sitter_care_competencies || []).find((c: any) => c.care_need_type === n);
              const isVerified = comp?.is_ai_verified === true;
              return (
                <Tooltip key={n}>
                  <TooltipTrigger asChild>
                    <div>
                      <Badge
                        className={`text-[10px] px-2 py-0.5 
                      rounded-lg flex items-center gap-1 ${
                        isVerified
                          ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                          : "bg-emerald-50/60 text-emerald-600 border-emerald-100"
                      }`}
                      >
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

        {/* ── PARTIAL MATCH HINT ── */}
        {!isFullMatch && matchScore > 0 && (
          <p
            className="text-[10px] text-muted-foreground mt-2 
          leading-snug"
          >
            {skillsOk && !radiusOk
              ? "✓ Alle Skills · außerhalb des Radius"
              : radiusOk && !skillsOk
                ? "✓ In deiner Nähe · nicht alle Skills abgedeckt"
                : "Teilweise Übereinstimmung"}
          </p>
        )}

        {/* ── SPRACH-MATCH ── */}
        {languageMatch?.hasMatch && (
          <div className="mt-2">
            <Tooltip>
              <TooltipTrigger asChild>
                <Badge
                  className="text-[10px] px-2 py-0.5 rounded-lg 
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
          className={`w-full mt-3 rounded-xl text-xs h-9 ${ctaClass}`}
          size="sm"
          variant={isFullMatch || matchScore >= 75 ? "default" : "outline"}
        >
          {ctaLabel}
        </Button>
      </motion.div>
    </TooltipProvider>
  );
}
