

# Entfernung von "Benötigte Qualifikation" und "Benötigte Skills" aus Eltern-Sicht

## Änderungen

### 1. `src/pages/KindDetail.tsx`
- **UI entfernen**: Die beiden `SectionCard`-Sektionen "Benötigte Qualifikation" (Zeilen 487-507) und "Benötigte Spezial-Skills" (Zeilen 509-529) komplett löschen
- **State entfernen**: `editRequiredQuals` und `editRequiredSkills` useState-Hooks (Zeilen 171-172)
- **Laden entfernen**: Supabase-Queries für `child_required_qualifications` und `child_required_skills` (Zeilen 187-188), sowie die zugehörigen setState-Aufrufe (Zeilen 216-221)
- **Speichern entfernen**: Die Delete/Insert-Blöcke für beide Tabellen in der Save-Funktion (Zeilen 254-265)
- **Import bereinigen**: `QUALIFICATION_OPTIONS, SPECIAL_SKILLS_OPTIONS` Import und `ShieldCheck` Icon entfernen

### 2. `src/hooks/useChildMatching.ts`
- `required_qualifications` und `required_skills` aus dem `ChildWithNeeds` Interface entfernen
- Supabase-Queries für `child_required_skills` und `child_required_qualifications` entfernen
- Die Maps `skillsByChild` und `qualsByChild` entfernen
- **Matching-Logik vereinfachen**: Prio 1 (Hard Match) basiert nicht mehr auf Kind-Anforderungen. Stattdessen:
  - Sitter-Qualifikationen und Spezial-Skills fließen als Bonus ein (Sitter mit mehr Skills = höherer Score)
  - Die Gewichtung verschiebt sich: Diagnose-Erfahrung wird zur Hauptkomponente
  - Neues Schema: **Diagnose (50%)** + **Standort (25%)** + **Verfügbarkeit (15%)** + **Qualifikations-Bonus (10%)**

### 3. `src/components/SitterCard.tsx`
- `matchedQualifications` und `matchedSkills` Anzeige entfernen (die "✓ Qualifikation:..." und "✓ Kann..." Badges)

### Keine DB-Änderungen
Die Tabellen `child_required_qualifications` und `child_required_skills` bleiben bestehen (kein Datenverlust), werden aber nicht mehr genutzt.

