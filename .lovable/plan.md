

# Dokumenten-Upload erweitern & Praxiserfahrung im Matching aufwerten

## Überblick
Vier zusammenhängende Bereiche: (1) Upload-Typen erweitern, (2) KI-Logik anpassen, (3) Matching & SitterCard um Praxiserfahrung ergänzen, (4) Quereinsteiger-Option im Profil.

---

## 1. Upload-Typen erweitern (SitterProfile.tsx)

**Aktuell**: Upload nur möglich, wenn eine Ausbildung (education) ausgewählt ist. Das Select zeigt nur die eigenen `sitter_educations`.

**Änderung**: Neben den Ausbildungen zusätzliche Dokumenttypen im Select anbieten:
- `erste_hilfe_kind` → "Erste Hilfe am Kind"
- `spezial_zertifikat` → "Spezial-Zertifikat (PEG, UK, Autismus)"
- `fuehrungszeugnis` → "Erweitertes Führungszeugnis"
- `arbeitszeugnis` → "Arbeitszeugnis / Referenz"

Die Upload-Logik wird angepasst: Wenn ein "extra" Typ gewählt wird, wird `education_id` = null, `education_label` = der gewählte Label-Text und `document_type` = der gewählte Typ (statt immer "qualification").

**Dateien**: `src/pages/SitterProfile.tsx`

---

## 2. KI-Logik anpassen (verify-certificate Edge Function)

**Änderung**: `document_type` wird als neuer Parameter mitgegeben. Der System-Prompt wird abhängig vom Typ angepasst:
- `arbeitszeugnis`: KI fokussiert auf Extraktion von Praxiserfahrungen, Diagnosen, Tätigkeitsdauer. Statt formaler Verifikation → Skills-Extraktion und Empfehlung.
- `fuehrungszeugnis`: Nur Gültigkeitsprüfung, kein Skills-Matching.
- `erste_hilfe_kind` / `spezial_zertifikat`: Wie bisher, Zertifikat-Analyse.

Bei `arbeitszeugnis`: Erkannte Skills werden automatisch als "referenz_verifiziert" markiert (neues Feld `verification_source` in `sitter_verifications`).

**Dateien**: `supabase/functions/verify-certificate/index.ts`

**Migration**: Spalte `verification_source` (text, default 'formal') zu `sitter_verifications` hinzufügen.

---

## 3. Matching & SitterCard: Praxiserfahrung sichtbar machen

### 3a. SitterCard.tsx
- Wenn Sitter keine formalen Ausbildungen hat aber `experience_years >= 3`: Badge "Expertise: X Jahre Praxis" anzeigen (statt Ausbildungs-Badges).
- Bei Sittern mit `verification_source = 'referenz'` in Verifications: Heart-Icon neben dem Namen.
- Neuer Badge "Hohe Praxiserfahrung" wenn `experience_years > 3` und passende Competencies.

### 3b. SitterDetail.tsx
- Skills-Tags mit Zusatz "(Durch Referenz verifiziert)" wenn `verification_source = 'referenz'`.

### 3c. Matching-Score (DB-Funktion)
**Kein Umbau der DB-Funktion nötig** — die Praxiserfahrung beeinflusst die Sortierung, nicht das binäre Matching. Stattdessen: Frontend-seitige Sortierung innerhalb gleicher Match-Scores nach `experience_years` (höher = weiter oben).

**Dateien**: `src/components/SitterCard.tsx`, `src/pages/SitterDetail.tsx`, `src/pages/SitterSuche.tsx`

---

## 4. Quereinsteiger-Option im Sitter-Profil

**Migration**: Spalte `is_career_changer` (boolean, default false) zu `sitter_profiles` hinzufügen.

**SitterProfile.tsx**: Checkbox im "Erfahrungen"-Bereich: "Ich bin Quereinsteiger/in mit viel Praxiserfahrung". Wird mit `handleSaveAll` gespeichert.

**SitterCard.tsx**: Wenn `is_career_changer = true` und `experience_years >= 3`: Badge "💪 Erfahrene/r Quereinsteiger/in".

**Dateien**: `src/pages/SitterProfile.tsx`, `src/components/SitterCard.tsx`, Migration

---

## Migrationen (2 Stück)

```sql
-- 1. sitter_profiles erweitern
ALTER TABLE public.sitter_profiles
ADD COLUMN is_career_changer boolean NOT NULL DEFAULT false;

-- 2. sitter_verifications erweitern
ALTER TABLE public.sitter_verifications
ADD COLUMN verification_source text NOT NULL DEFAULT 'formal';
```

---

## Dateien-Übersicht

| Datei | Änderung |
|---|---|
| `src/pages/SitterProfile.tsx` | Upload-Select erweitern, Quereinsteiger-Checkbox, `document_type` an Edge Function übergeben |
| `supabase/functions/verify-certificate/index.ts` | `document_type`-Parameter, typ-abhängige Prompts, `verification_source` setzen |
| `src/components/SitterCard.tsx` | Praxis-Badge, Heart-Icon, Quereinsteiger-Badge |
| `src/pages/SitterDetail.tsx` | "Durch Referenz verifiziert" Tags |
| `src/pages/SitterSuche.tsx` | Sekundär-Sortierung nach `experience_years` |
| 2 DB-Migrationen | `is_career_changer`, `verification_source` |

