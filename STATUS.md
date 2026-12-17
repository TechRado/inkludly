# inkludly Status

Stand: 17.12.2026, 11:20. Zuletzt geändert von: Claude.

Diese Datei ist die eine Wahrheit zum Projektstand. Claude und Grok lesen sie zu Beginn jeder Sitzung und aktualisieren sie nach jedem Merge. Das Dashboard in Claude zeigt denselben Inhalt.

## Muss Alex etwas tun?

Heute ab 21 Uhr: kurze Liste zu den DB-Änderungen aus #71, #82, #84, #86, #88, #91 lesen, "ok" geben, im SQL-Editor auf Run klicken.

## Letzte Übergabe

17.12., 11:30, Claude. Erledigt: Suche mit Vorauswahl bis 50 km, gemeinsamer Fähigkeiten-Katalog, Nachweise einsehen, Sitter-Konten löschbar (alles gemergt). Offen: Haken mit Erklärung (#91) hat einen Konflikt. Nächster Schritt: #91 auflösen, dann Ranking nach Praxis (#78).

## Was ist wo?

| Ebene | Stand |
| --- | --- |
| main (GitHub) | alles bis #83, #74, #73 (17.12.) |
| Live-Datenbank | Teil 1 (01, 02, 0300, 0600) und Teil 2 (04, 07) eingespielt, beide Kontrollen bestanden (16.12.) |
| Live-Server-Funktionen | Stand Teil 1. Der GitHub-Workflow deployt nichts (keine Secrets) und meldet das jetzt als "skipped" (#74). Deployt wird nur über den Lovable-Chat. |
| Live-Website | offline seit 17.12. (Unpublish in Lovable). Bleibt offline bis zur Launch-Freigabe durch Alex. Getestet wird in der Lovable-Vorschau. |
| Nur in PRs | siehe "Offene Pull Requests" |

Hinweis: Lovable schreibt selbst direkt auf main (Autor gpt-engineer-app[bot]), z. B. die Typdatei nach SQL-Änderungen. Agenten pushen nie direkt auf main.

## Läuft gerade

| Was | Wer | Stand |
| --- | --- | --- |
| QK der Nacht-PRs #71, #82, #84, #86, #88, #91 (alle mit Migration) | Claude | heute |
| DB-Paket daraus für den SQL-Editor | Claude | heute, Alex klickt ab 21 Uhr |
| Klick-Test in der Lovable-Vorschau | Claude | nach dem DB-Paket |

## Als Nächstes

| Termin | Was | Wer |
| --- | --- | --- |
| 17.12., ab 21 Uhr | DB-Paket einspielen, danach Klick-Test in der Vorschau | Alex klickt, Claude prüft |
| Tag danach | Supabase Security Advisor, Screenshot an Claude | Alex |
| 19.12. bis 30.12. | RLS-Prüfung aller Tabellen, Optionen-Papier Gesundheitsdaten, Rechner-Kern 2027 | Claude, Alex frei |
| 19.12. | Bundesratsbeschluss vom 18.12. gegen Rechnerwerte prüfen | Claude |
| 22.12. | Übergabe an das Grok-Team (Entwurf im Claude-Projekt: "Übergabe Grok 2026-12-17") | Claude |
| 23.12. bis 01.01. | frei | |
| 02.01. | Entscheidung Gesundheitsdaten, Rechtstexte lesen | Alex |
| ab 05.01. | Sitter-Akquise-Plan (Wachstum) | Team |
| 20.01. | Termin Anwältin | Alex |
| 12.03. | Go/No-go: 50 Sitter, 100 Familien, 1.000 Besucher pro Monat, 10 Anfragen | Alex |
| Launch | erst nach Freigabe durch Alex: Publish in Lovable, Klick-Test live | Alex |

## Offene Pull Requests

| Nr | Thema | Empfehlung |
| --- | --- | --- |
| #37 | ungenutzten Code entfernen | Branch aktualisiert, nach grüner CI mergen |
| #71 | Führungszeugnis-Kopien nach 7 Tagen löschen, Erinnerung nach 3 Tagen | QK heute, Migration |
| #82 | Suche: nur passende Sitter bis 50 km, Vorauswahl 5 | QK heute, Migration |
| #84 | Matching: Fähigkeiten-Katalog für Kind und Sitter | QK heute, Migration |
| #86 | Nachweise einsehen: Ausweis, Praxis, Ausbildung | QK heute, Migration |
| #88 | Sitter mit Sichtvermerk lässt sich löschen (Art. 17 DSGVO) | QK heute, Migration |
| #91 | Haken nur mit Ausweis, Führungszeugnis und Praxis | QK heute, Migration, hängt an #86 |
| #21 | Functions-Deploy: Migrationssperre | warten, solange keine Deploy-Secrets gesetzt werden |
| #28 | DB-Hotfix Familien-Abschluss und Terminende (Migration) | neu aufsetzen und QK |
| #26 | KI-Vorschlag serverseitig annehmen (Migration, CI rot, Konflikte) | später |
| #14, #16, #17 | Design v1.1 | warten auf Design PR 1 (Januar), #14 hat Konflikte |

## Erledigt

### 17.12.2026

Gemergt: #73, #74, #83. Geschlossen: #5 (Idee Nachtbetreuung als Issue gesichert).

- Website offline bis zum Launch (Entscheidung Alex).
- `npm ci` läuft wieder, altes Lockfile `bun.lockb` entfernt.
- Deploy-Workflow meldet "skipped" statt "success", wenn er nichts deployt.

### 16.12.2026

Gemergt: #8, #9, #10, #11, #12, #13, #19, #24, #25, #27, #29, #30, #31, #32, #36, #42, #43, #45, #46, #48, #49, #53, #55, #56, #58, #60, #65, #67, #35, #39.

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

- 17.12., 11:20, Claude: #73, #74, #83 gemergt, #5 geschlossen. Website offline bis Launch. Offen: QK der sechs Nacht-PRs, DB-Paket. Alex: ab 21 Uhr DB-Paket freigeben und Run klicken.
- 16.12., 17:30, Claude: 25 PRs gemergt, vor allem Sicherheit und Rechtstexte. Go-live Teil 1 live, Teil 2 offen. Alex: Teil 2 abschließen.

## Regeln für alle Agenten

1. Zu Beginn jeder Sitzung diese Datei lesen.
2. Nach jedem Merge die Abschnitte "Läuft gerade", "Offene Pull Requests" und "Erledigt" anpassen, im selben PR.
3. Mittags und abends eine Zeile unter "Tagesberichte" ergänzen, wenn an dem Tag gearbeitet wurde.
4. "Muss Alex etwas tun?" enthält höchstens eine Sache.
5. Bei der Wochenübergabe zwischen Claude und Grok reicht der Verweis auf diese Datei plus offene Fragen.
6. Nichts als erledigt eintragen, was nicht gemergt und, wo nötig, live geprüft ist.
7. Aufgaben laufen als GitHub-Issues. Label `coder`: Coder-Agent setzt um. `in-arbeit`: läuft. `qk-offen`: PR wartet auf QK. `alex`: braucht Alex. `idee`: noch nicht eingeplant.
8. Am Ende jeder Sitzung "Letzte Übergabe" oben ersetzen (drei Zeilen). Regeln und Arbeitsweise stehen in AGENTS.md.
