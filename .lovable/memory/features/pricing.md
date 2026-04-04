---
name: Service-Gebühr Preismodell
description: 2,50€/Std Service-Gebühr pro Buchung, kein Gratis-Modell mehr, Stripe-Payment geplant
type: feature
---
- Geschäftsmodell: Service-Gebühr von 2,50€ pro Betreuungsstunde
- Endpreis = (Sitter hourly_rate + 2,50€) × Stunden
- DB: bookings hat sitter_earnings + platform_fee Spalten
- DB-Funktion: calculate_booking_price(_hourly_rate, _duration_hours, _service_fee DEFAULT 2.50)
- Wording: Kein "kostenlos" mehr. Stattdessen "unverbindlich", "ohne Grundgebühr", "inklusive"
- Preis-Darstellung: Endpreis mit Info-Tooltip in SitterSuche + SitterDetail
- Stripe-Integration: Geplant (Phase 5), noch nicht implementiert
- Barzahlung-Option: 5€ Pauschale pro Termin für PDF-Freischaltung (geplant)
