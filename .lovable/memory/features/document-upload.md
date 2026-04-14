---
name: Document Upload & Career Changer
description: Extended doc upload (Arbeitszeugnis, Führungszeugnis, Erste Hilfe, Spezial-Zertifikat), AI type-specific analysis, career changer flag, reference verification
type: feature
---
## Dokumenten-Upload Erweiterung

Neben Ausbildungsnachweisen können Sitter jetzt auch hochladen:
- `erste_hilfe_kind` — Erste Hilfe am Kind
- `spezial_zertifikat` — Spezial-Zertifikat (PEG, UK, Autismus)
- `fuehrungszeugnis` — Erweitertes Führungszeugnis
- `arbeitszeugnis` — Arbeitszeugnis / Referenz

## KI-Analyse

Edge Function `verify-certificate` erhält `document_type` Parameter.
- Arbeitszeugnisse → Skills-Extraktion, `verification_source = 'referenz'`
- Führungszeugnisse → Nur Gültigkeitsprüfung
- Andere → Standard-Zertifikatsanalyse

## Quereinsteiger

- `sitter_profiles.is_career_changer` (boolean)
- Checkbox im Erfahrungen-Bereich des Profils
- Badge "💪 Erfahrene/r Quereinsteiger/in" in SitterCard wenn `is_career_changer && experience_years >= 3`

## Praxiserfahrung im Matching

- Sekundärsortierung nach `experience_years` bei gleichem Match-Score
- Badge "Hohe Praxiserfahrung" wenn `experience_years > 3` und passende Competencies
- "Durch Referenz verifiziert" Badges in SitterDetail
