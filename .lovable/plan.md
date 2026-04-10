

## Plan: Link zur Einnahmen-Seite im Sitter-Profil hinzufuegen

### Problem
Die Sitter-Einnahmen-Ansicht existiert unter `/abrechnung`, aber es gibt keinen Link/Button dorthin im Sitter-Profil (`SitterProfile.tsx`). Der User sieht daher keine Veraenderung.

### Aenderung

**`src/pages/SitterProfile.tsx`**
- Neuen Button/Card-Link "Einnahmen & Abrechnung" hinzufuegen (Euro-Icon + Pfeil)
- Platzierung: nach den Terminanfragen, vor dem Abmelde-Button
- Style: Slate-Theme, rounded-[2.5rem], 3px-border — passend zum bestehenden Design
- `onClick={() => navigate("/abrechnung")}`

### Keine DB-Aenderungen noetig

Einzige Datei: `SitterProfile.tsx` — ein Button-Block (~10 Zeilen).

