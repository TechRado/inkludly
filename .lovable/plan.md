

# SpezialSitter: Workflow-Analyse und Schritt-für-Schritt-Plan

## Status quo -- Was steht

| Bereich | Status |
|---|---|
| Landing Page | Fertig |
| Registrierung & Login (Eltern/Fachkraft) | Fertig |
| Eltern-Profil mit Kinder-Erfassung | Fertig |
| Fachkraft-Profil mit Dokumenten-Upload | Fertig |
| Suche mit Spezialisierungs-Filter | Fertig |
| Fachkraft-Detailansicht | Fertig |
| Echtzeit-Chat mit Ungelesen-Zähler | Fertig |

## Die 10 kritischen Lücken (priorisiert nach Business Impact)

### Prio 1 -- Ohne diese kein funktionierender Marktplatz

**1. Admin-Panel zur Dokumentenprüfung**
Ohne Admin kann niemand Dokumente validieren. Der Trust-Score bleibt bei max. 20 Punkten. Das gesamte Vertrauensmodell ist tot.

**2. Rechtliche Pflichtseiten (Impressum, Datenschutz, AGB)**
Footer-Links zeigen auf 404. Ohne Impressum ist die Seite in Deutschland abmahnfähig ab Tag 1.

**3. Verfügbarkeits-Kalender für Fachkräfte**
Eltern können keine Zeiten anfragen. Der Chat allein reicht nicht -- es fehlt Struktur. "Wann hast du Zeit?" ist kein Workflow.

**4. Buchungsanfrage-System**
Eltern brauchen einen "Anfrage senden"-Flow mit Datum, Uhrzeit, Dauer. Ohne das ist SpezialSitter nur ein Chat-Portal.

### Prio 2 -- Revenue und Retention

**5. Stripe-Integration für Premium-Features**
Top-Sitter Highlight und Validierungs-Service stehen als "Bald verfügbar" da. Ohne Bezahlung kein Umsatz.

**6. PDF-Export §39 SGB XI**
Das ist euer USP-Feature fur Eltern. Verhinderungspflege-Antrag automatisch generieren. Steht auf der Landing Page, existiert aber nicht.

**7. Bewertungssystem nach Betreuung**
Ohne Reviews kein Social Proof, kein Grund für Fachkräfte besser zu sein, kein Trust-Score-Boost.

### Prio 3 -- Growth und Polishing

**8. E-Mail-Benachrichtigungen**
Neue Nachricht, Buchungsanfrage, Dokument validiert -- ohne Mails kommen Nutzer nicht zurück.

**9. Onboarding-Wizard statt leeres Profil**
Nach Registrierung landet man auf einem leeren Profil. Ein geführter 3-Schritt-Wizard (Daten > Kind > Fertig) erhöht die Completion Rate massiv.

**10. Dashboard statt direkt Profil**
Nach Login fehlt eine Übersicht: offene Anfragen, ungelesene Nachrichten, nächste Betreuung.

---

## Schritt-für-Schritt Prompts für Lovable

Jeden Prompt einzeln eingeben, testen, dann den nächsten:

---

### Prompt 1: Rechtliche Seiten
```
Erstelle die drei Pflichtseiten: /impressum, /datenschutz und /agb.
Impressum: Platzhalter für Name, Adresse, Kontakt, Handelsregister.
Datenschutz: DSGVO-konforme Vorlage mit Hinweis auf Art. 9 (Gesundheitsdaten), Cookie-Hinweis, Rechte der Betroffenen.
AGB: Plattform als reiner Vermittler, keine Haftung, Nutzerverantwortung.
Alle Seiten mit Navbar und Footer, gleiches Design wie die Landing Page.
```

### Prompt 2: Admin-Panel
```
Erstelle ein Admin-Panel unter /admin mit folgenden Funktionen:
1. Übersicht aller hochgeladenen Dokumente mit Status (pending/validated/rejected)
2. Möglichkeit, Dokumente zu validieren oder abzulehnen mit Kommentar
3. Liste aller registrierten Nutzer (Eltern + Fachkräfte) mit Rollen
4. Nur zugänglich für Nutzer mit der Rolle "admin"
5. Dokumente sollen als Vorschau/Download anzeigbar sein
```

### Prompt 3: Verfügbarkeitskalender
```
Füge einen Verfügbarkeitskalender für Fachkräfte hinzu:
1. Neue Datenbank-Tabelle "availability_slots" mit sitter_profile_id, day_of_week (0-6), start_time, end_time, is_recurring
2. Im Fachkraft-Profil: Wochenkalender wo Fachkräfte ihre verfügbaren Zeiten eintragen können
3. Auf der Fachkraft-Detailseite: Verfügbarkeit für Eltern sichtbar anzeigen
4. RLS: Nur eigene Slots bearbeiten, alle können lesen
```

### Prompt 4: Buchungsanfrage-System
```
Implementiere ein Buchungsanfrage-System:
1. Neue Tabelle "booking_requests" mit parent_id, sitter_profile_id, date, start_time, end_time, child_id, status (pending/accepted/declined/cancelled), message
2. Button "Betreuung anfragen" auf der Fachkraft-Detailseite mit Formular (Datum, Zeit, Kind auswählen, Nachricht)
3. Fachkräfte sehen eingehende Anfragen auf ihrem Profil und können annehmen/ablehnen
4. Status-Updates per Realtime
5. Neue Seite /buchungen für beide Rollen mit Übersicht aller Anfragen
```

### Prompt 5: Stripe-Integration
```
Integriere Stripe für die Premium-Features:
1. Top-Sitter Highlight: Einmalzahlung für 30 Tage Hervorhebung in den Suchergebnissen
2. Aktiviere den "Top-Sitter Highlight buchen" Button im Fachkraft-Profil
3. Nach erfolgreicher Zahlung: is_highlighted = true und highlight_expires_at setzen
4. Edge Function für Stripe Webhook um Zahlungsstatus zu verarbeiten
```

### Prompt 6: PDF-Export §39 SGB XI
```
Erstelle den PDF-Export für den Verhinderungspflege-Antrag (§39 SGB XI):
1. Neue Seite /antrag-verhinderungspflege
2. Formular mit: Name des Pflegebedürftigen, Pflegegrad, Zeitraum, Name der Ersatzpflegeperson, Kosten
3. Generiere ein professionelles PDF mit allen Angaben im Format der Pflegekassen
4. Download-Button für das fertige PDF
5. Nur für eingeloggte Eltern zugänglich
6. Link im Eltern-Profil und in der Navbar
```

### Prompt 7: Bewertungssystem
```
Implementiere ein Bewertungssystem nach abgeschlossener Betreuung:
1. Neue Tabelle "reviews" mit parent_id, sitter_profile_id, booking_id, rating (1-5), comment, created_at
2. Nach einer abgeschlossenen Buchung können Eltern eine Bewertung abgeben
3. Bewertungen auf der Fachkraft-Detailseite anzeigen mit Durchschnittswert
4. Trust-Score um Bewertungs-Komponente erweitern (+10 pro 5-Sterne-Review, max +20)
5. RLS: Nur eigene Reviews erstellen, alle können lesen
```

### Prompt 8: E-Mail-Benachrichtigungen
```
Richte E-Mail-Benachrichtigungen ein für:
1. Neue Nachricht erhalten
2. Neue Buchungsanfrage erhalten
3. Buchungsanfrage angenommen/abgelehnt
4. Dokument validiert/abgelehnt
Nutze eine Edge Function die bei relevanten Datenbank-Events getriggert wird.
```

### Prompt 9: Onboarding-Wizard
```
Ersetze die direkte Weiterleitung zum leeren Profil nach der Registrierung durch einen Onboarding-Wizard:
Für Eltern: Schritt 1: Name + Stadt, Schritt 2: Erstes Kind anlegen mit Diagnosen, Schritt 3: Fertig-Screen mit Link zur Suche
Für Fachkräfte: Schritt 1: Name + Stadt + Erfahrung, Schritt 2: Spezialisierungen wählen, Schritt 3: Erstes Dokument hochladen (optional), Fertig-Screen
Fortschrittsbalken oben, zurück/weiter Buttons.
```

### Prompt 10: Dashboard
```
Erstelle ein Dashboard als Startseite nach dem Login:
Für Eltern: Ungelesene Nachrichten, offene Buchungsanfragen, nächste Betreuungstermine, Quick-Link zur Suche
Für Fachkräfte: Ungelesene Nachrichten, neue Buchungsanfragen, Trust-Score, Profil-Vollständigkeit in %, Quick-Links
Leite nach Login auf /dashboard statt auf das Profil weiter.
```

---

## Empfohlene Reihenfolge

```text
Woche 1: Prompt 1 (Rechtlich) + Prompt 2 (Admin)
         → Abmahnschutz + Trust-System funktioniert

Woche 2: Prompt 3 (Kalender) + Prompt 4 (Buchungen)
         → Kernworkflow Eltern↔Fachkraft komplett

Woche 3: Prompt 5 (Stripe) + Prompt 6 (PDF)
         → Revenue + USP-Feature live

Woche 4: Prompt 7-10 (Reviews, Mail, Onboarding, Dashboard)
         → Polish und Retention
```

Nach jedem Prompt: Einmal als Elternteil UND als Fachkraft den kompletten Flow testen.

