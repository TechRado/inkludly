

## Plan: Kontaktaufnahme-Button ins Header-Banner verschieben

### Aktueller Zustand
- Der "Kontakt aufnehmen"-Button befindet sich weit unten in der rechten Sidebar (Zeile 454–489)
- Das Header-Banner (Zeile 190–252) zeigt Name, Ort, TrustScore, Erfahrung, Rate, Badges und Bewertung
- Spezialisierungen stehen als eigene Karte darunter (Zeile 273–310)

### Änderungen in `src/pages/SitterDetail.tsx`

**1. Kontakt-Button ins Header-Banner verschieben**
- Den "Nachricht senden"-Button direkt unter den Namen/Ort-Bereich einfügen (nach Zeile 214, innerhalb des linken `<div>`)
- Kompakter Button-Stil, nur wenn der Besucher ein eingeloggter Elternteil ist (nicht der Sitter selbst)

**2. Spezialisierungs-Badges ins Header integrieren**
- Die bestehenden Spezialisierungs-Badges (aus `specializations`) als kleine inline-Badges neben/unter den Meta-Infos (Erfahrung, Rate, Geprüft) anzeigen
- Kleinere Darstellung: `text-[10px]` mit Icons `w-3 h-3`, kompakt nebeneinander

**3. Sidebar-Kontakt-Karte entfernen**
- Den "Kontakt aufnehmen"-Block (Zeile 454–489) aus der Sidebar entfernen, da er nun im Header lebt

### Ergebnis
- Header-Karte: Avatar | Name + Ort + Kontakt-Button | TrustScore (rechts oben) | Meta-Zeile mit Badges

