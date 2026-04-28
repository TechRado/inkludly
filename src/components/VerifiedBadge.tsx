import { BadgeCheck, Sparkles } from "lucide-react";
import { motion } from "framer-motion";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { CheckCircle2, XCircle } from "lucide-react";

export type VerificationStatus = "pending" | "ai_pre_verified" | "manual_approved";

interface VerifiedBadgeProps {
  /** @deprecated use verificationStatus */
  isVerified?: boolean | null;
  verificationStatus?: VerificationStatus | null;
  fullName?: string | null;
  experienceYears?: number | null;
  /** sm: list cards · md: profile header · lg: own profile banner */
  size?: "sm" | "md" | "lg";
  trustScore?: number;
}

const ICON_SIZE: Record<NonNullable<VerifiedBadgeProps["size"]>, string> = {
  sm: "w-3 h-3",
  md: "w-5 h-5",
  lg: "w-7 h-7",
};

export default function VerifiedBadge({
  isVerified,
  verificationStatus,
  fullName,
  experienceYears,
  size = "md",
}: VerifiedBadgeProps) {
  // Backwards-compat: leite Status aus is_verified ab, wenn verificationStatus fehlt
  const status: VerificationStatus =
    verificationStatus ?? (isVerified ? "manual_approved" : "pending");

  if (status === "pending") return null;

  const iconSize = ICON_SIZE[size];

  if (status === "ai_pre_verified") {
    return (
      <TooltipProvider delayDuration={200}>
        <Tooltip>
          <TooltipTrigger asChild>
            <motion.span
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ type: "spring", stiffness: 400, damping: 15 }}
              className="inline-flex flex-shrink-0 bg-white rounded-full p-[1px] shadow"
            >
              <Sparkles
                className={`${iconSize} text-amber-500 drop-shadow-[0_0_4px_hsl(45_93%_47%/0.4)]`}
                fill="currentColor"
                stroke="white"
                strokeWidth={1.5}
              />
            </motion.span>
          </TooltipTrigger>
          <TooltipContent side="bottom" className="max-w-[260px]">
            <p className="font-bold text-xs mb-1">✨ KI-vorgeprüft</p>
            <p className="text-[11px] text-muted-foreground">
              Dokumente wurden automatisch von unserer KI gelesen, aber noch nicht
              manuell freigegeben. Wir empfehlen eine zusätzliche Sichtung beim
              persönlichen Kennenlernen.
            </p>
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    );
  }

  // manual_approved
  const criteria = [
    { label: "Manuell freigegeben", met: true },
    { label: "Name hinterlegt", met: !!fullName },
    { label: "Erfahrung angegeben", met: (experienceYears ?? 0) > 0 },
  ];

  return (
    <TooltipProvider delayDuration={200}>
      <Tooltip>
        <TooltipTrigger asChild>
          <motion.span
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ type: "spring", stiffness: 400, damping: 15 }}
            className="inline-flex flex-shrink-0 bg-white rounded-full p-[1px]"
          >
            <BadgeCheck
              className={`${iconSize} text-primary drop-shadow-[0_0_4px_hsl(var(--primary)/0.4)]`}
              fill="currentColor"
              stroke="white"
              strokeWidth={1.5}
            />
          </motion.span>
        </TooltipTrigger>
        <TooltipContent side="bottom" className="max-w-[240px]">
          <p className="font-bold text-xs mb-1.5">
            ✓ Manuell verifiziert durch inkludly-Team.
          </p>
          <ul className="space-y-0.5">
            {criteria.map((c) => (
              <li key={c.label} className="flex items-center gap-1.5 text-[11px]">
                {c.met ? (
                  <CheckCircle2 className="w-3 h-3 text-emerald-500" />
                ) : (
                  <XCircle className="w-3 h-3 text-destructive" />
                )}
                {c.label}
              </li>
            ))}
          </ul>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
