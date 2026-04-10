

## Plan: Dual-Sided Accounting — Parent & Sitter Views in BillingAssistant

### Uebersicht
Die bestehende `BillingAssistant.tsx` (aktuell nur fuer Eltern) wird um eine Sitter-Ansicht erweitert. Die Seite erkennt die Rolle (`eltern`/`sitter`) und zeigt die passende Ansicht. Zusaetzlich werden fehlende Datenfelder (`parent_iban`, `sitter_address`, `tax_id`) ergaenzt.

### DB-Migration

```sql
-- Neue Felder fuer Eltern
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS iban text DEFAULT '';

-- Neue Felder fuer Sitter
ALTER TABLE sitter_profiles ADD COLUMN IF NOT EXISTS address text DEFAULT '';
ALTER TABLE sitter_profiles ADD COLUMN IF NOT EXISTS tax_id text DEFAULT '';
```

Keine neuen Tabellen noetig — Sitter-Einnahmen werden aus `bookings` (Status `completed`) mit `sitter_profile_id` abgefragt.

### Aenderungen in `BillingAssistant.tsx`

**Rollenweiche (Zeile ~200-208)**
- Statt `!roles.includes("eltern") → navigate("/")` wird geprueft:
  - `eltern` → Parent View (bestehend)
  - `sitter` → Sitter View (neu)
  - Sonst → redirect

**Sitter-Daten laden**
- Eigenes Sitter-Profil via `sitter_profiles` + `profiles` laden (inkl. `address`, `tax_id`)
- Completed Bookings wo `sitter_profile_id` = eigene ID
- Eltern-Name je Booking via Join

**Sitter View UI (neuer Block, ~300 Zeilen)**

1. **Header**: "Einnahmen-Uebersicht" mit Euro-Icon
2. **Dashboard Cards** (2er Grid):
   - "Bestaetigte Einnahmen" (gruen) — Summe aller `completed` Bookings
   - "Ausstehend" (amber) — Summe aller `pending`/`accepted` Bookings
3. **Einsatz-Liste**: Cards mit Toggle "In offiziellem Beleg beruecksichtigen" (default: an). Ausgeklammerte Einsaetze werden nicht in PDF/Summe gezaehlt.
4. **Validierung**: Export-Button disabled wenn `address` oder `tax_id` fehlt, Hinweis-Banner
5. **Button "Download Einnahmen-Beleg"**

**Sitter PDF: Einnahmen-Beleg**
- Header: "Einnahmenbeleg — [Sitter-Name]"
- Stammdaten: Name, Adresse, Steuer-ID
- Tabelle: Datum, Familie, Zeitraum, Stunden, Satz, Summe
- Summenzeile
- Steuer-Hinweis: "Hinweis: Einnahmen aus Betreuungstaetigkeit koennen unter die Uebungsleiterpauschale (§ 3 Nr. 26 EStG) fallen."
- Footer: SpezialSitter Branding

**Web Share API** (beide Views)
- Nach PDF-Erstellung: `navigator.share({ files: [pdfFile] })` wenn verfuegbar
- Fallback: direkter Download (bereits implementiert fuer Parent View)

**Toast-Benachrichtigung**
- Beim Bestaetigen eines Einsatzes durch Eltern: Toast fuer Sitter beim naechsten Laden ("Neuer bestaetigter Einsatz von Familie X")

### Dateien

| Datei | Aenderung |
|-------|-----------|
| `BillingAssistant.tsx` | Rollenweiche, Sitter-Datenabruf, Sitter-View UI, Sitter-PDF, Share API |
| DB-Migration | `profiles.iban`, `sitter_profiles.address`, `sitter_profiles.tax_id` |

### Nicht enthalten (bewusst ausgeklammert)
- ElternProfile.tsx wird **nicht** geaendert (Billing lebt in BillingAssistant)
- Keine Echtzeit-Push-Notifications (nur Toast bei Seitenaufruf)
- IBAN-Feld wird zur `profiles`-Tabelle hinzugefuegt, kann spaeter im Eltern-Profil editierbar gemacht werden

