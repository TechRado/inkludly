import { BadgeCheck } from "lucide-react";
import { motion } from "framer-motion";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { CheckCircle2, XCircle } from "lucide-react";

interface VerifiedBadgeProps {
  trustScore: number;
  isVerified?: boolean | null;
  fullName?: string | null;
  experienceYears?: number | null;
  size?: "sm" | "md";
}

export default function VerifiedBadge({
  trustScore,
  isVerified,
  fullName,
  experienceYears,
  size = "md",
}: VerifiedBadgeProps) {
  const criteria = [
    { label: "Trust-Score ≥ 80", met: trustScore >= 80 },
    { label: "Geprüfte Dokumente", met: !!isVerified },
    { label: "Name hinterlegt", met: !!fullName },
    { label: "Erfahrung angegeben", met: (experienceYears ?? 0) > 0 },
  ];

  const allMet = criteria.every((c) => c.met);
  if (!allMet) return null;

  const iconSize = size === "sm" ? "w-4 h-4" : "w-5 h-5";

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
        <TooltipContent side="bottom" className="max-w-[220px]">
          <p className="font-bold text-xs mb-1.5">✓ Alle Dokumente durch KI-Check und Admin fachlich verifiziert.</p>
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
