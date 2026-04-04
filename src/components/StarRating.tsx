import { useState } from "react";
import { Star } from "lucide-react";
import { cn } from "@/lib/utils";

interface StarRatingProps {
  value: number;
  onChange?: (rating: number) => void;
  readonly?: boolean;
  size?: "sm" | "md";
}

const StarRating = ({ value, onChange, readonly = false, size = "md" }: StarRatingProps) => {
  const [hover, setHover] = useState(0);
  const px = size === "sm" ? "w-4 h-4" : "w-5 h-5";

  return (
    <div className="flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((star) => {
        const filled = star <= (hover || value);
        return (
          <Star
            key={star}
            className={cn(
              px,
              "transition-colors",
              filled ? "fill-amber-400 text-amber-400" : "text-muted-foreground/30",
              !readonly && "cursor-pointer hover:scale-110"
            )}
            onClick={() => !readonly && onChange?.(star)}
            onMouseEnter={() => !readonly && setHover(star)}
            onMouseLeave={() => !readonly && setHover(0)}
          />
        );
      })}
    </div>
  );
};

export default StarRating;
