

# Ausbildung & Zertifikat-Matching für Sitter

## Überblick
Sitter geben ihre Ausbildung(en) an (z.B. Integrationshelfer, Sonderpädagogik). Beim Zertifikat-Upload wählen sie, welcher Ausbildung das Dokument zugeordnet ist. Die KI prüft ob Dokument und Angabe zusammenpassen. In der Dokumentenliste erscheint der Ausbildungstyp statt des Dateinamens.

## Änderungen

### 1. Datenbank

**Neue Tabelle `sitter_educations`** — Sitter können mehrere Ausbildungen angeben:
```sql
CREATE TABLE public.sitter_educations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sitter_profile_id uuid NOT NULL,
  education_type text NOT NULL, -- z.B. 'integrationshelfer', 'sonderpaedagogik'
  label text NOT NULL,          -- Anzeigename z.B. 'Sonderpädagogik'
  created_at timestamptz DEFAULT now()
);
-- RLS: Sitter eigene lesen/schreiben/löschen, öffentlich lesbar
```

**`sitter_documents` erweitern** — neues Feld `education_id` (Referenz auf `sitter_educations`), damit jedes Dokument einer Ausbildung zugeordnet ist:
```sql
ALTER TABLE public.sitter_documents
  ADD COLUMN education_id uuid REFERENCES public.sitter_educations(id),
  ADD COLUMN education_label text; -- Anzeigename für schnellen Zugriff
```

### 2. Sitter-Profil UI (`SitterProfile.tsx`)

**Neuer Bereich "Ausbildung"** (zwischen Skills und Zertifikate):
- Vordefinierte Liste: Integrationshelfer/in, Sonderpädagogik, Heilpädagogik, Heilerziehungspflege, Frühförderung, Erzieher/in, Pflegefachkraft, Sonstiges (Freitext)
- Sitter wählt per Checkbox welche Ausbildungen er/sie hat
- Ausbildungen werden in `sitter_educations` gespeichert

**Zertifikat-Upload erweitern:**
- Vor dem Upload: Dropdown/Select "Wofür ist dieses Zertifikat?" — zeigt nur die vom Sitter angegebenen Ausbildungen
- `education_id` und `education_label` werden beim Insert in `sitter_documents` gespeichert
- An die Edge Function wird `education_label` mitgesendet

**Dokumentenliste:** Statt Dateiname → `education_label` anzeigen (z.B. "Sonderpädagogik")

### 3. Edge Function (`verify-certificate`)

- Neuer Parameter `education_label` empfangen
- System-Prompt erweitern: "Der Sitter gibt an, dieses Dokument belege die Ausbildung: [education_label]. Prüfe ob der Dokumentinhalt damit übereinstimmt."
- Neues Feld im Tool-Schema: `education_match` (boolean) — stimmt Dokument mit angegebener Ausbildung überein?
- Bei `education_match = false`: Confidence-Score automatisch um 20 Punkte senken + Warnung in `ai_recommendation`

### 4. Admin-Ansicht

- Zeigt `education_label` statt Dateiname in der Verifications-Tabelle
- Bei `education_match = false`: Warnung-Badge "Ausbildung stimmt nicht überein"

### 5. Sicherheit
- RLS auf `sitter_educations`: Sitter eigene Einträge CRUD, alle lesen (öffentliches Profil)
- `education_id` auf `sitter_documents` optional (Abwärtskompatibilität)

## Dateien
- 1 SQL-Migration (neue Tabelle + ALTER TABLE)
- `src/pages/SitterProfile.tsx` (neuer Ausbildungs-Bereich + Upload-Dialog mit Dropdown)
- `supabase/functions/verify-certificate/index.ts` (education_label matching)
- `src/pages/Admin.tsx` (education_label + match-Warnung)

