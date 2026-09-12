import { cn } from "@/lib/utils";

export type MascotPose = "neutral" | "encouraging";

interface MascotProps {
  /** Which facial/pose variant to render. Defaults to "neutral". */
  pose?: MascotPose;
  /** Width/height in pixels. Defaults to 48. */
  size?: number;
  className?: string;
}

/**
 * Small hand-coded SVG mascot used across the dashboard for greetings
 * and gentle empty-state encouragement. Deliberately simple shapes for
 * now (see docs/superpowers/specs/2026-09-11-dashboard-headspace-redesign-design.md) —
 * can be swapped for commissioned illustration later without changing
 * the call sites, since the component's API (pose/size/className) stays stable.
 */
export const Mascot = ({ pose = "neutral", size = 48, className }: MascotProps) => {
  return (
    <svg
      data-testid="mascot"
      data-pose={pose}
      width={size}
      height={size}
      viewBox="0 0 140 140"
      className={cn(className)}
      role="img"
      aria-label={pose === "encouraging" ? "Maskottchen, aufmunternd" : "Maskottchen"}
    >
      <circle cx="70" cy="70" r="60" fill="#8FC9A6" />
      <ellipse cx="45" cy="55" rx="10" ry="16" fill="#8FC9A6" />
      <ellipse cx="95" cy="55" rx="10" ry="16" fill="#8FC9A6" />
      <circle cx="55" cy="58" r="8" fill="#2F4F42" />
      <circle cx="85" cy="58" r="8" fill="#2F4F42" />
      {pose === "encouraging" ? (
        <>
          <path d="M50 82 q20 22 40 0" stroke="#2F4F42" strokeWidth="5" fill="none" strokeLinecap="round" />
          <circle cx="30" cy="30" r="4" fill="#F6C99B" />
          <circle cx="112" cy="38" r="3" fill="#F6C99B" />
        </>
      ) : (
        <path d="M52 85 q18 16 36 0" stroke="#2F4F42" strokeWidth="5" fill="none" strokeLinecap="round" />
      )}
    </svg>
  );
};
