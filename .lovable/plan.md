

## Plan: Eltern-Profil Fixes & Kind-Avatar

### Probleme
1. **Haustiere/Raucher-Toggles** und **Bio-Feld** sind nur im Bearbeitungsmodus klickbar — Nutzer muss erst "Bearbeiten" drücken. Fix: Toggles und Bio immer editierbar machen (ohne extra Bearbeiten-Button), oder den Bearbeitungs-Flow offensichtlicher gestalten. Empfehlung: Toggles immer klickbar, sofort speichern (auto-save bei Toggle-Klick). PLZ/Stadt/Bio behalten den Bearbeiten-Button.
2. **Kind-Avatar fehlt** — `children`-Tabelle hat kein `avatar_url`-Feld. Braucht DB-Migration + Upload-Logik.
3. **Diagnosen-Badges unter Kind entfernen** — die Zeilen 369-380 mit den Diagnose-Badges unter jedem Kind-Eintrag raus.

### DB-Migration
```sql
ALTER TABLE public.children ADD COLUMN IF NOT EXISTS avatar_url text;
```

### Aenderungen in `src/pages/ElternProfile.tsx`

**1. Toggles (Haustiere/Raucher) immer klickbar**
- `disabled` entfernen bei ToggleChip
- Bei Klick sofort `supabase.from("profiles").update(...)` ausfuehren (auto-save)
- Kein Bearbeiten-Modus noetig fuer Toggles

**2. Bio-Feld editierbar**
- Bio-Textarea ebenfalls immer editierbar (oder zumindest den Bearbeiten-Button auffaelliger machen)
- Alternativ: Bio bekommt eigenen kleinen Speichern-Button der nur erscheint wenn Text geaendert wurde

**3. Kind-Avatar**
- Pro Kind ein kleines Avatar-Bild (rund, links neben dem Namen)
- Upload via Klick auf Avatar-Platzhalter (aehnlich wie Profil-Avatar)
- Speichert in `avatars`-Bucket unter `children/{childId}/...`
- Avatar-URL in `children.avatar_url`

**4. Diagnosen unter Kind entfernen**
- Die Diagnose-Badges (Zeilen 369-380) unter jedem Kind-Eintrag entfernen
- Nur Name, Geburtsjahr, Pflegegrad, Versicherungsnummer bleiben

**5. Type-Casts entfernen**
- `(p as any).has_pets` durch `p.has_pets` ersetzen (Types sind aktualisiert)
- `as any` beim Update entfernen

### Dateien
- DB-Migration: neue Spalte `avatar_url` auf `children`
- `src/pages/ElternProfile.tsx`: alle oben genannten Aenderungen

