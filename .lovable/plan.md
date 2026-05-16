## Ziel

Mehr Eltern fühlen sich abgeholt → feinere Diagnose-Auswahl, ohne dass das Matching schlechter wird. Sub-Typen-Hierarchie sorgt dafür, dass ein Sitter mit "Autismus-Spektrum" automatisch auch für "Autismus non-speaking" matcht.

## Entscheidungen (aus Rückfragen)

- **Hierarchisch**: Eltern wählen spezifisch (z.B. `autismus_non_speaking`), Sitter wählen meist Oberkategorien (z.B. `autismus_spektrum`). Matching mappt Sub → Parent.
- **Lernbehinderungen raus** (`lernbehinderungen` Enum-Wert wird deprecated, nicht mehr in UI).
- **Schweregrad** als optionales Feld pro `child_care_needs`-Eintrag (mild / moderat / intensiv) — nur Anzeige, **kein** harter Matching-Filter (sonst wieder weniger Matches).

## Neue Diagnosen (Enum-Erweiterung)

Von 22 auf ~30 Werte. Neu hinzu:

**Neurodivergenz & Entwicklung** (+4):
- `autismus_asperger` (Sub von autismus_spektrum)
- `autismus_non_speaking` (Sub)
- `autismus_pda` (Sub)
- `rett_syndrom`, `angelman_syndrom` (seltene Syndrome, hochrelevant)

**Körper & Mobilität** (+2):
- `laehmung` (Para-/Tetraplegie)
- `prothesen_orthesen`

**Sinne & Kommunikation** (+1):
- `sprachstoerungen` (Stottern, Mutismus, schwere Sprachentwicklungsstörung)

**Medizinisch & Komplex** (+1):
- `komplexe_med_beduerfnisse` (Sondenernährung, Trachealkanüle, Heimbeatmung — Oberkategorie)

**Deprecated** (bleibt im Enum aus Datenmigrations-Gründen, aber nicht mehr in UI):
- `lernbehinderungen`

## Hierarchie-Mapping

Neue Datei `src/lib/diagnosisHierarchy.ts`:

```ts
export const DIAGNOSIS_PARENT: Record<string, string> = {
  autismus_asperger: "autismus_spektrum",
  autismus_non_speaking: "autismus_spektrum",
  autismus_pda: "autismus_spektrum",
  // seltene Syndrome rollen nicht auf — eigene Buckets
};

// "Was deckt dieser Sitter-Skill ab?"
export function expandSitterSkill(skill: string): string[] {
  // autismus_spektrum → [autismus_spektrum, autismus_asperger, autismus_non_speaking, autismus_pda]
}
```

## Matching-RPC anpassen

`get_matching_sitters` erweitern: vor dem `m_needs`-Vergleich werden Sitter-Kompetenzen über eine SQL-Helper-Funktion `expand_sitter_competencies(text[])` aufgebläht. Sitter mit `autismus_spektrum` matcht damit auch Eltern, die nur `autismus_non_speaking` angekreuzt haben.

```sql
CREATE FUNCTION expand_sitter_competencies(_comps text[]) RETURNS text[]
-- gibt _comps + alle Sub-Typen zurück, deren Parent in _comps ist
```

## Schweregrad (Anzeige-Layer)

Neue Spalte `child_care_needs.severity` (nullable: `'mild' | 'moderate' | 'intensive'`).

- Eltern können beim Hinzufügen einer Diagnose optional Schweregrad setzen.
- Wird im Sitter-Profil-Detail beim Kind angezeigt ("Autismus non-speaking · intensiv") — hilft Sittern, fundiert zu entscheiden.
- **Kein** Filter, **keine** Score-Auswirkung in V1.

## Scope der Änderungen

### DB-Migration
- Neue Enum-Werte zu `care_need_type`
- Neue Spalte `child_care_needs.severity` (text, nullable)
- Neue SQL-Funktion `expand_sitter_competencies`
- `get_matching_sitters` neu erstellen mit erweiterter Kompetenz-Expansion

### Frontend
- `src/components/CareNeedsSelector.tsx`: neue Items in GROUPS, `lernbehinderungen` raus, optional Schweregrad-Dropdown pro Auswahl
- `src/lib/careNeedLabels.ts`: Labels für neue Werte
- `src/components/SitterSearchFilters.tsx`: neue Werte in Filter-Gruppen
- `src/lib/diagnosisHierarchy.ts`: neu (TS-Pendant zur SQL-Funktion, für UI-Logik)
- `KindDetail.tsx` & `SitterCard.tsx` / `SitterDetail.tsx`: Severity-Badge anzeigen wenn vorhanden

### Sitter-Profil
- Sitter sehen weiterhin die Oberkategorien-Liste (kein neuer Aufwand), Sub-Typen optional als zusätzliche Spezialisierung
- Neuer Hinweis-Text: "Wenn du 'Autismus-Spektrum' wählst, deckst du auch alle Sub-Typen ab."

## Aufwand

~3-5h:
- DB-Migration + RPC-Anpassung: 1h
- Enum/Hierarchie/Labels: 30min
- Selector-UI inkl. Severity: 1.5h
- Filter + Anzeige in SitterCard/KindDetail: 1h
- Test: 30min

## Risiken / nicht im Scope

- **Sitter-Aufklärung**: Bestehende Sitter werden nicht automatisch über Sub-Typen-Match informiert. Kein Push, nur Hinweistext im Profil.
- **Migration alter Daten**: `lernbehinderungen`-Einträge bleiben bestehen (nicht gelöscht), tauchen nur nicht mehr im UI auf. Falls Kinder das gesetzt haben, bleibt's im DB unsichtbar.
- **Severity-Filter** für später V2 — jetzt nur Anzeige.
