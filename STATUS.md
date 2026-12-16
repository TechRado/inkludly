# inkludly Status

Stand: 16.12.2026, 17:30. Zuletzt geändert von: Claude.

Diese Datei ist die eine Wahrheit zum Projektstand. Claude und Grok lesen sie zu Beginn jeder Sitzung und aktualisieren sie nach jedem Merge. Das Dashboard in Claude zeigt denselben Inhalt.

## Muss Alex etwas tun?

Ja, eine Sache: Go-live-Abend am Do 17.12. ab 21 Uhr. Anleitung: `docs/deploy/GO-LIVE-ALEX.md`. Vorher die Prüfdateien 00 und 00b ausführen, falls noch nicht passiert. Sie ändern nichts.

## Läuft gerade

| Was | Wer | Stand |
| --- | --- | --- |
| Go-live Security (SQL 01 bis 07, Server-Funktionen, Publish) | Alex mit Claude | Code auf main, Live-Datenbank noch nicht umgestellt (nicht bestätigt) |
| Status-Datei und Dashboard | Claude | dieser PR |

## Als Nächstes

| Termin | Was | Wer |
| --- | --- | --- |
| 17.12. ab 21 Uhr | Go-live Security, danach Klick-Test | Alex, Claude begleitet |
| 18.12. | Supabase Security Advisor, Screenshot an Claude | Alex |
| 19.12. bis 30.12. | RLS-Prüfung aller Tabellen, Optionen-Papier Gesundheitsdaten, Rechner-Kern 2027 | Claude, Alex frei |
| 19.12. | Bundesratsbeschluss vom 18.12. gegen Rechnerwerte prüfen | Claude |
| 22.12. | Übergabe an das Grok-Team | Claude |
| 23.12. bis 01.01. | frei | |
| 02.01. | Entscheidung Gesundheitsdaten, Rechtstexte lesen | Alex |
| ab 05.01. | Sitter-Akquise-Plan (Wachstum) | Team |
| 20.01. | Termin Anwältin | Alex |
| 12.03. | Go/No-go: 50 Sitter, 100 Familien, 1.000 Besucher pro Monat, 10 Anfragen | Alex |

## Offene Pull Requests

| Nr | Thema | Nächster Schritt |
| --- | --- | --- |
| #21 | Functions-Deploy: Migrationssperre | QK, Merge vor dem Setzen der Deploy-Secrets |
| #26 | KI-Vorschlag serverseitig annehmen | QK |
| #28 | DB-Hotfix Familien-Abschluss und Terminende | QK |
| #35 | CI: Label-Check, Seiten, Status-Skript | QK |
| #37 | Ungenutzten EntlastungsbetragGuard entfernen | QK |
| #39 | Spec: cn-Import | QK |
| #14, #16, #17 | Design v1.1 (Komponenten, App-Shell, Startseite) | warten auf Design PR 1 (Januar) |
| #5 | Nachtbetreuung 23 bis 07 Uhr | prüfen, ob noch gebraucht |

## Erledigt

### 16.12.2026

Gemergt: #8, #9, #10, #11, #12, #13, #19, #24, #25, #27, #29, #30, #31, #32, #36, #42, #43, #45, #46, #48, #49, #53, #55, #56, #58.

Was die App jetzt anders macht (sobald der Go-live gelaufen ist):

- Niemand kann sich bei der Anmeldung selbst zum Admin machen. Nur die Rollen Eltern und Fachkraft sind möglich.
- Führungszeugnis wird nur eingesehen, die Datei danach gelöscht. Die KI gibt nichts mehr frei.
- Sitter-Abrechnung, Kassen-Abrechnung und Einsatz-Nacherfassung sind raus. Nur noch Vermittlung.
- Rechnerbeträge 2027 bleiben gesperrt, bis die Gesetzesfassung geprüft ist.
- Impressum mit Anschrift Hilden, ohne UG, ohne Link zur abgeschalteten EU-Plattform.
- AGB und Datenschutz: kostenlos, Betreiber genannt, nur Vermittlung, ehrliche Aussage zur Verschlüsselung.
- Einsatz-Abschluss ohne Unterschriftsbild.
- CI prüft jeden PR, abgebrochene Läufe zählen nicht mehr als grün.

## Konkurrenz-Lehren (Feature-Liste vom 15.12.)

| Nr | Feature | Stand |
| --- | --- | --- |
| F1 | Keine Paywall vor dem Kontakt | teilweise: Texte sagen "kostenlos" (#32, #49), Chat-Prüfung ohne Sperre fehlt noch |
| F2 | "Zuletzt aktiv", inaktive Profile ausblenden | nicht gebaut, geplant als Q1-5 (Februar) |
| F3 | Prüf-Badges mit Datum | Grundlage da (Sichtvermerk #31), Badges nicht gebaut, Q1-4 |
| F4 | Antwortquote, Antwortzeit, Erinnerung | nicht gebaut |
| F5 | Matching nach Diagnose und Erfahrung | nicht gebaut, Q1-3 |
| F6 | Meldefunktion, Kennenlern-Hinweis | nicht gebaut, Kennenlerntermin ist Q1-6 |
| F7 | Support mit Antwortversprechen | nicht gebaut |
| G1 | Regeln für spätere Bezahlung | nur Regeln, ab Q2 |

## Später wieder einbauen

- Antrags-Generator Verhinderungspflege und Rentenantrag-Hilfe (DRV). Code liegt im Git-Verlauf vor #11.

## Tagesberichte

Format: Datum, Uhrzeit, wer, drei Zeilen (erledigt, offen, muss Alex etwas tun).

- 16.12., 17:30, Claude: 25 PRs gemergt, vor allem Sicherheit und Rechtstexte. Offen ist der Go-live auf der Live-Datenbank. Alex: Go-live-Abend 17.12.

## Regeln für alle Agenten

1. Zu Beginn jeder Sitzung diese Datei lesen.
2. Nach jedem Merge die Abschnitte "Läuft gerade", "Offene Pull Requests" und "Erledigt" anpassen, im selben PR.
3. Mittags und abends eine Zeile unter "Tagesberichte" ergänzen, wenn an dem Tag gearbeitet wurde.
4. "Muss Alex etwas tun?" enthält höchstens eine Sache.
5. Bei der Wochenübergabe zwischen Claude und Grok reicht der Verweis auf diese Datei plus offene Fragen.
6. Nichts als erledigt eintragen, was nicht gemergt und, wo nötig, live geprüft ist.
