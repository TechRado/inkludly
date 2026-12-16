import { useEffect, useRef, type CSSProperties, type ElementType, type ReactNode } from "react";

interface RevealProps {
  children: ReactNode;
  as?: ElementType;
  /** Position in einer Gruppe für Staffelung; wird auf max. 4 begrenzt */
  index?: number;
  className?: string;
}

/**
 * Inhalte sind IMMER zuerst sichtbar. Nur Elemente, die beim Mount vollständig
 * unterhalb des Viewports liegen, werden versteckt und beim Hereinscrollen eingeblendet.
 * Ohne JS, ohne IntersectionObserver oder bei reduzierter Bewegung: einfach sichtbar.
 */
export function Reveal({ children, as: Tag = "div", index = 0, className }: RevealProps) {
  const ref = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof window === "undefined" || !("IntersectionObserver" in window)) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const rect = el.getBoundingClientRect();
    if (rect.top < window.innerHeight) return;

    el.dataset.reveal = "pending";
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          el.dataset.reveal = "shown";
          io.disconnect();
        }
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.12 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const style = { "--reveal-index": Math.min(index, 4) } as CSSProperties;
  return (
    <Tag ref={ref} className={className} style={style}>
      {children}
    </Tag>
  );
}
