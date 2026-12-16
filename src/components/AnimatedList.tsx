import { ReactNode } from "react";

interface AnimatedListProps {
  children: ReactNode[];
  className?: string;
  staggerDelay?: number;
}

/** API bleibt. Liste startet sichtbar, ohne Opacity-0. */
export const AnimatedList = ({ children, className }: AnimatedListProps) => (
  <div className={className}>{children}</div>
);

export const AnimatedListItem = ({ children, className }: { children: ReactNode; className?: string }) => (
  <div className={className}>{children}</div>
);

export default AnimatedList;
