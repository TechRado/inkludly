

# DSGVO-Hinweis nach unten verschieben & verkleinern

## Änderungen

### 1. `DsgvoNotice.tsx` — Kompakter machen
- Padding von `p-4` auf `p-3` reduzieren
- Icon von `w-5 h-5` auf `w-4 h-4`
- Text von `text-xs` auf `text-[11px]`
- Border-Radius von `rounded-2xl` auf `rounded-xl`

### 2. `SitterProfile.tsx` — Nach unten verschieben
- Zeile 460 entfernen (aktuell vor "Persönliche Daten")
- Einfügen nach dem "Profil speichern"-Button (nach Zeile 808)

### 3. `ElternProfile.tsx` — Nach unten verschieben
- Zeile 624 (+ Widerrufs-Button) von der Mitte nach unten verschieben, vor den Schließ-Tag des Hauptcontainers

### 4. `KindDetail.tsx` — Nach unten verschieben
- Zeile 224 entfernen (aktuell vor "Stammdaten")
- Einfügen vor dem "Änderungen speichern"-Button (vor Zeile 325)

## Dateien
- `src/components/DsgvoNotice.tsx`
- `src/pages/SitterProfile.tsx`
- `src/pages/ElternProfile.tsx`
- `src/pages/KindDetail.tsx`

