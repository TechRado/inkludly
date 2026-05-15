import { ReactNode } from "react";
import { cn } from "@/lib/utils";

export type IconContainerSize = "xl" | "lg" | "md" | "sm" | "xs";
export type IconContainerColor = "emerald" | "sky" | "slate" | "violet" | "amber";

interface IconContainerProps {
  size: IconContainerSize;
  color: IconContainerColor;
  className?: string;
  children: ReactNode;
}

const SIZE_CLASSES: Record<IconContainerSize, string> = {
  xl: "w-14 h-14 rounded-2xl",
  lg: "w-12 h-12 rounded-2xl",
  md: "w-10 h-10 rounded-xl",
  sm: "w-9 h-9 rounded-xl",
  xs: "w-8 h-8 rounded-xl",
};

const COLOR_CLASSES: Record<IconContainerColor, string> = {
  emerald: "bg-emerald-50",
  sky: "bg-sky-50",
  slate: "bg-slate-50",
  violet: "bg-violet-50",
  amber: "bg-amber-50",
};

/**
 * Standardisierter Icon-Container für Kacheln, Header & Listen.
 * Ersetzt das wiederkehrende `w-X h-X rounded-Xl bg-{color}-50 flex items-center justify-center`-Muster.
 */
const IconContainer = ({ size, color, className, children }: IconContainerProps) => (
  <div
    className={cn(
      "flex items-center justify-center shrink-0",
      SIZE_CLASSES[size],
      COLOR_CLASSES[color],
      className,
    )}
  >
    {children}
  </div>
);

export default IconContainer;
