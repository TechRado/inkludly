

## Plan: Mail-Text an App-Text angleichen

### Problem
Der "Senden"-Button (mailto, Zeile 1109) verwendet einen kurzen generischen Text:
> "Sehr geehrte Damen und Herren, anbei erhalten Sie den Leistungsnachweis..."

Stattdessen soll der gleiche ausfuehrliche Text verwendet werden, der bereits in der App angezeigt wird (der `emailText` aus Zeilen 411-430).

### Aenderung

**`src/pages/BillingAssistant.tsx`** — Zeile 1109:
- Den hardcodierten `body`-String durch den bereits berechneten `emailText` ersetzen
- `const body = emailText;` statt des kurzen Satzes

Das ist eine einzeilige Aenderung. Der `emailText` ist bereits als `useMemo` verfuegbar und enthaelt exakt den vom User gewuenschten Text mit allen dynamischen Daten.

