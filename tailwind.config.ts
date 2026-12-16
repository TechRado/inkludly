import type { Config } from "tailwindcss";

const c = (name: string) => "hsl(var(--" + name + "))";

export default {
  darkMode: ["class"],
  content: ["./pages/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./app/**/*.{ts,tsx}", "./src/**/*.{ts,tsx}"],
  prefix: "",
  theme: {
    container: {
      center: true,
      padding: { DEFAULT: "1.25rem", md: "2rem", lg: "4rem" },
      screens: { "2xl": "1360px" },
    },
    extend: {
      fontFamily: {
        sans: ["var(--font-sans)"],
        display: ["var(--font-display)"],
        heading: ["var(--font-sans)"], // Bestand, bewusst Sans
        body: ["var(--font-sans)"],
      },
      fontSize: {
        // Bestandsklassen anheben: NICHTS unter 14 px
        xs: ["0.875rem", { lineHeight: "1.35rem" }],   // war 12 px → jetzt 14 px
        sm: ["0.9375rem", { lineHeight: "1.4rem" }],   // war 14 px → jetzt 15 px
        base: ["1rem", { lineHeight: "1.6rem" }],
        // Semantische Stufen
        display: ["var(--text-display)", { lineHeight: "1", letterSpacing: "-0.015em", fontWeight: "400" }],
        h1: ["var(--text-h1)", { lineHeight: "1.05", letterSpacing: "-0.01em", fontWeight: "400" }],
        h2: ["var(--text-h2)", { lineHeight: "1.1", letterSpacing: "-0.01em", fontWeight: "400" }],
        h3: ["var(--text-h3)", { lineHeight: "1.25", letterSpacing: "-0.005em", fontWeight: "600" }],
        h4: ["var(--text-h4)", { lineHeight: "1.35", letterSpacing: "0", fontWeight: "600" }],
        "body-l": ["var(--text-body-l)", { lineHeight: "1.55" }],
        body: ["var(--text-body)", { lineHeight: "1.6" }],
        "body-s": ["var(--text-body-s)", { lineHeight: "1.5" }],
        label: ["var(--text-label)", { lineHeight: "1.3", letterSpacing: "0.01em", fontWeight: "600" }],
        caption: ["var(--text-caption)", { lineHeight: "1.4" }],
      },
      colors: {
        border: { DEFAULT: c("border"), strong: c("border-strong") },
        input: c("input"),
        ring: c("ring"),
        background: c("background"),
        foreground: c("foreground"),
        primary: {
          DEFAULT: c("primary"),
          foreground: c("primary-foreground"),
          hover: c("primary-hover"),
          active: c("primary-active"),
          border: c("primary-border"),
        },
        secondary: { DEFAULT: c("secondary"), foreground: c("secondary-foreground") },
        destructive: { DEFAULT: c("destructive"), foreground: c("destructive-foreground"), muted: c("destructive-muted") },
        muted: { DEFAULT: c("muted"), foreground: c("muted-foreground") },
        accent: { DEFAULT: c("accent"), foreground: c("accent-foreground") },
        popover: { DEFAULT: c("popover"), foreground: c("popover-foreground") },
        card: { DEFAULT: c("card"), foreground: c("card-foreground") },
        link: { DEFAULT: c("link"), hover: c("link-hover") },
        disabled: { DEFAULT: c("disabled"), foreground: c("disabled-foreground") },
        success: { DEFAULT: c("success"), foreground: c("success-foreground"), muted: c("success-muted") },
        warning: { DEFAULT: c("warning"), foreground: c("warning-foreground"), muted: c("warning-muted") },
        info: { DEFAULT: c("info"), foreground: c("info-foreground"), muted: c("info-muted") },
        danger: { DEFAULT: c("danger"), foreground: c("danger-foreground"), muted: c("danger-muted") },
        surface: { raised: c("surface-raised"), sunken: c("surface-sunken") },
        cat: {
          neurodivergence: {
            DEFAULT: "hsl(var(--cat-neurodivergence))",
            foreground: "hsl(var(--cat-neurodivergence-foreground))",
            subtle: "hsl(var(--cat-neurodivergence-subtle))",
            border: "hsl(var(--cat-neurodivergence-border))",
          },
          medical: {
            DEFAULT: "hsl(var(--cat-medical))",
            foreground: "hsl(var(--cat-medical-foreground))",
            subtle: "hsl(var(--cat-medical-subtle))",
            border: "hsl(var(--cat-medical-border))",
          },
          physical: {
            DEFAULT: "hsl(var(--cat-physical))",
            foreground: "hsl(var(--cat-physical-foreground))",
            subtle: "hsl(var(--cat-physical-subtle))",
            border: "hsl(var(--cat-physical-border))",
          },
          senses: {
            DEFAULT: "hsl(var(--cat-senses))",
            foreground: "hsl(var(--cat-senses-foreground))",
            subtle: "hsl(var(--cat-senses-subtle))",
            border: "hsl(var(--cat-senses-border))",
          },
        },
        // DEPRECATED, nur bis PR 7 (Bestandsnutzung), danach löschen:
        trust: { DEFAULT: c("trust"), foreground: c("trust-foreground") },
        sage: { DEFAULT: c("sage"), light: c("sage-light"), foreground: c("sage-foreground") },
        warm: { DEFAULT: c("warm"), foreground: c("warm-foreground") },
        sidebar: {
          DEFAULT: c("sidebar-background"),
          foreground: c("sidebar-foreground"),
          primary: c("sidebar-primary"),
          "primary-foreground": c("sidebar-primary-foreground"),
          accent: c("sidebar-accent"),
          "accent-foreground": c("sidebar-accent-foreground"),
          border: c("sidebar-border"),
          ring: c("sidebar-ring"),
        },
      },
      borderRadius: {
        lg: "var(--radius)", // 8 px
        md: "0.25rem",       // 4 px
        sm: "0.125rem",      // 2 px
        // DEPRECATED Bestand → auf neue Stufen gemappt, in PR 7 ersetzen und löschen:
        card: "var(--radius)",
        pill: "0.25rem",
        chip: "0.25rem",
        item: "0.25rem",
        "2xl": "var(--radius)", // rounded-2xl (sehr häufig) wird zu 8 px
        "3xl": "var(--radius)",
        xl: "var(--radius)",
      },
      borderWidth: { DEFAULT: "1px", control: "1.5px", rule: "2px" },
      boxShadow: {
        // Schatten global neutralisieren; nur schwebende Ebenen nutzen shadow-popover
        sm: "none",
        DEFAULT: "none",
        md: "none",
        lg: "none",
        xl: "none",
        "2xl": "none",
        popover: "var(--shadow-popover)",
      },
      spacing: {
        gutter: "var(--space-gutter)",
        section: "var(--space-section)",
        header: "var(--header-height)",
        "bottom-nav": "var(--bottom-nav-height)",
      },
      maxWidth: {
        layout: "var(--layout-max)",
        measure: "var(--layout-measure)",
      },
      zIndex: {
        header: "20",
        "bottom-nav": "30",
        overlay: "50",
        modal: "51",
        popover: "60", // über Modal, damit Select/Dropdown in Dialogen sichtbar sind
        toast: "70",
        skip: "80",
      },
      transitionDuration: {
        instant: "var(--motion-duration-instant)",
        fast: "var(--motion-duration-fast)",
        base: "var(--motion-duration-base)",
        reveal: "var(--motion-duration-reveal)",
      },
      transitionTimingFunction: {
        standard: "var(--motion-ease-standard)",
        out: "var(--motion-ease-out)",
        in: "var(--motion-ease-in)",
      },
      keyframes: {
        "accordion-down": { from: { height: "0" }, to: { height: "var(--radix-accordion-content-height)" } },
        "accordion-up": { from: { height: "var(--radix-accordion-content-height)" }, to: { height: "0" } },
        "collapsible-down": { from: { height: "0" }, to: { height: "var(--radix-collapsible-content-height)" } },
        "collapsible-up": { from: { height: "var(--radix-collapsible-content-height)" }, to: { height: "0" } },
        "pop-in": { from: { transform: "scale(0.6)" }, to: { transform: "scale(1)" } },
      },
      animation: {
        "accordion-down": "accordion-down var(--motion-duration-base) var(--motion-ease-standard)",
        "accordion-up": "accordion-up var(--motion-duration-base) var(--motion-ease-standard)",
        "collapsible-down": "collapsible-down var(--motion-duration-base) var(--motion-ease-standard)",
        "collapsible-up": "collapsible-up var(--motion-duration-base) var(--motion-ease-standard)",
        "pop-in": "pop-in var(--motion-duration-fast) var(--motion-ease-out)",
        // "fade-up" / "fade-in" ENTFERNT (starteten mit opacity 0)
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
} satisfies Config;
