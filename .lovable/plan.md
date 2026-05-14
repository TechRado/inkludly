## Ziel
Realistische, klar gekennzeichnete KI-Demo-Sitter-Profile anlegen, damit Test-Eltern heute die Suche, Filter, Profil-Details und Favoriten ausprobieren können — ohne dass die Demo-Profile mit echten Sittern verwechselt werden.

## Vorgehen

### 1. Klare Kennzeichnung
- Jeder Demo-Sitter bekommt im `full_name` das Präfix **„[DEMO]"** (z. B. „[DEMO] Lena Hoffmann").
- Bio beginnt mit einem Hinweissatz: *„Demo-Profil zu Testzwecken — keine echte Person. Buchungen werden nicht bearbeitet."*
- `verification_status = 'pending'` und `is_verified = false`, damit kein Vertrauens-Boost suggeriert wird.
- Optional: einheitliches Demo-Avatar (Initialen-Fallback) statt KI-Foto, um Verwechslung mit echten Personen auszuschließen.

### 2. Abdeckung (8 Demo-Sitter)
Vielfalt über Diagnosen/Skills, Settings, PLZ und Erfahrung, damit Filter sinnvoll greifen:

| # | Profil-Schwerpunkt | Care Needs (Beispiele) | Sprachen | Region |
|---|---|---|---|---|
| 1 | Heilpädagogin, Autismus-Spektrum | autism, sensory_processing, communication_support | DE, EN | Berlin |
| 2 | Pflegefachkraft, körperliche Behinderung | mobility_support, feeding_support, medication | DE | Hamburg |
| 3 | Quereinsteigerin, ADHS / Lernhilfe | adhd, learning_difficulties | DE, TR | Köln |
| 4 | Erzieherin, Down-Syndrom | down_syndrome, communication_support | DE | München |
| 5 | Krankenpflegerin, Epilepsie / med. Bedarf | epilepsy, medication, emergency_care | DE, EN | Frankfurt |
| 6 | Logopädie-Studentin, Sprachförderung | speech_therapy, communication_support | DE, AR | Stuttgart |
| 7 | Sozialpädagoge (m), Verhaltensauffälligkeiten | behavioral_support, adhd | DE | Leipzig |
| 8 | Pflegehelferin, mehrfach komplex | multiple_disabilities, mobility_support, feeding_support | DE, RU | Hannover |

(Genaue `care_need_type`-Werte werden vor dem Insert gegen die Enum-Werte aus `care_needs_catalog` verifiziert.)

### 3. Daten, die pro Sitter erzeugt werden
- `profiles` (full_name mit [DEMO], bio, postal_code, city, languages, native_languages, avatar_url=null)
- `sitter_profiles` (hourly_rate 18–32 €, experience_years, max_radius_km, setting_preference, languages)
- `sitter_care_competencies` (3–5 Einträge je Sitter)
- `sitter_special_skills` (1–3 Einträge wo sinnvoll)
- `sitter_educations` (1–2 Einträge)
- `availability_slots` (Mo–Fr 9–17 Uhr Grundverfügbarkeit, damit in Suche/Kalender etwas erscheint)
- **Kein** `auth.users`-Eintrag, **kein** `profiles_private`, **keine** Buchungen/Reviews/Stripe-Daten.

### 4. Wiederherstellbarkeit
- Alle Demo-Profile bekommen `full_name LIKE '[DEMO] %'` → ein einziges Cleanup-Statement entfernt sie restlos:
  ```sql
  DELETE FROM profiles WHERE full_name LIKE '[DEMO] %';
  ```
  (Cascading-Cleanup zusätzlich für `sitter_profiles` und Subtabellen.)
- Cleanup-Snippet liefere ich am Ende der Umsetzung mit, damit du nach der Test-Phase mit einem Klick aufräumen kannst.

### 5. Was ich **nicht** mache
- Keine Auth-User → Demo-Sitter können nicht einloggen (gewollt).
- Keine echten Fotos / KI-generierten Gesichter (Persönlichkeitsrechte, Verwechslungsgefahr).
- Keine Verifizierungs-Badges, keine Bewertungen, keine Buchungs-Historie.
- Keine Veränderung an Such-/Filter-Logik.

## Offene Punkte vor Umsetzung
1. **Anzahl**: 8 Profile ok, oder lieber 5 / 12?
2. **Region-Mix**: Sollen alle in **einer Stadt** liegen (damit Tester:innen in einer PLZ alles sehen) oder bundesweit verteilt wie oben?
3. **Avatar**: Initialen-Fallback (sicher) oder neutrale, klar als Illustration erkennbare Avatare aus `src/assets`?

Sag mir kurz die Antworten zu 1–3, dann setze ich die Migration + Inserts in einem Rutsch um und liefere das Cleanup-Snippet mit.