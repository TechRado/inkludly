
## Triple-Match System: Zeit, Ort & Qualifikation

### 1. Datenbank-Migration
- **Neue Tabelle `sitter_time_slots`**: `sitter_profile_id`, `day_of_week` (0-6), `time_slot` (enum: `vormittags`, `nachmittags`, `abends`)
- **Neue Spalte `sitter_profiles.max_radius_km`**: integer (5, 10, 25, 50), Default 10
- **Neue Tabelle `plz_geodata`**: `plz` (text, PK), `lat` (numeric), `lon` (numeric) – für PLZ→Koordinaten Lookup
- **Neue DB-Funktion `calculate_distance_km`**: Haversine-Formel zwischen zwei PLZ-Koordinaten
- RLS-Policies für neue Tabellen

### 2. PLZ-Geodaten befüllen
- Deutsche PLZ-Koordinaten via Edge Function oder Seed-Daten laden
- Einfache Geocoding-Lösung: PLZ-Mittelpunkt-Koordinaten

### 3. UI-Änderungen

**Sitter-Profil (`SitterProfile.tsx`)**:
- Interaktive 7×3 Wochenübersicht (Mo-So × Vormittags/Nachmittags/Abends) als Checkbox-Grid
- Dropdown für max. Einsatzradius (5/10/25/50 km)
- PLZ ist bereits vorhanden

**Eltern-Suche (`SitterSuche.tsx`)**:
- PLZ-Eingabe + Radius-Dropdown als Filter
- Zeitfenster-Filter (gleiche 7×3 Grid, kompakter)
- Triple-Match-Score Anzeige pro Sitter-Karte

### 4. Triple-Match Logik
- **Qualifikation (40%)**: Anteil der Kind-Bedürfnisse, die der Sitter abdeckt
- **Zeit (30%)**: Überlappung der gewünschten Zeitfenster mit Sitter-Verfügbarkeit  
- **Ort (30%)**: Binär (im Radius = volle Punkte) + Bonus für Nähe
- Gesamtscore als Prozent auf der Sitter-Karte anzeigen

### 5. Reihenfolge
1. DB-Migration (Tabellen + Funktion)
2. PLZ-Geodaten laden
3. Sitter-Profil: Zeitfenster-Grid + Radius
4. Suche: Filter + Triple-Match Score
5. Sitter-Karten: Match-Rating Badge
