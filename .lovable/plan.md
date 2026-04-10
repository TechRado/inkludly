

## Plan: PDF automatisch herunterladen nach Erstellung

### Problem
Die `generatePDF`-Funktion (Zeile 439-602) speichert das PDF nur als Blob im State, triggert aber keinen Browser-Download. Der einzige Download-Button ist in der eingeklappten E-Mail-Sektion versteckt.

### Lösung

**1. Auto-Download nach PDF-Erstellung** (Zeile ~598, vor `setShowSuccessModal`)

Direkt nach `setGeneratedPdfBlob(pdfBlob)` den Download automatisch auslösen:
```typescript
const url = URL.createObjectURL(pdfBlob);
const a = document.createElement("a");
a.href = url;
a.download = filename;
document.body.appendChild(a);
a.click();
document.body.removeChild(a);
URL.revokeObjectURL(url);
```

**2. Download-Button im Erfolgs-Modal** (Zeile ~1161-1177)

Einen zusätzlichen "Leistungsnachweis herunterladen"-Button im Success-Modal einfügen, falls der automatische Download geblockt wurde (Pop-up-Blocker etc.).

### Dateien
- `src/pages/BillingAssistant.tsx` — 2 Stellen: auto-download in `generatePDF`, Button im Success-Modal

### Keine DB-Änderungen

