

## Plan: Dashboard-Icons umbauen

### Änderungen an `src/pages/Dashboard.tsx`

**1. "Fachkraft suchen" entfernen**
- Action-Item mit `label: "Fachkraft suchen"` aus dem `actions`-Array löschen

**2. Kinder-Bubbles vergrößern & klickbar machen**
- Die kleinen Kinder-Bubbles (aktuell `w-14 h-14`) deutlich vergrößern auf gleiche Größe wie die Action-Icons (`w-16 h-16` Kreis)
- Jedes Kind als `Link` zu `/eltern/profil` wrappen (dort sind die Kind-Details)
- Stil angleichen an die Action-Cards (gleiche Card mit Rounded-2xl, Hover-Effekt)

**3. Neues Icon "Meine Buchungen"**
- Neues Action-Item mit `ClipboardList`-Icon, Label "Meine Buchungen"
- Link zu `/eltern/profil` (dort sind CompletedBookingsList & MyBookingsList bereits vorhanden)
- Oder besser: `href: "/eltern/profil#buchungen"` falls Anchor möglich

**4. Ergebnis: 4 gleich große Action-Cards im 2×2 Grid**
- Nachrichten
- Kassen-Budget  
- Termine
- Meine Buchungen

Plus darüber die Kinder als große, klickbare Karten.

