

## Plan: PensionApplicationView fokussieren

### Ziel
Auf `/antrag-rentenversicherung` nur noch rentenantrag-relevante Inhalte zeigen — kein 887€-Trick, kein Trade-Off mehr.

### Änderungen in `src/pages/PensionApplicationView.tsx`

1. **Entfernen:**
   - Beam-Logic Box ("Der 887€-Trick")
   - Trade-Off Box ("Tausche 100€ Bargeld gegen 250€ Sitter-Gutschein")
   - Ungenutzte Imports (`Zap`, `Sparkles`)

2. **Hinzufügen** im Header-Block (nach dem bestehenden Erklärtext "Wir füllen für dich das Formular-Monster V0060 aus..."):
   > **Das Ziel:** Die Pflegekasse deines Kindes zahlt für dich Rentenbeiträge, als hättest du einen Job, weil du die Pflege übernimmst. Das kann deine spätere Rente um **mehrere hundert Euro pro Monat** erhöhen.

   Visuell als hervorgehobener Absatz im bestehenden Gradient-Header (z. B. weißer Sub-Block mit emerald-Border).

### Betroffene Datei
| Datei | Aktion |
|---|---|
| `src/pages/PensionApplicationView.tsx` | 2 Hinweis-Boxen entfernen, Ziel-Text in Header einfügen |

### Was NICHT geändert wird
- Formular, PDF-Generierung, DB-Logik, Routing — alles bleibt.

