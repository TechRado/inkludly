

# Gründer-Story Update: Neuer Text, warmes Design & Footer-Anpassung

## Übersicht
Die bestehende Pionier-Card im Dashboard und Sitter-Dashboard wird mit dem neuen, ausführlicheren Text aktualisiert. Footer-Text wird angepasst. Bestehende Verschlüsselung, Feedback-Dialog und alle Logik bleiben unverändert.

## Keine DB-Änderung nötig
`is_pioneer`, `pioneer_status` und `billing_status` existieren bereits auf `profiles`.

## Änderungen

### 1. Dashboard Welcome-Card (`Dashboard.tsx`, Zeile 101-136)
Aktueller Text wird durch den neuen, längeren Gründer-Text ersetzt:
- "Schön, dass du da bist! 🎉" bleibt als Titel
- Drei Absätze mit dem vollständigen neuen Text (Mental Load, Herzensprojekt, Pionier-Aufruf)
- Gradient wird auf `from-emerald-50/60 to-rose-50/40` (Mint/Rose) angepasst, Border `border-emerald-100`
- Icon-Hintergrund: `bg-emerald-100`, Icon-Farbe: `text-emerald-600`
- Feedback-Button bleibt identisch

### 2. Sitter-Dashboard Welcome-Card (`SitterDashboardView.tsx`, Zeile 212-249)
- Gleicher neuer Text, leicht für Fachkräfte angepasst
- Gleicher Gradient-Wechsel zu Mint/Rose

### 3. Community-Fußzeile (`AppShell.tsx`, Zeile 112-114)
- Text ändern zu: "Von einem Papa für unsere Community. Gemeinsam für unsere besonderen Kinder. 💛"

### 4. Landing-Page Footer (`Footer.tsx`, Zeile 38)
- Gleicher neuer Text in der Community-Zeile

## Betroffene Dateien

| Datei | Änderung |
|---|---|
| `src/pages/Dashboard.tsx` | Welcome-Card Text + Farben aktualisieren |
| `src/components/SitterDashboardView.tsx` | Welcome-Card Text + Farben aktualisieren |
| `src/components/AppShell.tsx` | Footer-Text anpassen |
| `src/components/Footer.tsx` | Footer-Text anpassen |

Bestehende Field-Level-Encryption, FeedbackDialog, Pionier-Badge und alle Supabase-Logik bleiben unverändert.

