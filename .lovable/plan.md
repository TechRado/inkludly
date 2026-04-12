

# Redesign: Info-Karten → kompakte Boxen mit Info-Tooltip

## Problem
Die beiden Info-Karten (Verhinderungspflege § 39 und Kurzzeitpflege § 42) sind textlastig und überladen. Eltern ohne Vorwissen werden erschlagen.

## Lösung
Zwei kompakte, aufgeräumte Boxen — nur Titel + kleines ⓘ-Icon. Beim Tippen auf ⓘ öffnet sich ein erklärendes Popover/Dialog mit dem vollen Text, Betrag und Erklärung in einfacher Sprache.

## Design (Referenz: Screenshot)

```text
┌─────────────────┐  ┌─────────────────┐
│  ♡               │  │  📈              │
│ Verhinderungs-   │  │ Kurzzeitpflege   │
│ pflege      ⓘ   │  │              ⓘ   │
│ 1.612 €          │  │ +887 €           │
└─────────────────┘  └─────────────────┘
```

Jede Box zeigt:
- Icon (Heart / TrendingUp)
- Kurzer Titel: "Verhinderungspflege" / "Kurzzeitpflege"
- Betrag prominent: "1.612 €" / "+887 €"
- Kleines Info-Icon (ⓘ) rechts oben

Beim Klick auf ⓘ → Dialog/Popover mit:
- Was es ist (einfache Sprache)
- Gesetzliche Grundlage (§ 39 / § 42 SGB XI)
- Voraussetzungen (Pflegegrad 2+, 6 Monate Pflege)
- Hinweis dass der Antragstext automatisch im PDF ergänzt wird (bei Kurzzeitpflege)

## Änderungen

**`src/pages/BillingAssistant.tsx`** (Zeilen ~1271-1298):
- Ersetze die beiden textlastigen `<motion.div>`-Karten durch kompakte Boxen
- Titel + Betrag prominent, Text entfernen
- ⓘ-Button pro Box → öffnet `Dialog` mit verständlicher Erklärung
- Gleiche Farbgebung beibehalten (blau für Verhinderungspflege, grün für Kurzzeitpflege)

