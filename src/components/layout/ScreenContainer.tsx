import { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface ScreenContainerProps {
  children: ReactNode;
  className?: string;
  /** max-width preset. default = 6xl (1152px) */
  size?: "sm" | "md" | "lg" | "xl" | "full";
}

const sizeMap = {
  sm: "max-w-2xl",
  md: "max-w-4xl",
  lg: "max-w-6xl",
  xl: "max-w-7xl",
  full: "max-w-none",
};

/**
 * Standard page container: einheitliches max-width + horizontales Padding.
 * Verwende um jede Page-Inhalt zu wrappen.
 */
const ScreenContainer = ({ children, className, size = "lg" }: ScreenContainerProps) => {
  return (
    <div className={cn("mx-auto w-full px-4 sm:px-6 lg:px-8 py-6 sm:py-8", sizeMap[size], className)}>
      {children}
    </div>
  );
};

export default ScreenContainer;
