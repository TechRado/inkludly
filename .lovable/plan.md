

# Fix: Budgetübersicht und Archiv auf der Einstiegsseite

## Problem
Die Budgetübersicht (Jahresbudget-Karte) und das Archiv mit PDF-Download sind nur in Schritt 2 ("Abrechnung") sichtbar. Auf der Einstiegsseite (Schritt 1) fehlen beide — dort sind nur Info-Karten und der "Abrechnung starten"-Button.

## Lösung
Die Budgetübersicht und das Archiv direkt auf die Einstiegsseite (Landing) einbauen, sodass Eltern sofort ihren Budgetstatus sehen und archivierte PDFs herunterladen können.

## Änderungen

**`src/pages/BillingAssistant.tsx`** — Landing-Seite (Step 1) erweitern:

1. **Budgetkarte einfügen** — Die bestehende Jahresbudget-Karte (mit Fortschrittsbalken, Zahnrad-Button für externe Ausgaben) wird zwischen Header und Info-Karten auf der Landing-Seite eingefügt.

2. **Archiv-Sektion einfügen** — Die bestehende Archiv-Section (mit PDF-Download-Buttons pro Eintrag und "Als bezahlt markieren") wird unterhalb der Quick-Stats auf der Landing-Seite eingebaut.

3. **Kein doppelter Code** — Die Budget- und Archiv-Blöcke werden als interne Teilkomponenten extrahiert, damit sie auf beiden Seiten (Landing + Billing) wiederverwendet werden können, ohne Code zu duplizieren.

## Ergebnis
Einstiegsseite zeigt: Header → Budgetübersicht → Info-Karten → "Abrechnung starten" → Quick-Stats → Archiv mit Downloads

