

# Verifizierungs-Badge (Blauer Haken) für Sitter-Profile

## Überblick
Ein prominent sichtbares Verifizierungs-Badge (Vorbild: blauer Haken) erscheint neben dem Sitter-Namen, wenn der Trust-Score ≥ 80 ist UND folgende Pflichtkriterien erfüllt sind:
- Mindestens ein geprüftes Dokument (`is_verified = true`)
- Name ist ausgefüllt (`full_name` nicht leer)
- Erfahrung angegeben (`experience_years > 0`)

## Änderungen

### 1. Neues Component: `src/components/VerifiedBadge.tsx`
- Blaues Häkchen-Icon (BadgeCheck aus Lucide) mit Tooltip
- Prüft die 3 Pflichtkriterien + Trust-Score ≥ 80
- Animierter Erscheinungseffekt (framer-motion)
- Tooltip zeigt: "Verifizierte Fachkraft" + Kriterien-Liste
- Farbe: Primary-Blau (#4A7FB5) mit leichtem Glow-Effekt

### 2. `src/pages/SitterDetail.tsx`
- Aktuelles `ShieldCheck`-Icon (Zeile 119, nur `is_verified`-Check) ersetzen durch `VerifiedBadge`
- Badge erscheint neben dem Namen, nur wenn alle Kriterien erfüllt
- Trust-Score Berechnung bleibt wie bisher (Zeile 82-84)

### 3. `src/components/SitterCard.tsx`
- Aktuelles `BadgeCheck`-Icon (Zeile 85) ersetzen durch gleiche Logik
- Kleiner als auf der Detailseite (responsive Größe)

### Kriterien-Logik (im Component)
```text
isVerifiedBadge = 
  trustScore >= 80 
  AND is_verified === true 
  AND full_name nicht leer 
  AND experience_years > 0
```

### Design
- Icon: `BadgeCheck` (Lucide) mit `fill="currentColor"` für ausgefüllten Look
- Farbe: `text-primary` (Blau) — konsistent mit bestehendem Design
- Hover-Tooltip mit den erfüllten Kriterien als Checkliste
- Größe: 20px auf Detailseite, 16px auf SitterCard

## Dateien
- `src/components/VerifiedBadge.tsx` (neu)
- `src/pages/SitterDetail.tsx` (Badge austauschen)
- `src/components/SitterCard.tsx` (Badge austauschen)

