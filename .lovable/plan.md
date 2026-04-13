

# Versicherungsinfo in Stammdaten zusammenführen

## Änderung

In `src/pages/KindDetail.tsx`:

1. **Versicherung-SectionCard entfernen** — die gesamte "Versicherung" Sektion (Shield-Icon, violet) löschen
2. **Felder in Stammdaten verschieben** — Krankenkasse und Versicherungsnummer werden unter Geburtsjahr/Pflegegrad in die "Stammdaten" SectionCard eingefügt
3. **Shield-Import bereinigen** — der doppelte Shield-Import für die Versicherungs-Sektion entfällt (Shield bleibt für das kleine Schloss-Icon bei der Versicherungsnummer)

Keine Logik-Änderungen nötig — die State-Variablen (`editInsurance`, `editInsuranceNr`, `decrypting`) und die Save-Logik bleiben unverändert.

