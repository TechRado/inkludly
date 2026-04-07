

## Plan: Navigation + Kind-Ansicht fixes

### Problem
1. **ElternProfile** hat keine Bottom-Tab-Navigation (nutzt kein `AppShell`)
2. **Kind-Liste** im Profil zeigt Jahrgang, Pflegegrad, Versicherungsnummer — soll nur Name + Avatar zeigen
3. **KindDetail** ist im alten Design (einfache Cards) und nicht editierbar

### Aenderungen

**1. `src/pages/ElternProfile.tsx`**
- In `AppShell` wrappen (statt eigenes `div`-Layout), damit die Bottom-Tabs erscheinen
- Bei den Kind-Eintraegen die Badges fuer Jahrgang, Pflegegrad und Versicherungsnummer entfernen — nur Avatar + Name + Chevron bleiben

**2. `src/pages/KindDetail.tsx` — kompletter Neuaufbau**
- Neues inkludly-Design: `rounded-[2.5rem]`, `border-[3px]`, `font-black`, Pastell-Icons, Collapsible-Sektionen (wie im Familienprofil)
- `AppShell` mit `backTo="/eltern/profil"` beibehalten
- **Editierbare Sektionen:**
  - **Stammdaten**: Name, Geburtsjahr, Pflegegrad — inline editierbar mit Speichern-Button
  - **Versicherung**: Krankenkasse, Versicherungsnummer — editierbar
  - **Diagnosen**: Badges mit Toggle-Auswahl (autismus, adhs, etc.)
  - **Kommunikation**: Badges mit Toggle-Auswahl
  - **Pflege-Beduerfnisse**: aus `child_care_needs`
  - **Notizen**: Freitext-Feld
- Avatar-Emoji-Picker (wie im Profil) oben neben dem Namen
- Alle Aenderungen speichern via `supabase.from("children").update(...)`

### Dateien
- `src/pages/ElternProfile.tsx` — AppShell wrappen + Kind-Details entfernen
- `src/pages/KindDetail.tsx` — kompletter Neuaufbau im inkludly-Design mit Editier-Funktionen

### Keine DB-Aenderungen noetig

