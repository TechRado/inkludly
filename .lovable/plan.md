# Plan: Offizieller V0060 mit Pre-Fill

## Hintergrund

Die DRV akzeptiert V0060-Anträge nur auf dem amtlichen Formular (Post, persönlich oder DRV-Online-Portal). Unser selbst-gerendertes „Fragebogen V0060" landet faktisch im Papierkorb. Wir liefern stattdessen das **echte DRV-PDF, vorausgefüllt mit den Nutzerdaten**, plus unser bisheriges **Anschreiben an die Pflegekasse** als zweites Dokument.

## Was bleibt, was geht

| Komponente | Status |
|---|---|
| `SubmitConfirmationModal` (Haftungsbestätigung + `confirmation_logs`) | bleibt |
| `generatePensionApplication.ts` → `buildLetterPage` (Anschreiben) | bleibt, wird isoliert |
| `generatePensionApplication.ts` → `buildFormPage` (eigener V0060) | **entfernt** |
| `PensionApplicationView.tsx` Formular + Validierung + private-profile Save | bleibt |
| Storage-Upload nach `billing-pdfs` für Archiv | bleibt |
| Renten-Tabelle / Header / Hinweistexte | Copy wird angepasst auf „offizielles DRV-Formular" |

## Asset-Beschaffung & Hosting

1. Wir laden das offizielle **V0060 PDF** von drv.de herunter (öffentlich, Stand prüfen).
2. Ablage in **`public/forms/V0060_DRV.pdf`** (statisch ausgeliefert, kein Bucket nötig — das Formular ist öffentlich und ändert sich selten).
3. Beim Build wandert es nach `/forms/V0060_DRV.pdf` und wird zur Laufzeit per `fetch` geladen.

## Pre-Fill-Strategie

`src/lib/fillV0060.ts` (neu):

- Lädt `/forms/V0060_DRV.pdf` über `fetch`, parsed mit `pdf-lib` (`PDFDocument.load`).
- Versucht **AcroForm-Pre-Fill** via `pdfDoc.getForm().getTextField(name).setText(value)`.
- Feld-Mapping als Konstante `V0060_FIELD_MAP` (Name → Wert-Resolver). Die echten Feldnamen müssen einmalig per Script (`getForm().getFields().map(f => f.getName())`) ermittelt und ins Mapping eingetragen werden.
- **Fallback**: Hat das offizielle PDF keine AcroForm-Felder (häufig bei DRV-Scans), nutzen wir `page.drawText` an festen Koordinaten — Koordinaten als zweite Konstante `V0060_OVERLAY_COORDS`. Die Koordinaten ermitteln wir einmalig manuell.
- Footer mit Confirmation-Log-ID via bestehendem `drawConfirmationFooterPdfLib`.
- Rückgabe: `Blob`.

`src/lib/generatePensionApplication.ts`:

- `buildFormPage` löschen.
- Public API zu `generatePflegekasseLetter(data)` umbenennen; gibt nur das Anschreiben als `Blob` zurück.

## Flow in `PensionApplicationView.tsx`

```text
User füllt Formular
  → Validierung
  → SubmitConfirmationModal (unverändert, schreibt confirmation_logs)
  → handleConfirmed:
      1. profiles + profiles_private updaten (unverändert)
      2. fillV0060(data, confirmation) → Blob A (offizielles V0060)
      3. generatePflegekasseLetter(data, confirmation) → Blob B (Anschreiben)
      4. Storage-Upload beider Blobs in billing-pdfs/{userId}/confirmations/{logId}/
         (V0060.pdf + Anschreiben.pdf)
      5. confirmation_logs.pdf_file_path → Ordnerpfad
      6. downloadPDF(Blob A, "V0060-DRV-{Kind}.pdf")
      7. downloadPDF(Blob B, "Anschreiben-Pflegekasse-{Kind}.pdf")
      8. Toast + Navigation
```

Bei Fehler in einem der Schritte: bestehendes `exportError`-Pattern mit Retry-Button (unverändert), Stage-Label angepasst (`"Offizielles V0060 vorbereiten"` / `"Anschreiben erzeugen"`).

## Copy-Updates in der UI

- Header-Subtitle ändern: aus „Wir bereiten alles vor" → „Wir füllen das **offizielle DRV-Formular** für dich aus."
- Hinweis-Box (📬) erweitern: „Du erhältst zwei PDFs: das amtliche V0060 für die DRV und ein Anschreiben an deine Pflegekasse. Beide per Post oder über das DRV-Online-Portal einreichen — nicht per Mail."
- Optional kleiner Link: „Alternativ direkt im DRV-Online-Portal einreichen → drv.de" (target=_blank).

## Technische Details

**Asset-Verifikation (vor Implementierung):**
- Mit `pdf-lib` einmalig prüfen: hat das offizielle V0060 AcroForm-Felder? Falls ja → Mapping; falls nein → Overlay-Koordinaten ermitteln.
- Ergebnis bestimmt, ob `fillV0060.ts` den AcroForm-Pfad oder den Overlay-Pfad implementiert (oder beides, mit Auto-Detect).

**Type-Anpassungen:**
- `PensionApplicationData` Interface bleibt — wird von beiden Lib-Funktionen verwendet.
- `generatePensionApplication.ts` exportiert weiterhin `downloadPDF` Helper.

**Keine DB-Migration nötig** — `confirmation_logs.pdf_file_path` kann auf einen Ordner statt einer Datei zeigen, oder wir hängen `/V0060.pdf` als Default-Pfad an (Archiv-View prüfen).

## Testing-Checklist

- [ ] V0060 lädt aus `/forms/`, AcroForm-Felder befüllen sichtbar (oder Overlay an korrekter Position)
- [ ] Confirmation-Footer auf jeder Seite sichtbar
- [ ] Anschreiben-PDF generiert, Pflegekasse-Adresse an korrekter Position
- [ ] Beide PDFs landen in Storage und werden lokal heruntergeladen
- [ ] Retry-Button funktioniert nach simuliertem Storage-Fehler
- [ ] Mobile: Download zweier Dateien hintereinander funktioniert (iOS Safari Edge-Case prüfen)

## Offene Punkte (vor Build klären falls relevant)

- Wer beschafft das offizielle V0060 PDF (drv.de)? Falls du das hochlädst, lege es bitte unter `public/forms/V0060_DRV.pdf` ab. Sonst lade ich die aktuelle Version aus dem DRV-Formular-Center.
- iOS: zwei Downloads in schneller Folge können vom Browser blockiert werden. Falls das Problem auftritt → optional als ZIP zusammenfassen.
