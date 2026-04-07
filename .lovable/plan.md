

## Plan: Eltern-Profil komplett neu aufbauen

### Problem
`ElternProfile.tsx` wurde versehentlich durch eine statische "Diagnosen & Details"-Komponente ersetzt. Alle Profildaten, Kinder-Informationen und der Logout-Button sind weg.

### Loesung
Die Datei `src/pages/ElternProfile.tsx` komplett neu schreiben — im neuen inkludly-Design (rounded-[1.5rem], Pastell-Akzente, weiche Schatten), aber mit voller Datenbankanbindung.

### Sektionen der neuen Seite

1. **Avatar & Name Header**
   - Profilbild aus `profiles.avatar_url` (Upload-Moeglichkeit via avatars-Bucket)
   - Name, PLZ, Stadt aus `profiles`
   - Editierbar (inline oder Modal)

2. **Allgemeine Infos (editierbar)**
   - PLZ / Stadt
   - Nichtraucher-Haushalt (Toggle)
   - Haustiere (Toggle)
   - Bio / Freitext

3. **Kinder-Bereich**
   - Liste aller Kinder aus `children`-Tabelle (parent_id = user.id)
   - Pro Kind: Name, Geburtsjahr, Pflegegrad, Diagnosen, Kommunikation, Krankenkasse, Versicherungsnummer
   - Klick auf Kind fuehrt zu `/kind/{id}` (KindDetail)
   - Button zum Kind hinzufuegen (Dialog/Modal mit Formular)

4. **Diagnosen & Pflege-Beduerfnisse**
   - Zusammenfassung der Diagnosen aller Kinder als Badges
   - Care-Needs aus `child_care_needs`

5. **Abmelden-Button**
   - `signOut` aus useAuth, wie im SitterProfile

### Daten-Queries
- `profiles` (eigenes Profil, update)
- `children` (alle Kinder des Elternteils)
- `child_care_needs` (pro Kind)

### Design-Stil
- Gleicher Stil wie SitterProfile: `Collapsible`-Sektionen, `rounded-[1.5rem]`, pastellfarbene Icon-Badges, `font-bold`/`font-black` Typografie
- Mobile-first (390px Viewport)

### Dateien
- `src/pages/ElternProfile.tsx` — kompletter Neuaufbau (einzige Datei)

### Keine DB-Aenderungen noetig
Alle Tabellen und Spalten existieren bereits.

