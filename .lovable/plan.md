

# Gründer-Storytelling, Feedback-Kanal, Pionier-Badge & Community-Fußzeile

## Übersicht
Persönliche Gründer-Story authentisch kommunizieren, direkten Feedback-Kanal einrichten, Pionier-Badge im Profil anzeigen und Community-Fußzeile auf allen Seiten ergänzen. Bestehende Verschlüsselung und Logik bleiben unberührt.

## 1. Datenbank-Migration

Neue Spalten auf `profiles`:
```sql
ALTER TABLE profiles ADD COLUMN is_pioneer boolean NOT NULL DEFAULT true;
ALTER TABLE profiles ADD COLUMN pioneer_status text NOT NULL DEFAULT 'Pionier der ersten Stunde';
```

## 2. Dashboard Welcome-Card (`Dashboard.tsx`)

Die bestehende Pionier-Info-Card (Zeile 99-126) wird durch die neue, ausführlichere Gründer-Story ersetzt:
- Gleicher Gradient-Hintergrund, gleiche Schließ-Logik (`pioneer_card_dismissed`)
- Neuer Text: die vollständige persönliche Geschichte (wie im Prompt)
- Button "Feedback direkt an mich" am Ende der Card, öffnet einen Feedback-Dialog

## 3. Neue Komponente: `FeedbackDialog.tsx`

- Dialog mit Textarea "Dein Feedback, deine Idee, deine Kritik..."
- Absenden: Insert in `notifications`-Tabelle mit `user_id` = Admin-User (wird per Env/Hardcode als bekannte Admin-ID gesetzt) + `title: "Feedback von [Username]"` + `body: [Nachricht]`
- Alternativ auch per `messages`-System: Insert in bestehende Admin-Konversation
- Toast-Bestätigung: "Danke! Dein Feedback ist angekommen."
- Styling: warme Pastelltöne, abgerundete Ecken (rounded-3xl)

## 4. Sitter-Dashboard (`SitterDashboardView.tsx`)

- Gleiche Welcome-Card mit Gründer-Story und Feedback-Button (eigener localStorage-Key `pioneer_card_sitter_dismissed`)

## 5. Pionier-Badge im Profil

**Eltern-Profil (`ElternProfile.tsx`):**
- Neben dem Namen/Avatar ein kleines Badge anzeigen: 🛡️ "Pionier der ersten Stunde"
- Nur wenn `profile?.is_pioneer === true`
- Styling: `bg-amber-50 text-amber-700 border border-amber-200 rounded-full px-3 py-1 text-xs font-bold`

**Sitter-Profil (`SitterProfile.tsx`):**
- Gleiches Badge, analog positioniert

## 6. Community-Fußzeile (`AppShell.tsx`)

Dezente Zeile oberhalb der Bottom-Tab-Bar (nur auf eingeloggten Seiten, nicht im Tab-Bereich selbst):
- Text: "Von einem Vater entwickelt, für unsere Community gemacht. Danke, dass du Teil davon bist. 💛"
- Styling: `text-[11px] text-muted-foreground/50 text-center py-3`
- Position: Am Ende des `<main>`-Bereichs, vor dem Tab-Bar

Auch im `Footer.tsx` (Landing Page): Zusätzliche Zeile vor dem Copyright.

## Betroffene Dateien

| Datei | Änderung |
|---|---|
| Migration | `is_pioneer`, `pioneer_status` auf `profiles` |
| `src/components/FeedbackDialog.tsx` | NEU: Feedback-Dialog |
| `src/pages/Dashboard.tsx` | Welcome-Card mit Gründer-Story + Feedback-Button |
| `src/components/SitterDashboardView.tsx` | Welcome-Card + Feedback-Button |
| `src/pages/ElternProfile.tsx` | Pionier-Badge |
| `src/pages/SitterProfile.tsx` | Pionier-Badge |
| `src/components/AppShell.tsx` | Community-Fußzeile |
| `src/components/Footer.tsx` | Community-Zeile |

Bestehende Field-Level-Encryption und alle Supabase-Logik bleiben unverändert.

