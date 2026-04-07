

## Plan: Sitter-Profil mit Eltern-Ansicht verknüpfen

### Problem
Der "Profil ansehen"-Button in der Sitter-Suche hat keinen `onClick`/Link — er tut nichts. Die Route `/fachkraft/:id` existiert bereits, aber `SitterDetail.tsx` zeigt nur Dummy-Daten statt echte DB-Daten.

### Änderungen

**1. SitterSuche.tsx — Button verlinken**
- `useNavigate` importieren
- Den "Profil ansehen"-Button mit `onClick={() => navigate(`/fachkraft/${sitter.id}`)}` versehen

**2. SitterDetail.tsx — Echte Daten laden**
- Komplett umbauen: `useParams` für die Sitter-ID, Supabase-Query für `sitter_profiles` mit Join auf `profiles`
- Alle Felder aus der DB laden: Name, Stadt, Bio, Avatar, Stundensatz, Sprachen, Erfahrung, Verifizierung, Haustiere, Nichtraucher, Qualifikationen, Spezialisierungen
- Zusätzlich: Bewertungen aus `reviews` laden und Durchschnitt anzeigen
- Verfügbarkeit aus `availability_slots` laden und als Wochen-Grid darstellen
- Navbar oben einfügen
- Loading- und Error-States einbauen
- "Jetzt anfragen"-Button navigiert zu Nachrichten oder erstellt eine Konversation

### Keine DB-Änderungen nötig
Alle benötigten Tabellen und Spalten existieren bereits.

### Dateien
| Datei | Änderung |
|-------|----------|
| `src/pages/SitterSuche.tsx` | `useNavigate` + onClick auf Button |
| `src/pages/SitterDetail.tsx` | Kompletter Umbau mit echten Supabase-Daten |

