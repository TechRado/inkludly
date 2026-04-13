

# PLZ-basiertes Matching: Bestandsaufnahme & Verbesserungen

## Was bereits existiert

Die meiste Infrastruktur ist **schon vorhanden**:

| Anforderung | Status |
|---|---|
| PLZ-Geodaten-Tabelle | ✅ `plz_geodata` mit **9.987 Einträgen** (plz, lat, lon) |
| Haversine-Distanzberechnung | ✅ Client-seitig in `useChildMatching.ts` + SQL-Funktion `calculate_distance_km` |
| Radius-Check binär | ✅ `dist <= sitter.max_radius_km` → radiusOk |
| Datenschutz (nur PLZ) | ✅ Keine Adressen gespeichert |

## Was verbessert werden kann

### 1. PLZ-Tabelle umbenennen / konsolidieren
Die bestehende `plz_geodata` kann bleiben — eine neue `german_zip_codes` Tabelle wäre redundant. Stattdessen prüfen wir ob die ~9.987 Einträge alle deutschen PLZ abdecken (Deutschland hat ~8.200 einzigartige 5-stellige PLZ, die Tabelle hat auch 4-stellige Einträge). **Kein Schema-Change nötig.**

### 2. Matching server-seitig (optional, empfohlen)
Aktuell wird die gesamte `plz_geodata`-Tabelle (9.987 Rows) + alle Sitter client-seitig geladen und im Browser berechnet. Das skaliert schlecht.

**Verbesserung**: Eine SQL-Funktion `get_matching_sitters(parent_plz TEXT, care_needs TEXT[])` die:
- PLZ → Koordinaten auflöst
- Distanz serverseitig berechnet mit der existierenden `calculate_distance_km`-Funktion
- Nur Sitter zurückgibt die `distanz <= max_radius_km`
- Skill-Abdeckung prüft

→ Statt ~10.000 Rows + alle Sitter laden, kommt nur das gefilterte Ergebnis zurück.

### 3. Frontend anpassen
- `useChildMatching.ts`: Statt 4 parallele Queries + Client-Berechnung → einen einzigen RPC-Call `supabase.rpc('get_matching_sitters', { ... })`
- `plzData` State und `haversineKm` Funktion entfernen
- Ergebnis enthält bereits `radiusOk`, `skillsOk`, `isFullMatch`

## Vorgeschlagener Ansatz

Da das System **bereits funktioniert**, schlage ich vor:

**Phase 1 (jetzt)**: Keine Änderung — das bestehende System ist korrekt und funktional.

**Phase 2 (Performance-Optimierung)**: Server-seitige SQL-Funktion erstellen, wenn die Anzahl der Sitter/PLZ-Daten wächst.

Soll ich Phase 2 direkt umsetzen, oder reicht der aktuelle Stand?

## Dateien
- `src/hooks/useChildMatching.ts` — ggf. auf RPC umstellen
- Migration — ggf. SQL-Funktion `get_matching_sitters` erstellen

