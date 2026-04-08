

## Plan: Favoriten-System für Eltern

### Übersicht
Eltern können Fachkräfte in der Suche und auf deren Profilseite als Favoriten markieren (Herz-Icon). Diese Favoriten erscheinen als eigene Sektion im Eltern-Profil.

### DB-Migration
Neue Tabelle `favorites`:
```sql
CREATE TABLE public.favorites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  parent_id uuid NOT NULL,
  sitter_profile_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (parent_id, sitter_profile_id)
);

ALTER TABLE public.favorites ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Parents can view own favorites" ON public.favorites
  FOR SELECT TO authenticated USING (auth.uid() = parent_id);

CREATE POLICY "Parents can insert own favorites" ON public.favorites
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = parent_id);

CREATE POLICY "Parents can delete own favorites" ON public.favorites
  FOR DELETE TO authenticated USING (auth.uid() = parent_id);
```

### Dateien

**1. `src/components/SitterCard.tsx`**
- Herz-Icon (oben links oder neben Match-Badge) hinzufügen
- Klick togglet Favorit (insert/delete in `favorites`-Tabelle)
- Gefüllt wenn favorisiert, Outline wenn nicht
- Nur sichtbar wenn User eingeloggt ist

**2. `src/pages/SitterDetail.tsx`**
- Herz-Button neben dem Namen oder als zweiter CTA-Button
- Gleiche Toggle-Logik wie SitterCard

**3. `src/pages/ElternProfile.tsx`**
- Neue Sektion "Favoriten" (Herz-Icon, rose-Farbe) zwischen "Kind" und "Abrechnungstool"
- Lädt favorisierte Sitter mit Profildaten (Name, Stadt, Avatar, Stundensatz)
- Jeder Favorit als klickbare Karte → navigiert zu `/fachkraft/{id}`
- Entfernen-Button (X oder Herz-Toggle) pro Favorit
- Leerer Zustand: "Noch keine Favoriten. Stöbere in der Suche!"

### Design
- Herz-Icon: `Heart` aus lucide, gefüllt = `fill-rose-500 text-rose-500`, leer = `text-slate-300`
- Favoriten-Sektion im Profil: gleicher `Section`-Stil wie Familie/Kind/Billing
- Icon-Farbe: `text-rose-500`, Icon-Hintergrund: `bg-white shadow-sm`

### Keine weiteren DB-Änderungen nötig

