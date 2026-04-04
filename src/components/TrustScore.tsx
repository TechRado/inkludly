import { motion } from "framer-motion";

interface TrustScoreProps {
  score: number;
  size?: "sm" | "md" | "lg";
  showLabel?: boolean;
}

const TrustScore = ({ score, size = "md", showLabel = false }: TrustScoreProps) => {
  const sizeMap = { sm: 48, md: 64, lg: 96 };
  const dim = sizeMap[size];
  const strokeWidth = size === "sm" ? 3 : 4;
  const radius = (dim - strokeWidth * 2) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (score / 100) * circumference;

  const getColor = () => {
    if (score >= 80) return "hsl(var(--sage))";
    if (score >= 50) return "hsl(var(--warm))";
    return "hsl(var(--destructive))";
  };

  return (
    <div className="inline-flex items-center gap-1.5">
      <div className="relative inline-flex items-center justify-center" style={{ width: dim, height: dim }}>
        <svg width={dim} height={dim} className="-rotate-90">
          <circle
            cx={dim / 2}
            cy={dim / 2}
            r={radius}
            fill="none"
            stroke="hsl(var(--border))"
            strokeWidth={strokeWidth}
          />
          <motion.circle
            cx={dim / 2}
            cy={dim / 2}
            r={radius}
            fill="none"
            stroke={getColor()}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            initial={{ strokeDashoffset: circumference }}
            animate={{ strokeDashoffset: offset }}
            transition={{ duration: 1.2, ease: "easeOut" }}
          />
        </svg>
        <span
          className="absolute font-heading font-bold text-foreground"
          style={{ fontSize: size === "sm" ? 12 : size === "md" ? 16 : 24 }}
        >
          {score}
        </span>
      </div>
      {showLabel && (
        <span className="text-[10px] leading-tight text-muted-foreground font-medium">
          Trust<br />Score
        </span>
      )}
    </div>
  );
};

export default TrustScore;
