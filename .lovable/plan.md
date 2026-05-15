# DRV-Online-Portal Guide in PensionApplicationView

Ziel: Nach dem Generieren der PDFs (oder als ausklappbarer Block immer sichtbar) bekommt die Nutzerin einen klaren Schritt-für-Schritt-Leitfaden, wie das vorbefüllte V0060 über das DRV-Online-Portal eingereicht wird – inkl. Direktlink, Vorbereitungs-Checkliste und Einreichungs-Schritten.

Reine UI-Ergänzung in `src/pages/PensionApplicationView.tsx`. Keine Business-Logik, keine Datenbank-, PDF- oder Routing-Änderungen.

## Was gebaut wird

**1. Neue Komponente `src/components/pension/DrvPortalGuide.tsx`**

Eigenständige, in sich geschlossene UI-Komponente (damit `PensionApplicationView.tsx` nicht weiter wächst). Enthält:

- **Header-Block** mit Icon (Landmark / ExternalLink), Titel „So reichst du das V0060 online ein" und Subtitle „3 Minuten, komplett digital".
- **Vorbereitungs-Checkliste** (vor dem Klick): interaktive Checkboxen, lokaler State (kein Persist), nur visuelle Hilfe:
  1. V0060-PDF heruntergeladen und auf Richtigkeit geprüft
  2. Anschreiben an Pflegekasse separat verschickt/vorbereitet
  3. Online-Ausweisfunktion (eID) ODER ELSTER-Zertifikat ODER DRV-Zugangsdaten bereit
  4. AusweisApp geöffnet (falls eID) – Smartphone mit NFC oder Kartenlesegerät
  5. Pflegegrad-Bescheid der Pflegekasse griffbereit
- **Schritt-für-Schritt-Liste** (nummeriert 1–5, vertikal, mit dezenten Connector-Linien):
  1. **Portal öffnen** – Button „DRV-Online-Portal öffnen ↗" → `https://www.eservice-drv.de/eantrag/hinweis-ohne-karte-direkt.seam?formular=v0060` (target=_blank, rel=noopener)
  2. **Login wählen** – Hinweis: eID (Personalausweis), ELSTER-Zertifikat oder DRV-Zugangsdaten anfordern (kleiner Link „Noch keine Zugangsdaten? → drv.de/zugang")
  3. **Formular V0060 auswählen** – „Antrag auf Beiträge zur Rentenversicherung für Pflegepersonen"
  4. **Daten aus dem PDF übertragen** – Hinweis: Felder identisch zu unserem vorausgefüllten PDF nutzen, RV-Nummer + Pflegegrad + Pflegebeginn aus PDF abschreiben
  5. **Absenden & Eingangsbestätigung speichern** – PDF-Quittung herunterladen, Bearbeitungszeit 4–8 Wochen
- **Alternative-Box** unten: „Lieber per Post? V0060 ausdrucken, unterschreiben, an die zuständige DRV-Regionalstelle schicken." mit Link zum DRV-Postanschriften-Finder.
- **Trust-Hinweis** (Footer der Komponente): „inkludly speichert deinen Online-Login nicht – du authentifizierst dich direkt bei der DRV."

Visuelles Design: konsistent mit bestehendem Stil in `PensionApplicationView` (`rounded-[2rem]`, `border-2 border-slate-100`, `font-black`, kleine Type-Größen, `emerald` als Akzent für aktive States, `slate` für Text). Icons aus lucide-react: `Landmark`, `ExternalLink`, `CheckCircle2`, `Mail`, `ShieldCheck`, `ArrowRight`. Keine neuen Farben, keine Tailwind-Config-Änderungen.

**2. Einbindung in `PensionApplicationView.tsx`**

- Den bestehenden kurzen 📬-Hinweis-Block (Zeilen 377–393) durch eine kompaktere Variante ersetzen, die einen „So funktioniert die Online-Einreichung →"-CTA enthält.
- `<DrvPortalGuide />` als ausklappbares Accordion bzw. Collapsible **direkt unter dem Generate-Button** (nach Zeile 624) einfügen, default `defaultOpen={alreadyGenerated}` – also nach dem ersten Generieren automatisch aufgeklappt.
- Zusätzlich: Wenn `alreadyGenerated === true`, sanftes Scroll-/Highlight-Hint („Nächster Schritt: Online einreichen ↓") über dem Guide.

## Technische Details

- Collapsible: vorhandener `@/components/ui/collapsible` (Radix) – kein neues Dependency.
- Checkliste-State: `useState<Record<number, boolean>>` lokal in `DrvPortalGuide`. Kein Persist nötig (Memory: keine Anti-Pattern, ist reine UI-Hilfe).
- Direktlink-Konstante als `const DRV_PORTAL_V0060_URL` oben in der Komponente.
- A11y: Checkboxen via `@/components/ui/checkbox`, korrekte `<label htmlFor>`-Verknüpfung, Schritt-Liste als `<ol>`.
- Externe Links: `target="_blank"`, `rel="noopener noreferrer"`, `aria-label` mit „(öffnet in neuem Tab)".

## Dateien

- **neu**: `src/components/pension/DrvPortalGuide.tsx`
- **edit**: `src/pages/PensionApplicationView.tsx` (Hinweis-Block ersetzen + Guide einbinden)

## Out of Scope

- Keine Backend-/DB-Änderungen.
- Keine Logging-/Tracking-Events.
- Keine i18n (Projekt aktuell deutschsprachig).
- Status der Checkliste wird nicht persistiert (Reload = Reset, bewusst).
