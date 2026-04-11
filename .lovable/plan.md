

## Plan: Budget-Management mit Umwidmungs-Logik in ElternProfile.tsx

### Uebersicht
Die bestehende "Abrechnungstool"-Sektion (Zeilen 519-556) wird zu einem vollstaendigen Budget-Management-System erweitert. Neue DB-Felder speichern `external_spent` und `boost_active` pro Profil.

### DB-Migration

```sql
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS external_spent numeric DEFAULT 0;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS budget_boost_active boolean DEFAULT false;
```

### Aenderungen in `ElternProfile.tsx`

**Neue State-Variablen**
- `editExternalSpent` (string fuer Input)
- `boostActive` (boolean, aus `profile.budget_boost_active`)
- `showBoostModal` (boolean)

**Budget-Logik (Konstanten + Berechnung)**
```
BUDGET_BASE = 1612
BUDGET_BOOST = 887
total = boostActive ? 2499 : 1612
available = total - (externalSpent + completedTotal)
percentage = used / total * 100
barColor = percentage >= 90 ? amber/rose : emerald
```

**Budget-Einstellungen (im isEditing-Modus, innerhalb Billing-Section)**
- Input "Bereits extern genutzt" (Euro-Betrag) — nur im Edit-Modus sichtbar
- Switch "Budget-Boost: Kurzzeitpflege nutzen" — immer sichtbar, Chip-Cloud-Stil
- Info-Icon (i) neben Switch oeffnet Erklaer-Modal

**Visueller Budget-Monitor (ersetzt bestehenden Block Zeilen 529-546)**
- ProgressBar mit dynamischer Farbe (emerald < 90%, amber 90-100%, rose > 100%)
- "Verbraucht: X EUR" vs "Noch verfuegbar: Y EUR"
- Aufschlueeselung: "Davon extern: Z EUR"

**Erklaer-Modal ("Insider-Tipp")**
- Dialog mit Titel "So sicherst du dir 887 EUR extra"
- Erklaertext zu § 42 SGB XI Umwidmung
- Slate-Design, rounded-[2.5rem]

**Erfolgs-Feedback bei Boost-Aktivierung**
- `canvas-confetti` (bereits installiert in BillingAssistant) + Toast "Glueckwunsch! Dein Budget wurde auf 2.499 EUR erhoeht."

**PDF-Erweiterung in BillingAssistant.tsx**
- Beim Generieren des Leistungsnachweises: Wenn `profile.budget_boost_active === true`, fuege Rechtstext-Baustein ein:
  "Ich beantrage hiermit die Verrechnung der Aufwendungen im Rahmen des Kombinationsantrags gemaess § 39 Abs. 2 SGB XI unter Inanspruchnahme von bis zu 50 % der noch nicht genutzten Mittel der Kurzzeitpflege."
- Platzierung: unter Stammdaten, vor der Tabelle

**Speichern**
- `external_spent` und `budget_boost_active` werden mit `handleSaveProfile` gespeichert (Edit-Modus)
- Boost-Toggle speichert sofort (wie has_pets/is_smoker Pattern)

### Dateien

| Datei | Aenderung |
|-------|-----------|
| DB-Migration | `profiles.external_spent`, `profiles.budget_boost_active` |
| `ElternProfile.tsx` | Budget-Sektion erweitern: Einstellungen, Monitor, Modal, Konfetti |
| `BillingAssistant.tsx` | PDF-Rechtstext bei aktivem Boost einfuegen |

### Design-DNA
- Alle neuen Elemente: `border-[3px]`, `rounded-[2.5rem]`, Slate-Farbschema
- Switch im Chip-Cloud-Stil (wie ToggleChip-Pattern)
- ProgressBar: custom div mit `rounded-full`, dynamische Farbe
- Modal: Dialog mit `rounded-[2.5rem]`

