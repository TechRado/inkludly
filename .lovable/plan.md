

# Alle Collapsibles im Sitter-Profil standardmäßig schließen

## Änderung

In `src/pages/SitterProfile.tsx` gibt es 5 Collapsible-Sektionen, die alle `defaultOpen` gesetzt haben. Alle `defaultOpen` Props werden entfernt, sodass die Sektionen beim Laden geschlossen sind.

Betroffene Sektionen:
- Terminanfragen (Zeile 374)
- Verfügbarkeit (Zeile 393)
- Persönliche Daten (Zeile 459)
- Erfahrungen (Zeile 655)
- Ausbildung (Zeile 674)

Jede Zeile mit `defaultOpen` wird einfach gelöscht. Keine weitere Datei betroffen.

