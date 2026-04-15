

# Pionier-Phase: Pre-Launch Kommunikation

## Übersicht
Kommuniziere die kostenlose Pionier-Phase an allen relevanten Stellen der App. Bestehende Verschlüsselung und Logik bleiben unberührt.

## 1. Datenbank-Migration

Neue Spalte `billing_status` auf `profiles`-Tabelle (nicht neue Tabelle — `profiles` ist bereits das zentrale User-Profil):

```sql
ALTER TABLE profiles ADD COLUMN billing_status text NOT NULL DEFAULT 'pioneer_free';
```

Keine RLS-Änderung nötig — bestehende Profile-Policies decken das ab.

## 2. Pionier-Badge im Header (`AppShell.tsx`)

- Neben dem Logo-Text "inkludly." ein kleines Badge einfügen: `Pionier · Kostenlos`
- Styling: `text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-700`
- Nur sichtbar wenn User eingeloggt ist

## 3. Pionier-Info-Card im Dashboard (`Dashboard.tsx`)

- Neue Card oberhalb der "Nächste Termine" Sektion
- Gradient-Hintergrund (rose → amber, passend zum Branding)
- Sparkles-Icon + Text: "Willkommen bei inkludly! Als Pionier-Nutzer ist die App für dich aktuell komplett kostenlos. Hilf uns mit deinem Feedback, die Pflege-Abrechnung zu revolutionieren."
- Schließbar mit LocalStorage-Key `pioneer_card_dismissed`

## 4. Pionier-Info-Card im Sitter-Dashboard (`SitterDashboardView.tsx`)

- Gleiche Info-Card wie für Eltern, angepasster Text für Fachkräfte

## 5. Onboarding: Neuer Pionier-Step (`Onboarding.tsx`)

- Neuer 5. Step am Ende der Onboarding-Slides hinzufügen:
  - Icon: Sparkles, iconBg: `from-amber-200 to-yellow-200`
  - Title: "Du bist Pionier!"
  - Subtitle: "Alles kostenlos — für immer als Danke."
  - Body: "Wir starten gerade erst. Als Pionier-Nutzer ist inkludly für dich komplett kostenlos. Hilf uns mit deinem Feedback, die beste Plattform für besondere Familien zu bauen."

## 6. Pre-Marketing unter PDF-Export (`BillingAssistant.tsx`)

- Nach dem PDF-Download/Share-Bereich eine dezente Info-Sektion einfügen
- Styling: `bg-gradient-to-r from-violet-50 to-indigo-50 rounded-2xl p-4`
- Text: "Zukünftig wird dieser Service Teil unseres Premium-Pakets sein. Als Pionier sicherst du dir bereits jetzt exklusive Rabatte für den späteren offiziellen Start."
- Kleines Gift/Star-Icon

## Betroffene Dateien

| Datei | Änderung |
|---|---|
| Migration | `billing_status` Spalte auf `profiles` |
| `src/components/AppShell.tsx` | Pionier-Badge neben Logo |
| `src/pages/Dashboard.tsx` | Pionier-Info-Card |
| `src/components/SitterDashboardView.tsx` | Pionier-Info-Card |
| `src/pages/Onboarding.tsx` | Neuer Pionier-Step |
| `src/pages/BillingAssistant.tsx` | Pre-Marketing Sektion unter PDF |

Bestehende Field-Level-Encryption, Supabase-Anbindung und alle bisherige Logik bleiben unverändert.

