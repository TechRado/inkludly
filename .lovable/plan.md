

## Analyse: Abrechnungs-Center — Redundanzen & veraltete Logik

Der Bereich `/abrechnung` ist über die letzten Iterationen organisch gewachsen. Es gibt **zwei parallele Abrechnungs-Workflows**, die sich überlappen, sowie mehrere kleinere Inkonsistenzen.

---

### 🔴 1. Doppelter Abrechnungs-Workflow (größte Redundanz)

Es gibt **zwei voneinander getrennte Wege**, eine Abrechnung zu erstellen:

| Workflow A — „Hauptaktion" | Workflow B — „Buchungen-Sektion" |
|---|---|
| `CreateBillingDialog` (großer grüner CTA „Neue Abrechnung erstellen") | Buchungen anhaken → „PDF erstellen" → `generatePDF()` |
| Schreibt in `billing_history` **+ `billing_submissions`** | Schreibt **nur in `billing_history`** (ohne `billing_submissions`) |
| Markiert Quellen über Submissions als „abgerechnet" | Setzt `bookings.status = 'submitted'` direkt |
| Erscheint in `SubmittedBillingsList` (Sektion oben) | Erscheint nur im **„Archiv"** unten |
| Sitter sieht „Wieder offen"-Logik bei Storno | Sitter sieht keine Submissions → Storno-Tracking unvollständig |

**Folge:** Eltern können dieselben Stunden über zwei Wege abrechnen, mit unterschiedlichen Datenstrukturen und unterschiedlichem Sitter-Feedback.

**Empfehlung:** Workflow B (alte Inline-Logik mit Filter-Chips, Auswahl & PDF-Button) entfernen oder als „Quick-Export" auf reinen PDF-Download ohne DB-Schreibvorgang reduzieren. Workflow A ist die jetzt offizielle Quelle der Wahrheit.

---

### 🟡 2. Doppelte Historien-Anzeige

- `SubmittedBillingsList` zeigt alle Einreichungen mit Status-Chip (Generiert/Eingereicht/Bezahlt) und Storno
- Sektion **„Archiv"** (Zeile 1846-1935) zeigt **dieselben** `billing_history`-Records nochmal mit „Geld erhalten?"-Button und PDF-Download

→ Der „Geld erhalten?"-Button im Archiv ist redundant zum Status-Cycle (`generated → submitted → paid`) in `SubmittedBillingsList`.

**Empfehlung:** Sektion „Archiv" entfernen — `SubmittedBillingsList` ist der modernere Ersatz.

---

### 🟡 3. „An Krankenkasse senden"-Sektion (Workflow B-Reste)

Zeilen 1742-1843: Diese Sektion erscheint nur, wenn Buchungen über Workflow B ausgewählt wurden. Sie ist:
- Tot, sobald Workflow B entfernt wird
- `CreateBillingDialog` hat eigene Versand-Logik (`InsuranceContactCard` direkt darunter erfüllt denselben Zweck)

**Empfehlung:** Mit Workflow B zusammen entfernen.

---

### 🟢 4. Veraltete/ungenutzte Variable

```ts
const boostActive = (profile as any)?.budget_boost_active === true;  // Zeile 1011
```
Wird nirgends mehr in der UI gelesen (nur noch im PDF, Zeile 1204). Kann durch direkten Check im PDF ersetzt werden.

---

### 🟢 5. Inkonsistente Markierungs-Logik

- Workflow B: setzt `bookings.status = 'submitted'`  
- Workflow A: prüft `billing_submissions` zur Filterung der bereits abgerechneten Quellen

→ Buchungen, die über Workflow B als „submitted" markiert wurden, tauchen in Workflow A trotzdem als unabgerechnet auf, weil dort `billing_submissions` als Source-of-Truth gilt. **Datenintegritäts-Risiko.**

---

### Vorgeschlagene Aufräum-Aktion

| # | Aktion | Aufwand |
|---|---|---|
| 1 | **Workflow B entfernen**: Sektionen „Buchungen" (Filter/Selection/PDF-Button) + „An Krankenkasse senden" + zugehörige States/`generatePDF()`/`emailText`/`markBookingsAsSubmitted()` | Groß (~600 Zeilen weg) |
| 2 | **Sektion „Archiv" entfernen** — `SubmittedBillingsList` übernimmt | Klein |
| 3 | `boostActive`-Variable inline ins PDF | Trivial |
| 4 | Filter-Chip Komponente, `KRANKENKASSEN`-Liste, `paidRecords`-State, `markAsPaid()` werden mit Schritt 1+2 obsolet | Mit aufräumen |

**Resultat:** Eine eindeutige UX („Neue Abrechnung erstellen" → `SubmittedBillingsList`), eine einzige Datenquelle (`billing_submissions`), ~700 Zeilen weniger Code, kein Daten-Mismatch mehr.

---

### Frage an dich

Soll ich diese Aufräum-Aktion (insbesondere **Schritt 1: Workflow B entfernen**) als nächsten Plan ausarbeiten? Oder möchtest du Workflow B beibehalten — z.B. als „Schnell-PDF ohne Tracking" für besondere Fälle?

