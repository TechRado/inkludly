

## Plan: Eltern-Profil komplett umbauen

### Ziel
`ElternProfile.tsx` neu schreiben mit Datenbankanbindung, korrekten Sektionen und dem bestehenden Design-Stil (rounded-[2.5rem], Pastell-Akzente, AnimatePresence).

### Änderungen (nur `src/pages/ElternProfile.tsx`)

**1. Header**: "Familienprofil" statt "Profil & Care". Avatar + Name aus `profiles`-Tabelle. Logout-Button.

**2. Sektion "Familie"** (neue Collapsible-Sektion)
- PLZ (editierbar, aus `profiles.postal_code`)
- Haustiere Ja/Nein (Toggle, gespeichert ggf. in `profiles.bio` oder als neues Feld — prüfen ob `profiles` ein Feld hat, sonst im Bio-Freitext)
- Raucher Ja/Nein (gleiche Logik)
- Da `profiles` keine `has_pets`/`is_smoker` Felder hat, speichern wir diese als JSON in `profiles.bio` oder besser: wir fügen zwei Spalten `is_smoker boolean` und `has_pets boolean` zur `profiles`-Tabelle per Migration hinzu.

**3. Sektion "Kinder"** (statt "Stammdaten Kind")
- Label nur "Kind" (nicht "Stammdaten Kind")
- Liste aller Kinder aus `children`-Tabelle
- Pro Kind: Name, Geburtsjahr, Pflegegrad, Versicherungsnummer
- "Kind hinzufügen"-Button mit Dialog (Name, Geburtsjahr, Pflegegrad, Versicherungsnummer, Krankenkasse)
- Klick auf Kind → `/kind/{id}`

**4. Diagnosen & Details** bleiben als Collapsible-Sektionen, aber werden mit echten `children.diagnoses` verknüpft (pro Kind).

**5. Abrechnungstool**
- Nur Verhinderungspflege anzeigen (Entlastung-Karte entfernen)
- Budget-Anzeige: 1.612 € Jahresbudget, davon verbraucht = Summe aller `completed` Bookings
- Verbrauch wird aus `bookings` berechnet (Status `completed`, `parent_id = user.id`)

### DB-Migration nötig
Zwei neue Spalten auf `profiles`:
```sql
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS has_pets boolean DEFAULT false;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS is_smoker boolean DEFAULT false;
```

### Dateien
- `src/pages/ElternProfile.tsx` — kompletter Neuaufbau
- DB-Migration für `has_pets` und `is_smoker` auf `profiles`

### Design
Gleicher Stil beibehalten: `rounded-[2.5rem]`, `border-[3px]`, `font-black`, Pastell-Icons, `AnimatePresence` für Collapsibles.

