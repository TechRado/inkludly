

# KI-gestützte Ausfüllhilfe für Sitter-Kompetenzen

## Überblick
Nach der KI-Dokumentenanalyse werden erkannte Skills als klickbare Vorschläge im Profil angezeigt. Sitter können diese einzeln oder alle übernehmen. Übernommene Skills werden als "KI-verifiziert" markiert und visuell hervorgehoben.

---

## 1. DB-Migration

Neue Spalte in `sitter_care_competencies`:
```sql
ALTER TABLE public.sitter_care_competencies
ADD COLUMN is_ai_verified boolean NOT NULL DEFAULT false;
```

Neue Tabelle für KI-Vorschläge (temporär pro Sitter):
```sql
CREATE TABLE public.ai_skill_suggestions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sitter_profile_id uuid NOT NULL,
  care_need_type care_need_type NOT NULL,
  source_document_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  accepted boolean NOT NULL DEFAULT false
);
ALTER TABLE public.ai_skill_suggestions ENABLE ROW LEVEL SECURITY;
-- RLS: Sitter sehen/löschen eigene Vorschläge
```

---

## 2. Edge Function erweitern (`verify-certificate`)

Nach erfolgreicher Analyse: KI extrahiert zusätzlich ein `suggested_competencies`-Array (aus den `care_need_type`-Werten). Die Funktion mappt `skills_summary`-Stichpunkte auf bekannte `care_need_type`-Werte und schreibt Treffer in `ai_skill_suggestions`.

Außerdem: Wenn ein Sitter einen Skill bereits in `sitter_care_competencies` hat, wird dort `is_ai_verified = true` gesetzt (Upgrade-Logik).

Rückgabe erweitert um `suggested_competencies: string[]`.

---

## 3. UI: KI-Vorschläge im SitterProfile

### Neue Komponente: `AiSkillSuggestions.tsx`
- Wand2-Icon mit "Hokus Pokus! ✨"-Kopfzeile
- Sanft violett leuchtende Badges für jeden Vorschlag
- "Alle übernehmen"-Button
- Einzelklick auf Badge → Skill wird übernommen, Badge verschwindet
- Animation (framer-motion fade-in)

### Integration in SitterProfile.tsx
- Nach `handleFileUpload` AI-Response: Vorschläge in State laden
- Bereich erscheint über dem `CareNeedsSelector` im "Erfahrungen"-Collapsible
- Bei Übernahme: Insert in `sitter_care_competencies` mit `is_ai_verified: true`
- Toast: "Hokus Pokus! ✨ Ich habe X Kompetenzen in deinem Zeugnis gefunden."

---

## 4. Optisches Highlight — Sitter-Sicht

Im `CareNeedsSelector`: Verifizierte Skills (wo `is_ai_verified = true`) erhalten ein kleines Shield-Icon neben dem Label.

---

## 5. Eltern-Sicht (SitterCard + SitterDetail)

- **SitterCard**: Kompetenz-Badges mit Shield-Icon für verifizierte Skills, Tooltip "Fachlich geprüft"
- **SitterDetail**: Badge-Variante "🛡️ Fachlich geprüft" vs. "Selbstangabe" bei den Kompetenzen

Dazu: Abfrage von `sitter_care_competencies.is_ai_verified` in SitterSuche und SitterDetail.

---

## Dateien

| Datei | Änderung |
|---|---|
| DB-Migration | `is_ai_verified` auf `sitter_care_competencies`, neue Tabelle `ai_skill_suggestions` |
| `supabase/functions/verify-certificate/index.ts` | Skills-Mapping, Vorschläge schreiben, Upgrade-Logik |
| `src/components/AiSkillSuggestions.tsx` | Neue Komponente (Wand2, violette Badges, Übernehmen-Logik) |
| `src/pages/SitterProfile.tsx` | Vorschläge laden & anzeigen, Toast mit "Hokus Pokus" |
| `src/components/CareNeedsSelector.tsx` | Shield-Icon für verifizierte Skills |
| `src/components/SitterCard.tsx` | Verifizierte Kompetenz-Badges |
| `src/pages/SitterDetail.tsx` | "Fachlich geprüft" vs. "Selbstangabe" Labels |

