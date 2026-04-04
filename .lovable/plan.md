
# Geschäftsmodell-Update: Von Gratis zu Service-Gebühr

## Phase 1: Datenbank-Migration
- Neue Spalten in `bookings`: `sitter_earnings` (numeric), `platform_fee` (numeric)
- DB-Funktion `calculate_booking_price(hourly_rate, duration_hours)` → berechnet `(hourly_rate + 2.50) * duration`
- `hourly_rate` im Sitter-Profil ist bereits editierbar ✓

## Phase 2: Wording-Update (alle "kostenlos"-Texte ersetzen)
Betroffene Dateien & Änderungen:
- **Index.tsx**: 
  - Badge "Kostenlos für Eltern" → "Suche und Profileinsicht inklusive"
  - "Eltern suchen kostenlos" → "Eltern suchen unverbindlich"
  - "100% kostenlos für Eltern" → "Suche und Profileinsicht inklusive"
  - "Kostenlose Suche für Eltern" → "Offene Suche für Eltern" (FeatureCard)
  - "Kostenlos registrieren" → "Jetzt unverbindlich registrieren"
  - Sitter-Bereich: "Erstelle kostenlos ein Basis-Profil" → "Profil ohne Grundgebühr erstellen"
  - "Kostenloser Service" (PDF-Tool) → "Inklusive Abrechnungs-Service"
- **Navbar.tsx**: "Kostenlos starten" → "Jetzt registrieren" (2×)
- **Auth.tsx**: "kostenloses Konto" → "unverbindliches Konto", "Kostenlos registrieren" → "Jetzt registrieren"
- **Footer.tsx**: "kostenlos für Eltern" → "für Familien mit besonderem Betreuungsbedarf"
- **AGB.tsx**: Abschnitt 3 & 7 an neues Preismodell anpassen

## Phase 3: Preis-Darstellung in Sitter-Suche
- In SitterSuche/SitterDetail den Endpreis anzeigen: `hourly_rate + 2.50 €`
- Info-Icon mit Tooltip: "Dieser Preis enthält den individuellen Lohn des Sitters sowie unsere Service-Gebühr für die Kassen-Abrechnung."

## Phase 4: Abrechnungs-Assistent anpassen
- PDF-Export nur für Termine mit bezahlter Service-Gebühr
- Dashboard-Anzeige: "Abrechenbares Budget für die Pflegekasse"

## Phase 5: Stripe-Integration
- Stripe aktivieren (erfordert Secret Key)
- Payment-Flow: Nach "Einsatz beendet" → Eltern geben Gesamtbetrag frei
- Optional: "Freischalt-Button" für Barzahlung (nur 5€ Pauschale für PDF-Freischaltung)

---

**Reihenfolge**: Phase 1 (DB) → Phase 2 (Wording) → Phase 3 (Preis-UI) → Phase 4 (Billing) → Phase 5 (Stripe)
Jede Phase wird separat umgesetzt und bestätigt.
