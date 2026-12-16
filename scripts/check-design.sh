#!/usr/bin/env bash
# scripts/check-design.sh  – Design-Token-Wächter. Exit 1 bei verbotenen Mustern.
# Aufruf: npm run check:design   (package.json: "check:design": "bash scripts/check-design.sh")
set -u
fail=0
check() { # $1 = Beschreibung, $2 = rg-Pattern, weitere Argumente = rg-Optionen
  local desc="$1" pat="$2"; shift 2
  local hits
  hits=$(rg -n --pcre2 "$pat" src index.html "$@" || true)
  if [ -n "$hits" ]; then echo "✗ $desc"; echo "$hits" | head -20; fail=1; else echo "✓ $desc"; fi
}
check "Verläufe (bg-gradient, hero-gradient, rainbow)" 'bg-gradient-to-|hero-gradient|rainbow-' --glob '!src/index.css'
check "Glow/Blur/Glas" 'blur-(sm|md|lg|xl|2xl|3xl)|backdrop-blur'
check "Farbige Schatten" 'shadow-(emerald|sky|rose|amber|violet|teal|black|slate)-'
check "Google Fonts / alte Schriften" 'fonts\.googleapis|DM Sans|"Inter"|'"'"'Inter'"'"'|Caveat|font-handwritten'
check "Pixel-Schriftgrößen < 14px" 'text-\[(9|10|11|12|13)px\]'
check "Tailwind-Rohfarben" '\b(bg|text|border|ring|fill|stroke|from|via|to|outline|decoration|divide|placeholder)-(slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-[0-9]{2,3}' --glob '!src/components/ui/chart.tsx'
check "Hex-Farben in TSX" '#[0-9a-fA-F]{6}\b' --glob '*.tsx' --glob '!src/lib/celebrate.ts'
check "Inline-HSL in TSX" 'hsl\((?!var\()' --glob '*.tsx'
check "Startet unsichtbar (opacity 0)" 'initial=\{?\{\s*opacity:\s*0|initial="hidden"|animate-fade-(up|in)' --glob '*.tsx'
check "Emoji in UI-Code" '\p{Extended_Pictographic}' --glob '*.tsx' --glob '!src/pages/Nachrichten.tsx' --glob '!src/components/BookingRequest.tsx' --glob '!src/components/SlotBookingDialog.tsx'
check "Maskottchen/Deko" 'Mascot|InclusionDeco' --glob '*.tsx'
exit $fail
