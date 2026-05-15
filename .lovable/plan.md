## Was gebaut wird

Die bestehende, eher nüchterne „Wir starten gerade / Pionier-Familien kostenlos"-Karte wird durch eine **persönliche Founder-Note von Alex** ersetzt — warm, ehrlich, mit Community-Aufruf. Die Komponente erscheint an drei Stellen, sodass sie jeden Nutzer (Besucher, Eltern, Sitter) auch nach dem Login begleitet.

## Inhalt der Note

- **Header**: kleines Herz-Icon in rose, „Von mir für euch" + „Hi, ich bin Alex"
- **Botschaft** (zwei kurze Absätze):
  1. „Ich bin kein professioneller Entwickler. Ich bin einfach ein Papa, der für sein Kind eine Lösung gesucht hat, die es so noch nicht gab. Deshalb habe ich inkludly gebaut."
  2. „Wir stehen ganz am Anfang. Die Plattform wächst noch, und ich brauche eure Hilfe und Geduld, um diesen Ort für unsere Community wirklich wertvoll zu machen."
- **Pionier-Badge** (amber, mit Pulse-Punkt): „Pionier-Familien kostenlos — Danke, dass ihr von Anfang an dabei seid. Für euch bleibt die Nutzung dauerhaft kostenfrei."
- **Handschriftliche Signatur** „Alex" in Caveat-Font, rose

## Wo sie erscheint

1. **Landing-Page** — ersetzt die aktuelle dunkle „Wir starten gerade"-Karte
2. **Eltern-Dashboard** — als Karte oben, schließbar (per `localStorage` merken, mit kleinem „erneut anzeigen"-Hinweis im Profil später)
3. **Sitter-Dashboard** — gleiche Karte, identische Botschaft (Community = Eltern + Sitter)

## Technische Details

- Neue Komponente `src/components/FounderNote.tsx` (Props: `dismissible?: boolean`, `storageKey?: string`)
- Verwendet bestehende Brand-Farben (rose-100/300, amber-50/200/400, slate für Text) — passt zur Memory-Regel „warme rose/amber-Akzente bleiben"
- Caveat-Font wird in `index.html` über Google Fonts ergänzt (Inter ist bereits vorhanden)
- Auf Dashboards: kleines X oben rechts → speichert `inkludly.founderNote.dismissed.<role>` in localStorage; standardmäßig sichtbar

## Nicht Teil dieses Plans

- Stripe / Payments-Aktivierung (kommt später, sobald >50 Familien — wie zuvor besprochen)
- Family-Counter-Logik im Admin-Bereich