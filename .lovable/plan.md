
## Ziel

Die Signatur-Sektion auf `/eltern/profil` rechtlich korrekt und unmissverständlich formulieren. Aktuell suggeriert „Optional … für eigene Zwecke", die Unterschrift sei verzichtbar — das ist für §39-SGB-XI-Abrechnungen irreführend.

**Wichtige Klarstellung vorab:** Der bestehende Abrechnungs-Flow (Pflegekasse) ist technisch bereits korrekt — er nutzt `SubmitConfirmationModal` + `confirmation_logs` (Name + Timestamp + IP + SHA-256-Hash des PDFs). Das ist die rechtsgültige „elektronische Bestätigung" und ersetzt eine handschriftliche Unterschrift im PDF. Geändert wird daher **nur die Kommunikation** auf der Profilseite, nicht die Logik.

## Änderungen (nur `src/pages/ElternProfile.tsx`, Zeilen 661–711)

### 1. Section-Label umbenennen
- Alt: `label="Unterschrift (optional)"`
- Neu: `label="Deine Unterschrift"`
- Icon-Farbe bleibt.

### 2. Amber-Warnbox entfernen
Der Satz „Anträge werden über elektronische Bestätigung autorisiert — keine Unterschrift im PDF nötig" wird ersatzlos gestrichen. Er widerspricht dem späteren §126-BGB-Hinweis und vermittelt fälschlich „Unterschrift = unnötig".

### 3. Erklär-Text ersetzen
Statt „Optional: Zeichne deine Unterschrift für eigene Zwecke." kommt ein klarer Block, der die zwei Wege benennt:

```
Für Pflegekassen-Abrechnungen (§39 SGB XI) ist eine
Unterschrift beider Parteien erforderlich. Du hast zwei
gleichwertige Optionen:

✓ Digital bestätigen (empfohlen)
  Beim Abschicken jeder Abrechnung bestätigst du mit Name +
  Zeitstempel + IP + PDF-Hash. Das ist rechtsgültig — eine
  zusätzliche gezeichnete Unterschrift ist nicht nötig.

✍ Handschriftlich auf eigenen Belegen
  Wenn du deine Unterschrift unten zeichnest, kannst du sie
  auf ausgedruckte Belege oder den DRV-V0060-Antrag
  übertragen (dort ist Handschrift Pflicht, §126a BGB).
```

Umsetzung: ein `<div>` mit `bg-sky-50 border border-sky-200 rounded-xl p-3 text-sm text-sky-900 space-y-2 mb-4` (semantisch konsistent mit `SignatureLegalHint`).

### 4. `SignatureLegalHint variant="full"` immer rendern
Aktuell wird er nur im `SignaturePad` angezeigt (also bevor gezeichnet wurde). Im „Unterschrift bereits gespeichert"-Zweig fehlt er. Den Hint **außerhalb** des `signatureData ? … : …`-Branches einmal rendern, damit er in beiden Zuständen sichtbar ist.

### 5. „Löschen & neu zeichnen"-Button: Tap-Target + Stil
Aktuell ein nackter `<button>`-Text. Ersetzen durch:
```
className="inline-flex items-center min-h-11 px-3 -mx-3 text-xs font-bold text-rose-600 hover:text-rose-700 rounded-lg"
```
(44 px Mindesthöhe, kein neues Verhalten).

### 6. Optional kleiner Header über dem Canvas (bei nicht-vorhandener Unterschrift)
Über `<SignaturePad>` ein `<p className="text-xs font-bold uppercase text-slate-500 tracking-widest mb-2">Unterschrift zeichnen (optional)</p>`, damit klar bleibt: dieser Canvas selbst ist optional — Pflicht ist die Bestätigung im Abrechnungs-Flow.

## Bewusst NICHT geändert

- **Keine** Logik-Änderungen: kein neues Pflichtfeld, keine zusätzliche Validierung, keine DB-Migration, keine Änderung an `SubmitConfirmationModal`, `BillingAssistant`, `AntragVerhinderungspflege` oder `confirmation_logs`.
- `SignatureLegalHint.tsx`, `SignaturePad.tsx`, `DsgvoNotice.tsx` bleiben unverändert (sind bereits korrekt).
- `BillingAssistant`-Wording bleibt — dort wird die digitale Bestätigung im richtigen Kontext (Pflegekasse) korrekt genutzt.
- Keine Änderungen am DRV-V0060-Flow (`AntragVerhinderungspflege.tsx`) — der Hinweis auf Pflicht-Handschrift kommt automatisch über `SignatureLegalHint`, der dort bereits korrekt eingebunden wird.

## Geänderte Dateien
- `src/pages/ElternProfile.tsx` (nur Copy + Markup im Section-Block ~Zeilen 661–711)
