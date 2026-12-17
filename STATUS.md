# inkludly Status

Stand: 16.12.2026, 18:40. Zuletzt geändert von: Claude.

Diese Datei ist die eine Wahrheit zum Projektstand. Claude und Grok lesen sie zu Beginn jeder Sitzung und aktualisieren sie nach jedem Merge. Das Dashboard in Claude zeigt denselben Inhalt.

## Muss Alex etwas tun?

Ja, eine Sache: Go-live Teil 2 abschließen, also Datei 04, Datei 07, Publish und danach der Klick-Test. Anleitung: `docs/deploy/GO-LIVE-ALEX.md`, Abschnitt "Teil 2". Teil 1 ist laut Anleitung seit 16.12. live.

## Was ist wo?

| Ebene | Stand |
| --- | --- |
| main (GitHub) | alles bis #67, CI, E2E und Live-Smoke grün auf 015159e |
| Live-Datenbank | Teil 1 eingespielt (01, 02, 0300, 0600). 0400 (#25) und 0700 sehr wahrscheinlich noch nicht: Lovable hat die Typen zuletzt um 14:35 Uhr erzeugt, darin fehlen die Funktionen aus 0400. Sicher sagt es erst die Kontrolldatei 04b. |
| Live-Server-Funktionen | Stand Teil 1. Der GitHub-Workflow "Deploy Edge Functions" deployt nichts, weil keine Supabase-Secrets gesetzt sind (Job functions-deploy: skipped). Deployt wird nur über den Lovable-Chat. |
| Live-Website | Stand des letzten Publish in Lovable, vor Teil 2. Alles ab #11 wird erst mit dem Publish in Teil 2 sichtbar. |
| Nur in PRs | siehe "Offene Pull Requests" |

Hinweis: Lovable schreibt selbst direkt auf main (Autor gpt-engineer-app[bot]), z. B. die Typdatei nach SQL-Änderungen. Agenten pushen nie direkt auf main.

## Läuft gerade

| Was | Wer | Stand |
| --- | --- | --- |
| Go-live Teil 2 (04, 07, Publish, Klick-Test) | Alex mit Claude | offen |
| #41 Führungszeugnis-Kopien nach 7 Tagen löschen | Coder | in Arbeit |
| #72 Deploy-Workflow meldet "skipped", wenn er nichts deployt | Coder | in Arbeit |

## Als Nächstes

| Termin | Was | Wer |
| --- | --- | --- |
| nächster freier Abend | Go-live Teil 2: Datei 04, Datei 07, Publish, Klick-Test | Alex, Claude begleitet |
| Tag nach Teil 2 | Supabase Security Advisor, Screenshot an Claude | Alex |
| 19.12. bis 30.12. | RLS-Prüfung aller Tabellen, Optionen-Papier Gesundheitsdaten, Rechner-Kern 2027 | Claude, Alex frei |
| 19.12. | Bundesratsbeschluss vom 18.12. gegen Rechnerwerte prüfen | Claude |
| 22.12. | Übergabe an das Grok-Team | Claude |
| 23.12. bis 01.01. | frei | |
| 02.01. | Entscheidung Gesundheitsdaten, Rechtstexte lesen | Alex |
| ab 05.01. | Sitter-Akquise-Plan (Wachstum) | Team |
| 20.01. | Termin Anwältin | Alex |
| 12.03. | Go/No-go: 50 Sitter, 100 Familien, 1.000 Besucher pro Monat, 10 Anfragen | Alex |

## Offene Pull Requests

| Nr | Thema | Empfehlung |
| --- | --- | --- |
| #39 | Spec: cn-Import, 1 Zeile | mergen nach Aktualisierung und QK |
| #37 | ungenutzten Code entfernen | mergen nach Aktualisierung und QK |
| #35 | CI: Label-Check, Seiten, Status-Skript | QK, dann mergen, diese Woche |
| #21 | Functions-Deploy: Migrationssperre | warten, solange keine Deploy-Secrets gesetzt werden |
| #28 | DB-Hotfix Familien-Abschluss und Terminende (Migration) | warten bis nach Go-live Teil 2, dann neu aufsetzen und QK |
| #26 | KI-Vorschlag serverseitig annehmen (Migration, CI rot, Konflikte) | warten bis nach Go-live Teil 2 |
| #14, #16, #17 | Design v1.1 | warten auf Design PR 1 (Januar), #14 hat Konflikte |
| #5 | Nachtbetreuung, von September, Konflikte, Migration | schließen, Idee als Issue sichern |

## Erledigt

### 16.12.2026

Gemergt: #8, #9, #10, #11, #12, #13, #19, #24, #25, #27, #29, #30, #31, #32, #36, #42, #43, #45, #46, #48, #49, #53, #55, #56, #58, #60, #65, #67.

Was die App jetzt anders macht (vollständig nach Teil 2 und Publish):

- Niemand kann sich bei der Anmeldung selbst zum Admin machen. Nur die Rollen Eltern und Fachkraft sind möglich.
- Führungszeugnis wird nur eingesehen. Die Datei wird nach dem Sichtvermerk gelöscht, unbearbeitete nach spätestens 30 Tagen. Die KI gibt nichts mehr frei.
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
| F3 | Prüf-Badges mit Datum | teilweise: Badge "Führungszeugnis eingesehen am" mit Datum da, weitere Badges Q1-4 |
| F4 | Antwortquote, Antwortzeit, Erinnerung | nicht gebaut |
| F5 | Matching nach Diagnose und Erfahrung | teilweise: Matching nach Pflegebedarf da, Diagnose und Erfahrung fehlen, Q1-3 |
| F6 | Meldefunktion, Kennenlern-Hinweis | nicht gebaut, Kennenlerntermin ist Q1-6 |
| F7 | Support mit Antwortversprechen | nicht gebaut |
| G1 | Regeln für spätere Bezahlung | nur Regeln, ab Q2 |

## Später wieder einbauen

- Antrags-Generator Verhinderungspflege und Rentenantrag-Hilfe (DRV). Code liegt im Git-Verlauf vor #11.

## Tagesberichte

Format: Datum, Uhrzeit, wer, drei Zeilen (erledigt, offen, muss Alex etwas tun).

- 16.12., 17:30, Claude: 25 PRs gemergt, vor allem Sicherheit und Rechtstexte. Go-live Teil 1 live, Teil 2 offen. Alex: Teil 2 abschließen.

## Regeln für alle Agenten

1. Zu Beginn jeder Sitzung diese Datei lesen.
2. Nach jedem Merge die Abschnitte "Läuft gerade", "Offene Pull Requests" und "Erledigt" anpassen, im selben PR.
3. Mittags und abends eine Zeile unter "Tagesberichte" ergänzen, wenn an dem Tag gearbeitet wurde.
4. "Muss Alex etwas tun?" enthält höchstens eine Sache.
5. Bei der Wochenübergabe zwischen Claude und Grok reicht der Verweis auf diese Datei plus offene Fragen.
6. Nichts als erledigt eintragen, was nicht gemergt und, wo nötig, live geprüft ist.
7. Aufgaben laufen als GitHub-Issues. Label `coder`: Coder-Agent setzt um. `in-arbeit`: läuft. `qk-offen`: PR wartet auf QK. `alex`: braucht Alex. `idee`: noch nicht eingeplant.
