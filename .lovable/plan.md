

# SitterDetail Synchronisierung mit Matching-Logik

## Änderungen

### 1. Header: Trust Score entfernen, Verified-Hover anpassen
- **Zeile 189**: `TrustScore`-Komponente entfernen
- **VerifiedBadge**: Tooltip-Text ändern zu "✓ Alle Dokumente durch KI-Check und Admin fachlich verifiziert."
- Import von `TrustScore` entfernen

### 2. Qualifikationen: Freitext entfernen
- **Zeile 301-303**: `sitter.qualifications` Freitext-Anzeige entfernen
- **Zeile 296**: Bedingung anpassen (kein `sitter.qualifications` mehr)
- Nur `educations`-Badges + `experience_years` + Referenz-Verifizierungen bleiben

### 3. Fachkompetenzen: Bereits implementiert
- Die ShieldCheck-Logik mit `is_ai_verified` existiert schon (Zeile 339-343) — keine Änderung nötig

### 4. Besonderes: Spezialisierungen entfernen
- **Zeile 364**: `specializations.map(...)` entfernen — zeigt aktuell Dinge wie "autismus buddy", "gebaerdensprache"
- Nur `has_pets` und `is_smoker` Badges bleiben
- State `specializations` und zugehöriger Fetch können entfernt werden

### 5. Verfügbarkeit: TimeSlotGrid statt Uhrzeiten
- **Zeile 80-82**: Statt `availability_slots` die `sitter_time_slots`-Tabelle abfragen (`day_of_week`, `time_slot`)
- **Zeile 369-393**: Verfügbarkeits-Sektion ersetzen durch `TimeSlotGrid` im `readOnly`-Modus
- Import `TimeSlotGrid` hinzufügen

## Dateien

| Datei | Änderung |
|---|---|
| `src/pages/SitterDetail.tsx` | TrustScore entfernen, Qualifikationen-Freitext weg, Spezialisierungen weg, TimeSlotGrid für Verfügbarkeit |
| `src/components/VerifiedBadge.tsx` | Tooltip-Text anpassen |

