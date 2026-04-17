

## Plan: Pension Application Flow (V0060) + Routing Fix

### Ziel
Eigene Route + Komponente für Rentenantrag, vorausgefülltes V0060-PDF, automatisches Anschreiben, RV-Nummer-Speicherung, Success-Indicator auf Dashboard.

### 1. Datenbank-Migration
Neue Spalten in `profiles` (es gibt keine `parent_profiles`-Tabelle):
```sql
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS rv_number text DEFAULT '';
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS care_start_date date;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS pension_application_generated_at timestamptz;
```

`works_under_30h` und `insurance_number` (Kind via `children`-Tabelle) existieren bereits.

### 2. Routing-Fix
In `src/components/BudgetBoosterCard.tsx`:
- Button "Rentenantrag" → von `/antrag-verhinderungspflege` auf `/antrag-rentenversicherung` umstellen.

In `src/App.tsx`:
- Neue Route `/antrag-rentenversicherung` → `PensionApplicationView`.

### 3. Neue Datei: `src/pages/PensionApplicationView.tsx`

**Struktur (3 Sektionen):**

**a) Empathischer Header / Explainer**
> "Wir füllen für dich das Formular-Monster V0060 aus. Warum? Weil du für deine Herzensarbeit später keine 'Dankeschön-Karte', sondern eine ordentliche Rente verdient hast!"

**b) Formular (mit zod-Validierung)**
| Feld | Typ | Quelle |
|---|---|---|
| RV-Nummer der Pflegeperson | text (12-stellig) | input |
| Kind auswählen | select | `children` |
| Krankenversicherungsnr. des Kindes | text (auto) | `children.insurance_number` |
| Pflege-Startdatum | date | input |
| Bestätigung ≤ 30 Std./Woche | checkbox | `profiles.works_under_30h` |

**c) Generate-Button**
- Validiert via zod
- Speichert RV-Nummer + Startdatum in `profiles`
- Generiert PDF (siehe Punkt 4)
- Setzt `pension_application_generated_at = now()`
- Toast: "Bäm! Dein Antrag ist fertig."

### 4. PDF-Generierung mit `pdf-lib`

Neue Datei `src/lib/generatePensionApplication.ts`:

**Seite 1 — V0060-Formular (programmatisch nachgebaut):**
- Header: "Fragebogen zur Rentenversicherungspflege gem. § 44 SGB XI"
- Felder: Pflegeperson (Name, Adresse, RV-Nr), Pflegebedürftiger (Kind-Name, KV-Nr, Pflegegrad), Startdatum, Bestätigung Arbeitszeit, Datum + Unterschrift-Linie
- Layout: Sauberes A4, 2-spaltig, beschriftete Boxen

**Seite 2 — Anschreiben (CFO-Move):**
> "Sehr geehrte Damen und Herren,
> anbei erhalten Sie den ausgefüllten Fragebogen V0060 zur Rentenversicherungspflege für mein Kind [Name]. Da ich die Pflege seit [Datum] im Umfang von mindestens 10 Stunden/Woche übernehme und weniger als 30 Stunden erwerbstätig bin, bitte ich um Prüfung und Anmeldung bei der Rentenversicherung. Bitte bestätigen Sie mir die Anmeldung schriftlich.
> Mit freundlichen Grüßen, [Name]"

Format: Briefkopf + Datum + Anrede + Body + Signatur-Block.

PDF wird via `Blob` direkt im Browser zum Download bereitgestellt (kein Storage-Upload nötig — Eltern speichern lokal).

### 5. Dashboard Success-Indicator

In `src/components/BudgetBoosterCard.tsx`:
- Wenn `profile.pension_application_generated_at !== null`: kleines grünes Checkmark-Badge neben "Rentenantrag"-Button + Text "Bereits generiert ✓"

### 6. Insider-Humor Texte (UI-Microcopy)

Auf `PensionApplicationView`:
- Tooltip auf RV-Nr: "12-stellig, findest du auf deinem Renten-Bescheid (z.B. 12 345678 A 901)."
- Beam-Logic Hinweis-Box: "Der 887€-Trick: Wir 'beamen' Geld vom 'Heim-Topf' (Kurzzeitpflege) in deinen Sitter-Pot. Legales System-Dribbling für mehr Hilfe zu Hause."
- Trade-Off-Box: "Tausche 100€ Bargeld gegen 250€ Sitter-Gutschein. Netto-Gewinn: +150€ Entlastungswert."

### 7. NPM-Paket
- `pdf-lib` (falls noch nicht vorhanden — prüfen)

### Betroffene Dateien
| Datei | Aktion |
|---|---|
| DB Migration | 3 neue Spalten in `profiles` |
| `src/lib/generatePensionApplication.ts` | Neu — PDF-Builder mit pdf-lib |
| `src/pages/PensionApplicationView.tsx` | Neu — Formular + Generierung |
| `src/App.tsx` | Route `/antrag-rentenversicherung` |
| `src/components/BudgetBoosterCard.tsx` | Button-Route fixen + Success-Checkmark |

### Was NICHT geändert wird
- `careBudgets2026.ts` Logik (bleibt)
- `WelcomeWizard.tsx` (Texte schon empathisch)
- `AntragVerhinderungspflege.tsx` (separater Flow, bleibt erhalten)

