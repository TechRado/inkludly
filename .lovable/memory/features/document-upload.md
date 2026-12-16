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

Stand 16.12.2026: Die KI-Prüfung ist aus (`CERTIFICATE_AI_REVIEW_ENABLED` nicht gesetzt). Nichts wird automatisch als geprüft oder verifiziert markiert.
- Führungszeugnis: Admin sieht es ein, speichert nur „eingesehen am / gültig bis“ (`fuehrungszeugnis_sightings`), die Datei wird danach gelöscht. Keine KI, keine Kopie.
- Andere Nachweise: Status „In Prüfung“, Freigabe nur durch einen Menschen.

## Quereinsteiger

- `sitter_profiles.is_career_changer` (boolean)
- Checkbox im Erfahrungen-Bereich des Profils
- Badge "💪 Erfahrene/r Quereinsteiger/in" in SitterCard wenn `is_career_changer && experience_years >= 3`

## Praxiserfahrung im Matching

- Sekundärsortierung nach `experience_years` bei gleichem Match-Score
- Badge "Hohe Praxiserfahrung" wenn `experience_years > 3` und passende Competencies
- Keine Badges mit „verifiziert“ oder „geprüft“ für Selbstangaben oder Referenzen (UWG). Nur Badges mit Datum wie „Führungszeugnis eingesehen am“.
