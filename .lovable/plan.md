

## Plan: Krankenkassen-Wegweiser, Verfalls-Wächter, Status-Tracker & Referral

### 1. Krankenkassen-Wegweiser (neue Komponente `InsuranceContactCard.tsx`)

Eine kleine Lookup-Karte mit Top-Pflegekassen und ihren Adressen für Leistungsanträge.

**Daten** (statische Konstante in `src/lib/insuranceContacts.ts`):
```ts
{
  key: "tk", label: "Techniker Krankenkasse (TK)",
  address: "Techniker Krankenkasse\nPostfach 25\n78313 Radolfzell",
  email: "service@tk.de"
},
// AOK Bayern, Barmer, DAK, IKK classic — je mit Postanschrift + Email
```

**UI** im BudgetActionCenter (neuer Block `📬 Wohin mit dem Antrag?` direkt unter „Eingereichte Anträge"):
- Dropdown („Wähle deine Krankenkasse"), Default = `effectiveKasse` aus `selectedChild`
- Bei Auswahl: Adresse als kopierbare Box + Buttons:
  - **`Adresse kopieren`** (Clipboard API)
  - **`Per E-Mail einreichen`** → öffnet `mailto:{email}?subject=Leistungsantrag {Kindname}&body=...` (nur wenn Email vorhanden, sonst disabled mit Tooltip)
- Wenn Kasse nicht in Liste: freundlicher Hinweis „Adresse für deine Kasse nicht hinterlegt — bitte Anschreiben prüfen"

### 2. 125€ Verfalls-Wächter (`EntlastungsbetragGuard.tsx`)

Berechnet ungenutztes Vorjahres-Guthaben des Entlastungsbetrags (125 €/Monat = 1.500 €/Jahr) und warnt bis 30.06.

**Logik** (im Budget-Center, oberhalb von „Anträge & Formulare"):
1. Lade alle `billing_history`-Einträge des Vorjahres mit `billing_type = 'entlastungsbetrag'` ODER (vereinfacht für jetzt, da kein Typ-Feld auf billing_history): nutze `manual_trackings` + `bookings` mit `period_start` im Vorjahr.
2. **Vereinfachung:** Wir nutzen `profile.external_spent` + die Summe aller Vorjahres-Submissions (`billing_submissions.amount` JOIN `billing_history` WHERE period_start in Vorjahr) als „verbraucht".
3. Verfügbar Vorjahr: `1500 - verbraucht`. Nur anzeigen wenn `> 0` UND aktuelles Datum vor 30.06.
4. Banner (gelb/amber):
   > ⏳ **Achtung:** Du hast noch **{Summe} €** Entlastungsbetrag aus {Vorjahr}. Nutze sie bis zum **30.06.{Jahr}**, bevor sie verfallen!

**Hinweis zur Genauigkeit:** Da der Entlastungsbetrag nicht klar von Verhinderungspflege getrennt getrackt wird, nutzen wir eine konservative Heuristik (volle 1.500 € als Basis, abzüglich aller im Vorjahr eingereichten Beträge). Ein kleiner Info-Tooltip „Schätzung — bitte mit deiner Kasse abgleichen" macht das transparent.

### 3. Status-Tracker im Archiv

Erweitert `SubmittedBillingsList.tsx` und `billing_history` um einen Status pro Antrag.

**DB-Migration:**
```sql
ALTER TABLE billing_history 
  ADD COLUMN submission_status text NOT NULL DEFAULT 'generated'
  CHECK (submission_status IN ('generated', 'submitted', 'paid'));
ALTER TABLE billing_history ADD COLUMN paid_at timestamptz;
```
(`is_paid` bleibt unangetastet — die neue Spalte ist die Quelle der Wahrheit.)

**UI in `SubmittedBillingsList`:**
Pro Zeile ein klickbares Status-Pill, das durch die 3 Stati cycled:
- 🔵 **Generiert** (slate) — Default
- 🟡 **Eingereicht** (amber) — User hat Brief/Email versendet
- 🟢 **Bezahlt** (emerald) — Geld ist da → triggert `confetti({ particleCount: 80, spread: 70 })` einmalig + Toast „🎉 Geld ist da! Glückwunsch!"

Beim Wechsel auf `paid` setzen wir auch `paid_at = now()` und `is_paid = true` (Backwards-Kompat).

### 4. Referral-Card (`ReferralCard.tsx`)

Kleine, freundliche Karte am Ende des Budget-Centers (unterhalb „Anträge & Formulare"):

```
💛 Teile inkludly mit anderen Pflegeeltern
[Button: ✨ Jetzt teilen]
```

Klick → Web Share API mit Fallback auf Clipboard:
```ts
const text = "Ich habe gerade mein Sitter-Budget mit inkludly optimiert und den Rentenantrag in 2 Min. fertig gemacht. Schau dir das mal an!";
const url = window.location.origin;
if (navigator.share) await navigator.share({ title: "inkludly", text, url });
else { await navigator.clipboard.writeText(`${text} ${url}`); toast.success("Link kopiert!"); }
```

### Betroffene Dateien

| Datei | Änderung |
|---|---|
| `src/lib/insuranceContacts.ts` | **NEU** — TK, AOK Bayern, Barmer, DAK, IKK classic mit Adresse + Email |
| `src/components/InsuranceContactCard.tsx` | **NEU** — Dropdown + Adresse + Kopieren + mailto |
| `src/components/EntlastungsbetragGuard.tsx` | **NEU** — Vorjahres-Banner mit Heuristik |
| `src/components/ReferralCard.tsx` | **NEU** — Web Share / Clipboard-Fallback |
| `src/components/SubmittedBillingsList.tsx` | + Status-Pill (cycle), Konfetti bei „Bezahlt", Persistierung |
| `src/pages/BillingAssistant.tsx` | Einbindung der 4 neuen Komponenten an passenden Stellen |
| `supabase/migrations/...` | `billing_history.submission_status` + `paid_at` |

### Design-Prinzipien (überall)
- Pill-/Pill-Toggle-Style mit Emoji + 1 Wort statt Lauftext
- Banner & Karten in `rounded-[2rem]`, weiche Pastell-BG, konsistent mit bestehendem Look
- Alle neuen Komponenten sind self-contained und laden ihre eigenen Daten

