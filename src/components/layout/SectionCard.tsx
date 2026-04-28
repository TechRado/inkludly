import { ReactNode } from "react";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface SectionCardProps {
  title?: ReactNode;
  description?: ReactNode;
  icon?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  contentClassName?: string;
  /** Visuelle Variante */
  variant?: "default" | "raised" | "muted";
}

const variantClasses = {
  default: "",
  raised: "shadow-md",
  muted: "bg-muted/40",
};

/**
 * Standard-Section: Card mit optionalem Header (Icon + Titel + Description + Actions).
 */
const SectionCard = ({
  title,
  description,
  icon,
  actions,
  children,
  className,
  contentClassName,
  variant = "default",
}: SectionCardProps) => {
  const hasHeader = Boolean(title || description || actions);

  return (
    <Card className={cn(variantClasses[variant], className)}>
      {hasHeader && (
        <CardHeader className="flex flex-row items-start justify-between gap-3 space-y-0">
          <div className="flex items-start gap-3 min-w-0">
            {icon && (
              <div className="shrink-0 flex h-9 w-9 items-center justify-center rounded-md bg-primary/10 text-primary">
                {icon}
              </div>
            )}
            <div className="min-w-0">
              {title && <CardTitle className="text-lg font-semibold">{title}</CardTitle>}
              {description && <CardDescription className="mt-1">{description}</CardDescription>}
            </div>
          </div>
          {actions && <div className="flex items-center gap-2 shrink-0">{actions}</div>}
        </CardHeader>
      )}
      <CardContent className={cn(!hasHeader && "pt-6", contentClassName)}>{children}</CardContent>
    </Card>
  );
};

export default SectionCard;
