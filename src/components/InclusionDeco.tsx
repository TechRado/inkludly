interface InclusionDecoProps {
  type: "rainbow-arc" | "sunflower" | "hearts" | "stars";
  size?: number;
  className?: string;
}

const InclusionDeco = ({ type, size = 40, className = "" }: InclusionDecoProps) => {
  switch (type) {
    case "rainbow-arc":
      return (
        <svg width={size} height={size * 0.55} viewBox="0 0 80 44" fill="none" className={className}>
          {[
            { d: "M4 40 A36 36 0 0 1 76 40", stroke: "hsl(0 78% 62%)", w: 4 },
            { d: "M10 40 A30 30 0 0 1 70 40", stroke: "hsl(28 90% 58%)", w: 4 },
            { d: "M16 40 A24 24 0 0 1 64 40", stroke: "hsl(48 96% 53%)", w: 4 },
            { d: "M22 40 A18 18 0 0 1 58 40", stroke: "hsl(142 60% 45%)", w: 4 },
            { d: "M28 40 A12 12 0 0 1 52 40", stroke: "hsl(211 55% 52%)", w: 4 },
            { d: "M34 40 A6 6 0 0 1 46 40", stroke: "hsl(270 60% 58%)", w: 4 },
          ].map((arc, i) => (
            <path key={i} d={arc.d} stroke={arc.stroke} strokeWidth={arc.w} strokeLinecap="round" fill="none" />
          ))}
        </svg>
      );

    case "sunflower":
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" className={className}>
          {/* petals */}
          {Array.from({ length: 10 }).map((_, i) => (
            <ellipse
              key={i}
              cx="24"
              cy="10"
              rx="4"
              ry="9"
              fill="hsl(48 96% 53%)"
              transform={`rotate(${i * 36} 24 24)`}
              opacity={0.85}
            />
          ))}
          {/* center */}
          <circle cx="24" cy="24" r="8" fill="hsl(28 60% 38%)" />
          <circle cx="24" cy="24" r="5.5" fill="hsl(28 70% 30%)" />
        </svg>
      );

    case "hearts":
      return (
        <svg width={size} height={size * 0.9} viewBox="0 0 60 54" className={className}>
          {[
            { x: 0, color: "hsl(0 78% 62%)", scale: 1 },
            { x: 18, color: "hsl(28 90% 58%)", scale: 0.8 },
            { x: 36, color: "hsl(270 60% 58%)", scale: 0.9 },
          ].map((h, i) => (
            <g key={i} transform={`translate(${h.x}, ${(1 - h.scale) * 20}) scale(${h.scale})`}>
              <path
                d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"
                fill={h.color}
              />
            </g>
          ))}
        </svg>
      );

    case "stars":
      return (
        <svg width={size} height={size * 0.5} viewBox="0 0 80 40" className={className}>
          {[
            { cx: 12, cy: 18, r: 8, color: "hsl(48 96% 53%)" },
            { cx: 40, cy: 12, r: 10, color: "hsl(142 60% 45%)" },
            { cx: 66, cy: 20, r: 7, color: "hsl(211 55% 52%)" },
          ].map((s, i) => (
            <polygon
              key={i}
              points={starPoints(s.cx, s.cy, s.r, s.r * 0.45, 5)}
              fill={s.color}
              opacity={0.8}
            />
          ))}
        </svg>
      );

    default:
      return null;
  }
};

function starPoints(cx: number, cy: number, outerR: number, innerR: number, points: number): string {
  const pts: string[] = [];
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (Math.PI / points) * i - Math.PI / 2;
    pts.push(`${cx + r * Math.cos(angle)},${cy + r * Math.sin(angle)}`);
  }
  return pts.join(" ");
}

export default InclusionDeco;
