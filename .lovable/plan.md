

# AI-gestützte Zertifikat-Verifizierung für Fachkräfte

## Überblick
Automatisierte Analyse hochgeladener Zertifikate via Lovable AI (Gemini 3 Flash). Sitter laden Dokumente hoch → AI extrahiert Daten + Confidence-Score → Admin prüft und vergibt den blauen Haken.

## Datenbankänderungen

**Neue Tabelle `sitter_verifications`:**
```sql
CREATE TABLE public.sitter_verifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sitter_profile_id uuid NOT NULL,
  document_id uuid NOT NULL,  -- Referenz auf sitter_documents
  full_name text,
  qualification_type text,
  issue_date text,
  issuing_institution text,
  confidence_score integer DEFAULT 0,  -- 0-100
  status text NOT NULL DEFAULT 'ai_checked',  -- ai_checked | verified | rejected
  admin_notes text,
  verified_at timestamptz,
  verified_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.sitter_verifications ENABLE ROW LEVEL SECURITY;
```

RLS-Policies: Sitter sehen eigene, Admins sehen alle und können updaten.

**Enum-Erweiterung `document_status`:** Neuen Wert `ai_checked` hinzufügen, damit `sitter_documents` den AI-Status abbilden kann.

## Edge Function: `verify-certificate`

**`supabase/functions/verify-certificate/index.ts`**

- Empfängt `{ document_id, file_path, sitter_profile_id }`
- Lädt das Dokument aus dem `sitter-documents` Bucket (Signed URL)
- Sendet es an Lovable AI Gateway (Gemini 2.5 Flash — multimodal, für Bild+Text)
- Prompt extrahiert: Name, Qualifikationsart, Ausstellungsdatum, Institution, Confidence-Score
- Nutzt Tool-Calling für strukturierte JSON-Ausgabe
- Speichert Ergebnis in `sitter_verifications`
- Setzt `sitter_documents.validation_status = 'ai_checked'`

## Frontend-Änderungen

### 1. SitterProfile.tsx — Upload-Flow erweitern
- Nach erfolgreichem Upload → Edge Function `verify-certificate` aufrufen
- Ladeanzeige "KI analysiert Zertifikat..."
- Ergebnis-Anzeige: Extrahierte Daten + Confidence-Score als Badge

### 2. Admin.tsx — Neuer Tab "KI-Verifizierungen"
- Neuer Tab neben "Dokumente" und "Nutzer"
- Tabelle zeigt: Fachkraft-Name, Qualifikation (AI-extrahiert), Confidence-Score (farbcodiert), Status
- Zeile aufklappen/Dialog: Alle extrahierten Daten, Original-Dokument ansehen
- Button "Verifizieren ✓" → setzt `sitter_verifications.status = 'verified'` + `sitter_profiles.is_verified = true`
- Button "Ablehnen ✗" → setzt Status auf `rejected`

## Technische Details

- **AI-Modell:** `google/gemini-2.5-flash` (multimodal — kann Bilder und PDFs lesen)
- **Structured Output:** Tool-Calling mit Schema für `full_name`, `qualification_type`, `issue_date`, `issuing_institution`, `confidence_score`
- **Sicherheit:** Edge Function validiert Auth-Token, prüft ob User Sitter-Rolle hat oder Admin ist
- **Dateien:**
  - `supabase/functions/verify-certificate/index.ts` (neu)
  - `src/pages/SitterProfile.tsx` (Upload-Flow erweitern)
  - `src/pages/Admin.tsx` (neuer Tab)
  - 1 Migration für `sitter_verifications` Tabelle + RLS

