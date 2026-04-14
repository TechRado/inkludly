

# KI-Vorschläge Design-Upgrade

## Änderungen an `src/components/AiSkillSuggestions.tsx`

### Visuelles Upgrade
- **Container**: Stärkerer Gradient mit subtiler Glow-Border via `shadow-[0_0_20px_rgba(139,92,246,0.12)]`. Etwas mehr Padding (`p-5`).
- **Wand-Icon**: Größer (`w-10 h-10` Container, `w-5 h-5` Icon) mit animiertem Pulse-Effekt via framer-motion.
- **Badges**: Größer (`px-4 py-2`, `text-[13px]`), stärkerer Glow (`shadow-[0_0_12px_rgba(139,92,246,0.25)]`), weicherer Hover mit Scale-Transition (`hover:scale-105`).
- **Sparkles-Animation**: Dezente Rotation via framer-motion `animate={{ rotate: [0, 15, -15, 0] }}` auf dem Sparkles-Icon.
- **Stagger-Animation**: Badges erscheinen nacheinander mit `transition={{ delay: index * 0.08 }}` statt alle gleichzeitig.
- **"Alle übernehmen"-Button**: Gradient-Hintergrund (violett→indigo) statt Outline, weiße Schrift, `rounded-xl`.

### Dateien
- `src/components/AiSkillSuggestions.tsx` — einzige Datei

