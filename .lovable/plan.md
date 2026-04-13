

# SitterCard: Layout-Anpassungen

## Änderungen in `src/components/SitterCard.tsx`

### 1. Badges oben rechts: Match oben, Trust darunter
Die zwei Badges werden vertikal gestapelt statt nebeneinander (`flex-col` statt `flex items-center`). Match-Score oben, Trust-Score darunter.

### 2. Verified-Badge ans Profilbild statt neben den Namen
- Das `BadgeCheck`-Icon aus der Namenszeile (Zeile 119-135) entfernen
- Stattdessen ein kleines blaues Häkchen-Icon unten rechts am Avatar-Container positionieren (absolute, wie ein Status-Indicator)
- Tooltip bleibt: "Verifizierte Fachkraft"

### 3. Zusammenfassung der Struktur
```text
┌─────────────────────────────────┐
│ ♡                    40% Match  │
│                       Trust 99  │
│  [Avatar]  Name                 │
│   ✓verify  📍Ort               │
│            25€/Std.             │
│  Bio...                         │
│  [Sonderpädagoge]               │
│  ✓ ADHS  ✓ Autismus            │
│  [ Profil ansehen ]             │
└─────────────────────────────────┘
```

## Dateien
- `src/components/SitterCard.tsx` — einzige Datei

