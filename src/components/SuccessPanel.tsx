import { useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";

interface SuccessPanelProps {
  title: string;
  description: string;
  primaryAction?: { label: string; onClick: () => void };
  secondaryAction?: { label: string; onClick: () => void };
}

/** Ersetzt im Dialog den Formularinhalt nach erfolgreichem Senden. Einbau folgt in PR 6. */
export function SuccessPanel({ title, description, primaryAction, secondaryAction }: SuccessPanelProps) {
  const primaryRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    primaryRef.current?.focus();
  }, []);
  return (
    <div className="grid justify-items-start gap-4 py-2">
      <span className="inline-flex h-14 w-14 items-center justify-center rounded-full bg-success-muted text-success">
        <svg
          viewBox="0 0 24 24"
          className="check-draw check-draw--slow h-8 w-8"
          fill="none"
          stroke="currentColor"
          strokeWidth={2.5}
          strokeLinecap="square"
          aria-hidden="true"
        >
          <path d="M5 12.5l4.5 4.5L19 7.5" />
        </svg>
      </span>
      <h3 className="font-display text-h2">{title}</h3>
      <p className="text-body text-muted-foreground">{description}</p>
      <div className="flex w-full flex-col gap-3 sm:flex-row">
        {primaryAction && (
          <Button ref={primaryRef} onClick={primaryAction.onClick}>
            {primaryAction.label}
          </Button>
        )}
        {secondaryAction && (
          <Button variant="secondary" onClick={secondaryAction.onClick}>
            {secondaryAction.label}
          </Button>
        )}
      </div>
    </div>
  );
}
