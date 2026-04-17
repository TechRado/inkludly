

## Plan: Abrechnungs-Center reaktivieren & strukturieren

### Status quo
- `/abrechnung` (BillingAssistant.tsx, ParentView) **existiert** und enthält bereits: Budget-Balken (mit 887€-Logik via `boostActive`), Buchungs-Filter, PDF-Export Verhinderungspflege, Email an Krankenkasse, Historie.
- **Fehlt**: 
  - Kein prominenter Nav-Eintrag ("Abrechnung" steht nicht in der Navbar)
  - Kein Stunden-Log-Button für Eltern (ManualTrackingDialog wird nur in SitterProfile genutzt)
  - Kein Button zum Rentenantrag (V0060) PDF-Generator
  - Antrags-Buttons (Verhinderungspflege manuell, Rentenantrag) sind nicht als eigene Sektion gebündelt
- ElternProfile ist bereits sauber (keine Finanz-Logik mehr) ✓

### Änderungen

**1. `src/components/Navbar.tsx` — Nav-Eintrag "Abrechnung" für Eltern**
- Neuer Link `{ label: "Abrechnung", href: "/abrechnung", icon: Receipt }` direkt nach "Mein Dashboard", nur wenn `isEltern`. Eigene Color-Palette (emerald), damit visuell als wichtiges Werkzeug erkennbar.

**2. `src/pages/BillingAssistant.tsx` (ParentView) — Drei klare Sektionen**

Header umbenennen: `Abrechnungs-Center` (statt "Abrechnungstool"), Subtitle: `Budget · Stunden · Anträge`.

Inhalt neu gegliedert (in dieser Reihenfolge, mit großzügigen Abständen `space-y-6`):

a) **Sektion „Mein aktuelles Budget"** — bleibt wie aktuell (großer Sitter-Budget-Balken, Settings-Icon für externe Ausgaben, boost-Logik unverändert).

b) **Sektion „Einsätze loggen"** — neuer Header über dem bestehenden Buchungs-Block. Zusätzlich oben prominenter Sekundär-Button **„Stunden manuell erfassen"** der den `ManualTrackingDialog` öffnet (Import + State `showTrackingDialog`, `onCreated` → `fetchData()`). Darunter unverändert: Filter, Buchungs-Liste, Auswahl, Email-Section.

c) **Sektion „Anträge & Formulare"** — neuer Block ganz unten, klare Card-Optik:
- Button 1: **Antrag Verhinderungspflege (§39 SGB XI)** → `navigate("/antrag-verhinderungspflege")`
- Button 2: **Antrag Rentenversicherung (V0060)** → `navigate("/antrag-rentenversicherung")`
- Kurzer 1-Zeilen-Hinweis je Button, kein Lern-Content.

**3. `src/pages/Dashboard.tsx` — CTA-Label leicht schärfen**
- Bestehender Button `"Einsatz abrechnen"` → Label `"Abrechnungs-Center öffnen"` (kein neuer Code, nur Text), damit Wiedererkennung mit dem Navbar-Eintrag konsistent.

### Was NICHT geändert wird
- ElternProfile (bleibt sauber)
- Budget-Logik / boostActive / 887€-Logik
- PDF-Generatoren, Email-Flow, Buchungs-Filter, Historie
- SitterView in BillingAssistant

### Betroffene Dateien
| Datei | Änderung |
|---|---|
| `src/components/Navbar.tsx` | + Eltern-Nav-Link „Abrechnung" |
| `src/pages/BillingAssistant.tsx` | Header-Text, 3 Sektions-Überschriften, neuer Button „Stunden manuell erfassen" + Dialog, neue Sektion „Anträge & Formulare" mit 2 Buttons |
| `src/pages/Dashboard.tsx` | Nur Button-Label umbenennen |

