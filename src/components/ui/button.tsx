import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  [
    "relative inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md font-sans font-semibold",
    "border-control border-transparent select-none",
    "transition-[background-color,border-color,color,transform] duration-instant ease-standard",
    "active:scale-[0.97] motion-reduce:transform-none motion-reduce:active:scale-100",
    "focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
    "disabled:pointer-events-none disabled:bg-disabled disabled:text-disabled-foreground disabled:border-transparent",
    "[&_svg]:pointer-events-none [&_svg]:size-5 [&_svg]:shrink-0",
  ].join(" "),
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground border-primary-border hover:bg-primary-hover active:bg-primary-active",
        secondary: "bg-transparent text-foreground border-foreground hover:bg-accent active:bg-surface-sunken",
        outline: "bg-card text-foreground border-input hover:bg-accent active:bg-surface-sunken",
        ghost: "bg-transparent text-foreground hover:bg-accent active:bg-surface-sunken",
        link: "h-auto min-h-11 px-0 bg-transparent text-link underline underline-offset-[0.2em] decoration-1 hover:text-link-hover hover:decoration-2 active:scale-100",
        destructive: "bg-destructive text-destructive-foreground border-destructive hover:bg-destructive/90",
      },
      size: {
        default: "h-12 min-w-11 px-6 text-base",
        sm: "h-11 min-w-11 px-4 text-base",
        lg: "h-14 min-w-11 px-8 text-[1.125rem]",
        icon: "h-12 w-12",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  /** Zeigt Spinner, setzt aria-busy, blockiert Doppelklick; Label bleibt lesbar */
  loading?: boolean;
  /** Text für Screenreader während loading, z. B. "Wird gesendet" */
  loadingLabel?: string;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, loading = false, loadingLabel, children, onClick, type, ...props }, ref) => {
    const classes = cn(buttonVariants({ variant, size, className }), loading && "cursor-progress");
    if (asChild) {
      // onClick wird oben herausgelöst und muss hier ausdrücklich an Slot (→ Kind-Element) gehen.
      // Press-Animation (active:scale) und Fokus-Ring stecken in classes und gehen über className mit.
      return (
        <Slot
          className={classes}
          ref={ref}
          onClick={loading ? undefined : onClick}
          aria-busy={loading || undefined}
          aria-disabled={loading || undefined}
          {...props}
        >
          {children}
        </Slot>
      );
    }
    return (
      <button
        ref={ref}
        className={classes}
        type={loading ? "button" : type}
        onClick={loading ? undefined : onClick}
        aria-busy={loading || undefined}
        aria-disabled={loading || undefined}
        {...props}
      >
        {loading && <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden="true" />}
        {loading && loadingLabel ? loadingLabel : children}
      </button>
    );
  },
);
Button.displayName = "Button";

export { Button, buttonVariants };
