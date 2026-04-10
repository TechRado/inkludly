

## Plan: Abrechnungsarchiv mit PDF-Download

### Problem
Die `billing_history`-Tabelle speichert Metadaten (Betrag, Zeitraum etc.), aber nicht das eigentliche PDF. Das Feld `pdf_file_path` existiert bereits in der Tabelle, wird aber nie befuellt. Es gibt keinen Weg, ein frueheres PDF erneut herunterzuladen.

### Loesung

**1. Storage-Bucket erstellen** (DB-Migration)
```sql
INSERT INTO storage.buckets (id, name, public) VALUES ('billing-pdfs', 'billing-pdfs', false);
```
Plus RLS-Policies: Eltern koennen eigene PDFs lesen/hochladen.

**2. PDF nach Erstellung in Storage hochladen** (`BillingAssistant.tsx`, Zeile ~590-620)
- Nach `doc.output("blob")`: Upload via `supabase.storage.from("billing-pdfs").upload(path, pdfBlob)`
- Pfad-Schema: `{user_id}/{billing_history_id}.pdf`
- `pdf_file_path` in `billing_history` speichern (via Update nach Insert, da wir die ID brauchen)

**3. Abrechnungshistorie mit Download-Button erweitern** (`BillingAssistant.tsx`, Zeile ~1161-1184)
- Jeder History-Eintrag bekommt einen Download-Button (Download-Icon)
- Klick laedt PDF via `supabase.storage.from("billing-pdfs").download(record.pdf_file_path)`
- Falls `pdf_file_path` null (alte Eintraege): Button ausgegraut mit Tooltip "PDF nicht verfuegbar"

**4. Sitter-Ansicht** — Sitter sehen aktuell keine Abrechnungshistorie. Da die Abrechnungen von Eltern erstellt werden und Sitter keinen Zugriff auf `billing_history` haben, wird zunaechst nur die Eltern-Seite erweitert. Sitter-Zugang kann spaeter als separates Feature ergaenzt werden.

### Dateien
- `BillingAssistant.tsx` — PDF-Upload nach Erstellung, Download-Button in Historie
- DB-Migration — Storage-Bucket + RLS-Policies, ggf. Update-Policy fuer `billing_history.pdf_file_path`

### DB-Aenderungen
- Storage-Bucket `billing-pdfs` (privat) mit RLS
- UPDATE-Policy auf `billing_history` fuer `pdf_file_path`-Feld (Eltern eigene Eintraege)

