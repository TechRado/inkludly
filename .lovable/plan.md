

# Erweiterte KI-Dokumentenanalyse: Fallunterscheidung + Skills-Extraktion

## Überblick
Die KI soll zwischen formalen Diplomen und informellen Dokumenten (Arbeitszeugnisse, Fortbildungen) unterscheiden. Bei informellen Dokumenten werden gezielt Praxiserfahrungen und Fachbegriffe extrahiert und als `skills_summary` gespeichert.

## Änderungen

### 1. Datenbank-Migration
Neues Textfeld `skills_summary` in `sitter_verifications` + neues Feld `document_category` (formal/informal):

```sql
ALTER TABLE public.sitter_verifications
  ADD COLUMN IF NOT EXISTS skills_summary text,
  ADD COLUMN IF NOT EXISTS document_category text DEFAULT 'formal';
```

### 2. Edge Function: `verify-certificate` — Erweiterter Prompt + Schema

**System-Prompt erweitern:**
- KI soll zuerst erkennen ob es ein formales staatliches Diplom/Zertifikat oder ein informelles Dokument (Arbeitszeugnis, Beurteilung, Fortbildungsnachweis) ist
- Bei informellen Dokumenten: Deep Analysis nach Praxiserfahrung mit spezifischen Behinderungsbildern
- Extraktion von Fachbegriffen: Autismus-Spektrum, Down-Syndrom, ADHS, Magensonden-Erfahrung, Gebärdensprache, Deeskalationstraining, etc.

**Tool-Schema erweitern** um zwei neue Felder:
- `document_category`: `"formal"` oder `"informal"` 
- `skills_summary`: Kommagetrennte Stichpunkte der erkannten Schwerpunkte/Erfahrungen

**Insert-Statement erweitern** um `skills_summary` und `document_category`.

### 3. Admin-UI: `src/pages/Admin.tsx`

- `VerificationRow` Interface um `skills_summary` und `document_category` erweitern
- In der Verifications-Tabelle: Unter dem Fachkraft-Namen die `skills_summary` als kleine Tags/Badges anzeigen
- `document_category` als Label anzeigen (z.B. "Diplom" vs "Arbeitszeugnis")
- Im Review-Dialog ebenfalls die Skills anzeigen

### 4. Sicherheit
- `skills_summary` ist nur über RLS für Admins und den Sitter selbst sichtbar (bestehende RLS-Policies greifen bereits)
- Original-Dokumente bleiben im privaten `sitter-documents` Bucket (kein public access)
- Keine Änderung an der Bucket-Konfiguration nötig

## Dateien
- 1 SQL-Migration (neues Feld `skills_summary` + `document_category`)
- `supabase/functions/verify-certificate/index.ts` (Prompt + Schema + Insert erweitern)
- `src/pages/Admin.tsx` (UI-Anpassung für skills_summary Anzeige)

