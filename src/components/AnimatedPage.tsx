import { ReactNode } from "react";

interface AnimatedPageProps {
  children: ReactNode;
  className?: string;
}

/** API bleibt. Seiteninhalt startet sichtbar, ohne Opacity-0. */
const AnimatedPage = ({ children, className }: AnimatedPageProps) => (
  <div className={className}>{children}</div>
);

export default AnimatedPage;
