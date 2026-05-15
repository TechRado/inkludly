# Anti-Bürokratie-Messaging im Pension-Flow

Tonalitäts-Overhaul der `PensionApplicationView` plus zwei neue Stage-Screens (Validating + Success) im „Wir-gegen-die-Bürokratie"-Stil. Reine UI/Copy-Arbeit, keine Logik-Änderungen am Generator, Storage oder Validation.

## Wichtige Anpassungen vs. Spec

**1. Du-Form, nicht Sie-Form.** Die bestehende Seite und die ganze App sind durchgehend in der Du-Form. Wir bleiben dabei (memory: deutsch-sprachig, bestehende Tonalität nicht brechen).

**2. „inkludly" statt „Wir/Plattform"** wo Selbstreferenz vorkommt (memory: Brand-Name kleingeschrieben).

**3. Rentenpunkt-Mathematik korrigieren.** Die Spec rechnet mit „1 Pflegejahr = 1 Entgeltpunkt = ~€115/Monat lebenslang → 10 Jahre = €41.400". Das ist **faktisch falsch** für Beiträge nach §44 SGB XI:

   - Tatsächlich ergibt 1 Pflegejahr je nach Pflegegrad nur **~0,05 (PG2) bis ~0,32 (PG5) Entgeltpunkte**
   - Das liefert (heutiger Rentenwert ~40 €/EP) etwa **2 € bis 13 €/Monat zusätzliche Rente pro Pflegejahr** — exakt das, was unsere bestehende `RENTEN_TABLE` schon korrekt zeigt (+7 € bis +37 € als gerundete Vor-Steuer-Brutto-Werte aus 2026er BMG-Quelle).

   Wir nutzen daher **die echten Zahlen aus `RENTEN_TABLE`** und rechnen Beispiele nach unten echt durch (z.B. PG3 × 10 Jahre = +140 €/Monat lebenslange Rente). Falsche Zahlen würden bei DRV-Vergleich blamabel sein und Vertrauen kosten.

**4. Bürokratie-Witze sparsam.** Spec überdosiert „🇩🇪", „2026, ja absurd". Wir behalten den Spirit, nutzen aber 1–2 dezent platzierte Anti-Bürokratie-Stiche statt Daueranspielung.

**5. „Per Post"-Framing nicht überbetonen.** Wir haben bereits den `DrvPortalGuide` mit Online-Portal-Schritten. Die Success-Page muss beide Wege gleichberechtigt zeigen (Online + Post), nicht nur „Drucker, Umschlag, Briefmarke".

## Was geändert wird

### A. `src/pages/PensionApplicationView.tsx` — Header- & Hint-Copy

- Eyebrow: `Rentenantrag · § 44 SGB XI` → bleibt
- H1 (aktuell): „Die Kasse zahlt deine Rente mit — wir beantragen das für dich."
  → **neu**: „Pflegen ist Arbeit. Der Staat zahlt dafür **deine Rente** mit."
- Sub: „Weil du pflegst, tut der Staat so als hättest du einen Job …" → bleibt sinngemäß, leicht verkürzt mit Anti-Bürokratie-Tag: „Kostenlos. Automatisch. Du musst es nur einmal beantragen — und ja, dafür braucht es ein Formular."
- Renten-Tabelle: Headline ändern auf „**So viel mehr Rente — pro Jahr Pflege**" + Mini-Erklärung „Beispiel: PG 3 × 10 Jahre Pflege = lebenslang **+140 €/Monat** Rente."
- Einreichungs-Hinweis (Zeilen 378–386): Copy auf Anti-Bürokratie-Ton: „📬 Wir füllen das amtliche **DRV-Formular V0060** mit deinen Daten vor — du musst nur unterschreiben und einreichen. Online über das DRV-Portal oder per Post. (E-Mail geht leider nicht — Behörde halt.)"
- Generate-Button-Label: „V0060 + Anschreiben erstellen" → „**Formulare jetzt vorausfüllen**" (klarer was passiert, nicht was die Datei heißt)
- Helper unter Button: kürzer + warm: „Du bekommst zwei PDFs: V0060 für die DRV und ein Anschreiben für deine Pflegekasse. Beide bleiben editierbar — kurz prüfen, fertig."

### B. Validating-State (während `generating === true`)

Aktuell: Loader im Button. **Neu**: vollwertiges Overlay-Card oberhalb des Formulars mit:

- Titel: „⚙️ Bürokratie-Überwindung läuft …" (einziger 🇩🇪-Wink, dezent)
- Stage-Liste mit Live-Status (Daten laden → V0060 befüllen → Anschreiben erstellen → Upload), gespeist aus einem neuen lokalen `progressStage` State (`"loading-data" | "filling-v0060" | "writing-letter" | "uploading" | null`), gesetzt aus den bestehenden try-Blöcken in `handleConfirmed` (kein Logik-Eingriff, nur State-Setzen vor jedem Block).
- Subline: „Das spart dir ~30 Min Tipperei. Hol dir kurz einen Kaffee. ☕"

### C. Success-State (neu, kurz & gefeiert)

Aktuell: einfacher `toast.success` + `setTimeout → /dashboard`. **Neu**: kurzer 2-Sekunden-Erfolgs-Layer (kein Stage-Wechsel, sondern Overlay-Banner oben in der Page) bevor Navigation startet:

- Confetti-Emoji + „🎉 Geschafft! Deine Formulare sind bereit."
- Mini-Recap: „PG {n} × 1 Jahr = +{rente}/Monat lebenslang." (echte Zahl aus RENTEN_TABLE)
- Drei Inline-Buttons: „PDFs erneut laden" / „Online-Leitfaden ansehen" (scrollt zu `DrvPortalGuide`) / „Zum Dashboard"
- `setTimeout`-Auto-Navigate **entfernen** — User entscheidet selbst, wann er weiter will. (Aktuell wird man nach 1.8 s rausgeworfen, was nervig ist, wenn man die Downloads noch braucht.)

Die DRV-Online-Leitfaden-Komponente (`DrvPortalGuide`) bleibt unverändert — sie ist bereits anti-bürokratisch genug und liefert die „Wie reiche ich ein"-Schritte. Die Success-Card verlinkt nur darauf.

### D. Error-State (bleibt funktional, Copy auffrischen)

Bestehender `exportError` ErrorCard mit Retry-Button bleibt. Nur Copy:

- Titel: „Hmm, das Formular hat sich gewehrt." statt aktuell technischem „Export fehlgeschlagen"
- Body: „Bürokratie hat heute gewonnen — aber nur diese Runde. Probier's nochmal:"

## Was **nicht** geändert wird

- `src/lib/fillV0060.ts`, `src/lib/generatePensionApplication.ts` — keine Touch
- `src/components/SubmitConfirmationModal.tsx` — keine Touch (Haftungs-Bestätigung muss formal/seriös bleiben, nicht witzig)
- `src/components/pension/DrvPortalGuide.tsx` — bleibt
- `RENTEN_TABLE` Werte — die sind korrekt
- Validation-Schema, Storage-Upload, `confirmation_logs` — keine Touch
- Routing — bleibt `/eltern/rentenantrag` o.ä.

## Datei-Änderungen

- **edit**: `src/pages/PensionApplicationView.tsx` (Copy + Stage-State + Success-Overlay)

Eine separate `PensionFlowWithMessaging.tsx` wie in der Spec wird **nicht** angelegt — wir bauen die Seite nicht doppelt, sondern ergänzen die existierende. (Memory: keine Parallel-Komponenten ohne Grund.)

## Tone-Guide (für Copy-Entscheidungen)

| ✅ Du | ❌ Sie / Behördensprech |
|---|---|
| „Du musst nur unterschreiben." | „Bitte unterzeichnen Sie." |
| „Behörde halt." | „aufgrund verwaltungstechnischer Anforderungen" |
| „Geschafft!" | „Vorgang abgeschlossen" |
| „+140 €/Monat lebenslang" | „eine Erhöhung der Altersbezüge" |

Keine Cynismus-Eskalation („deutsche Behörden sind kompliziert" etc.) — ein Augenzwinkern reicht.

## Out of Scope für diesen Plan

- Rentenpunkt-Rechner als interaktiver Slider (eigenes Feature)
- A/B-Test-Tracking der Completion-Rate (kein Analytics-Setup heute)
- Confetti-Animation mit lib (`canvas-confetti` etc.) — wir nehmen Emoji + framer-motion bounce, das reicht und spart Bundle
