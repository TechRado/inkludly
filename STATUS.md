# inkludly Status

Stand: 19.12.2026, 12:50. Zuletzt geändert von: Grok.

Diese Datei ist die eine Wahrheit zum Projektstand. Claude und Grok lesen sie zu Beginn jeder Sitzung und aktualisieren sie nach jedem Merge. Das Dashboard in Claude zeigt denselben Inhalt.

## Muss Alex etwas tun?

Mo 21.12. ab 21 Uhr: Teil 3, Teil 4 und Teil 5 in `docs/deploy/GO-LIVE-ALEX.md`. Datei 08, die Migrationen vom 17.12. und 18.12., die Server-Funktionen. Teil 5 mit Konto löschen nur, wenn `supabase/migrations/20261219000100_konto_loeschen_private_sitter.sql` auf main liegt und die Qualitätskontrolle den Nachzug freigibt. Die Website bleibt offline.

## Letzte Übergabe

19.12., 12:50, Grok. Erledigt: #187 auf main nachgezogen, Anleitung und STATUS und Rechner-Quelle. Der Nachzug für private Sitter-Daten liegt in #188. Offen: nichts davon ist live. Teil 5 nur nach Merge und Freigabe von #188. Nächster Schritt: QK von #187 und #188.

18.12., 13:00, Claude (Coder). Erledigt: alle Coder-PRs vom 17. und 18.12. sind gemergt (Sicherheitslücken, Ranking, Kennenlernen, Löschfrist Führungszeugnis, inaktive Sitter ausblenden, Meldefunktion, Konto löschen, Antwortzeit, Anfrage nur mit Führungszeugnis, live-smoke pausiert). Offen: nichts davon ist live, die Seite ist offline. Nächster Schritt: Einspiel-Liste aller neuen Migrationen auf main für einen Lovable-Abend.

18.12., 12:45, Claude (Eltern- und Sitter-Dashboard). Erledigt: Vergleich beider Konten (Bericht in den Projektdateien unter berichte/), PR #174 mit klaren Fehlern und Gründer-Story in Alex' Worten für Eltern. Offen: Trust-Score ohne Prozent, Sichtbarkeits-Hinweis für Sitter. Nächster Schritt: QK und Merge von #174.

## Was ist wo?

| Ebene | Stand |
| --- | --- |
| main (GitHub) | af05c1c (19.12., #185). Code für Teil 3, 4 und 5 liegt auf main. Die Datenbank dazu fehlt noch. Die Lovable-Vorschau zeigt deshalb Fehler. |
| Live-Datenbank | Teil 1 (01, 02, 0300, 0600) und Teil 2 (04, 07) eingespielt, beide Kontrollen bestanden (16.12.). Teil 3, Teil 4 und Teil 5 fehlen. |
| Live-Server-Funktionen | Stand Teil 1. purge-fuehrungszeugnis-copies und verify-certificate müssen mit Teil 3 neu deployt werden. delete-own-account kommt mit Teil 5. Der GitHub-Workflow deployt nichts (keine Secrets) und meldet das als "skipped" (#74). Deployt wird nur über den Lovable-Chat. |
| Live-Website | offline seit 17.12. Bleibt offline bis zur Launch-Freigabe durch Alex. Getestet wird in der Lovable-Vorschau. |
| Nur in PRs | siehe "Offene Pull Requests" |

Hinweis: Lovable schreibt selbst direkt auf main (Autor gpt-engineer-app[bot]), z. B. die Typdatei nach SQL-Änderungen. Agenten pushen nie direkt auf main.

## Läuft gerade

| Was | Wer | Stand |
| --- | --- | --- |
| Abend-Anleitung Teil 3 bis 5 | Grok | PR #187, wartet auf QK |
| Kontolöschen, private Sitter-Daten | Grok | PR #188, wartet auf QK |
| Go-live Teil 3, 4 und 5 | Alex klickt, Qualitätskontrolle prüft | Mo 21.12. ab 21 Uhr, nach Merge der Anleitung |
| Suche: Filter Fachkraft oder Privatperson, Vorstellungstext (#184) | Claude | Entwurf. Nicht mergen, bis Alex vier Fragen beantwortet |

## Als Nächstes

| Termin | Was | Wer |
| --- | --- | --- |
| Mo 21.12. oder Di 22.12., ab 21 Uhr | Teil 3, 4 und 5 einspielen, danach Klick-Test in der Vorschau | Alex klickt, Qualitätskontrolle prüft |
| 22.12. | Grok übernimmt | Grok |
| 23.12. bis 01.01. | frei | |
| 02.01. | Entscheidung Gesundheitsdaten, Rechtstexte lesen | Alex |
| ab 05.01. | Sitter-Akquise-Plan | Team |
| Januar | Design PR 1 | Team |
| 20.01. | Termin Anwältin | Alex |
| 12.03. | Go/No-go: 50 Sitter, 100 Familien, 1.000 Besucher pro Monat, 10 Anfragen | Alex |
| Launch | erst nach Freigabe durch Alex: Website einschalten, Klick-Test live, LIVE_SMOKE_ENABLED=true | Alex |

## Offene Pull Requests

| Nr | Thema | Empfehlung |
| --- | --- | --- |
| #187 | Abend-Anleitung Teil 3 bis 5 und STATUS 19.12. | QK |
| #188 | Konto löschen: private Sitter-Daten und Unterordner | QK, vor Teil 5 |
| #184 | Suche: Filter Fachkraft oder Privatperson, Vorstellungstext Pflicht | Entwurf. Nicht mergen vor Alex' vier Antworten |
| #160 | STATUS 18.12. mittags | überholt durch den STATUS-Stand 19.12. Nicht extra mergen |
| #128 | Design-Critique der Landingpage | Januar, mit Design |
| #21 | Functions-Deploy: Migrationssperre | warten, solange keine Deploy-Secrets gesetzt werden |
| #28 | DB-Hotfix Familien-Abschluss und Terminende (Migration) | neu aufsetzen und QK |
| #26 | KI-Vorschlag serverseitig annehmen (Migration, CI rot, Konflikte) | später |
| #14, #16, #17 | Design v1.1 | warten auf Design PR 1 (Januar), #14 hat Konflikte |

## Offen für Alex

Nur Alex entscheidet. Aus #184, nicht mergen bevor die Antworten da sind:

1. Ausweis für alle Sitter Bedingung für Anfragen, wie beim Führungszeugnis? Dann eigener PR mit Migration.
2. 150 Zeichen Mindestlänge für den Vorstellungstext? Sitter ohne Text aus der Suche nehmen, mit Migration?
3. Zählen Ergo, Logo, Physio, Integrationshelfer und laufende Ausbildungen als Fachkraft? Heute nur Sonderpäd., Heilpäd., HEP, Pflegefachkraft, Erzieher, abgeschlossen und eingesehen.
4. Das Wort Fachkraft an etwa 20 Stellen durch Sitter ersetzen? Dann eigener PR.

Weiter offen, nur Alex: Teil 3 bis 5 freigeben und am Abend einspielen. Scout-Idee #186. Erinnerungsmail an inaktive Sitter nach 45 Tagen, Vorschlag. Mareike und Verein erst nach Zustimmung. Launch-Freigabe.

## Erledigt

### 18.12.2026

Gemergt, Code auf main, Datenbank erst mit Teil 3 bis 5:

Sicherheit: #148 fremde Rollen nicht abfragbar, #149 Bewertungen ohne Eltern-IDs, #150 Profil-Aufrufe nur eigene ID, #151 private Profiltabellen nur eigenes Profil, #152 Benachrichtigungen feste Texte, #156 Sichtvermerke nicht per TRUNCATE.

Funktionen: #158 Ranking (eingesehene Praxis und Bedarf), #159 Kennenlernen Pflicht und unbezahlt, #161 Referenzen für Eltern, #162 Führungszeugnis-Vermerke 6 Monate nach letzter Tätigkeit gelöscht, #164 inaktive Sitter nach 60 Tagen aus der Suche, #165 Meldefunktion, #166 Konto löschen und Datenexport, #167 Anfragen nur mit eingesehenem Führungszeugnis, #168 Antwortzeit.

Fehler und Texte: #173 Passwort-Reset, #174 Gründer-Story im Eltern-Dashboard und Fehleranzeige, #153 Sitterprofil beim ersten Öffnen, #154 Meine Buchungen ohne Knopf im Knopf, #155 Admin sagt eingesehen statt geprüft, #157 totes Referenz-Abzeichen entfernt, #125 Live-Prüfung pausiert.

#174 ist danach gemergt (4e887c3). Passwort-Reset und Dashboard-Texte sind auf main. Live erst, wenn die Website wieder an ist.

### 19.12.2026

Gemergt: #185. Lokaler vitest-Abbruch behoben (nwsapi 2.2.28).

### 17.12.2026

Gemergt: #37, #71, #73, #74, #82, #83, #84, #86, #88, #91, #93, #123, #124, #136, #138. Geschlossen: #5 (Idee Nachtbetreuung als Issue #94).

- Website offline bis zum Launch (Entscheidung Alex).
- `npm ci` läuft wieder, altes Lockfile `bun.lockb` entfernt.
- Deploy-Workflow meldet "skipped" statt "success", wenn er nichts deployt.
- Code auf main, live erst nach Teil 3: Nachweise (Ausweis, Praxis, Ausbildung) werden eingesehen und gelöscht, unbearbeitete nach 7 Tagen (Entscheidung Alex 17.12.). Führungszeugnis ebenfalls 7 Tage, Erinnerung nach 3 Tagen. Suche nur passende Sitter bis 50 km, Vorauswahl 5. Fähigkeiten-Katalog für Kind und Sitter. Haken nur mit Ausweis, Führungszeugnis und Praxis. Sitter mit Sichtvermerk lässt sich löschen.
- Neu: Übersicht, wer welche Tabelle lesen und ändern darf (`docs/sicherheit/rls-uebersicht.md`). 9 Lücken als Issues #114 bis #122. Die Rechte-Migrationen dazu sind auf main (#126, #127, #129, #130, #132), live erst mit Teil 4a.
- Neu: Rechner-Kern 2027 mit Tests, für Nutzer unsichtbar (Flag aus). Pflegegrad 5: 4.572 Euro für Betreuung, nicht 5.111. Werte vorläufig bis Bundesrat 18.12.
- Neu: Familien können Sittern direkt aus dem Profil schreiben. Startseite und Registrierung sagen "Kostenlos für Familien und Sitter. Kein Abo."
- Neu: Feedback-Dialog mit Alex' Text, ohne Antwortzeit-Versprechen. Alex wird bei neuem Feedback noch nicht benachrichtigt, nur im Admin-Bereich sichtbar.
- live-smoke ist bis zum Launch ausgesetzt (Variable LIVE_SMOKE_ENABLED, #105). Zum Launch setzt Alex die Variable auf `true`, Schritt in `docs/deploy/GO-LIVE-ALEX.md`.

### 16.12.2026

Gemergt: #8, #9, #10, #11, #12, #13, #19, #24, #25, #27, #29, #30, #31, #32, #36, #42, #43, #45, #46, #48, #49, #53, #55, #56, #58, #60, #65, #67, #35, #39.

Was die App jetzt anders macht (vollständig nach Teil 2 und dem Einschalten der Website):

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
| F1 | Keine Paywall vor dem Kontakt | erledigt (#136): Chat ohne Sperre per Test belegt, Knopf "Nachricht schreiben" im Sitter-Profil, Satz auf Startseite und Registrierung |
| F2 | "Zuletzt aktiv", inaktive Profile ausblenden | Code auf main (#164). Live erst mit Teil 4b. Hinweis im Sitter-Bereich fehlt noch (#163) |
| F3 | Prüf-Badges mit Datum | teilweise: Badge "Führungszeugnis eingesehen am" mit Datum da. Anfrage nur mit eingesehenem Führungszeugnis auf main (#167), live erst mit Teil 5 |
| F4 | Antwortquote, Antwortzeit, Erinnerung | Antwortzeit auf main (#168), live erst mit Teil 5. Erinnerung fehlt |
| F5 | Matching nach Diagnose und Erfahrung | teilweise: Matching nach Pflegebedarf da, Ranking nach eingesehener Praxis auf main (#158), live erst mit Teil 4b. Diagnose fehlt, Q1-3 |
| F6 | Meldefunktion, Kennenlern-Hinweis | Meldefunktion auf main (#165), live erst mit Teil 5. Kennenlernen Pflicht auf main (#159), live erst mit Teil 4b |
| F7 | Support ohne Antwortzeit, persönlich von Alex (Entscheidung 17.12.) | erledigt (#138). Konto löschen und Datenexport auf main (#166), live erst mit Teil 5 |
| G1 | Regeln für spätere Bezahlung | nur Regeln, ab Q2 |

## Später wieder einbauen

- Antrags-Generator Verhinderungspflege und Rentenantrag-Hilfe (DRV). Code liegt im Git-Verlauf vor #11.

## Tagesberichte

Format: Datum, Uhrzeit, wer, drei Zeilen (erledigt, offen, muss Alex etwas tun).

- 19.12., 12:50, Grok: #187 ohne den Kontolösch-Fix. Fix liegt in #188. Offen: Pakete nicht live. Alex: Mo 21.12. ab 21 Uhr, Teil 5 nur nach #188.
- 19.12., 12:30, Grok: Abend-Anleitung für Teil 3 bis 5 und STATUS 19.12. Offen: Pakete nicht live. Alex: Mo 21.12. ab 21 Uhr die Anleitung klicken.
- 18.12., 13:00, Claude: Coder-PRs vom 17. und 18.12. gemergt. Nichts davon live. Alex: später ein Abend für die Migrationen.
- 17.12., 12:55, Claude: Sechs Nacht-PRs geprüft und gemergt, Datenbank-Paket 08 gebaut (#107). Alex: damals Teil 3, der Abend ist verschoben.
- 17.12., 11:20, Claude: #73, #74, #83 gemergt, #5 geschlossen. Website offline bis Launch.
- 16.12., 17:30, Claude: 25 PRs gemergt, vor allem Sicherheit und Rechtstexte. Go-live Teil 1 live, Teil 2 offen.

## Regeln für alle Agenten

1. Zu Beginn jeder Sitzung diese Datei lesen.
2. Nach jedem Merge die Abschnitte "Läuft gerade", "Offene Pull Requests" und "Erledigt" anpassen, im selben PR.
3. Mittags und abends eine Zeile unter "Tagesberichte" ergänzen, wenn an dem Tag gearbeitet wurde.
4. "Muss Alex etwas tun?" enthält höchstens eine Sache.
5. Bei der Wochenübergabe zwischen Claude und Grok reicht der Verweis auf diese Datei plus offene Fragen.
6. Nichts als erledigt eintragen, was nicht gemergt und, wo nötig, live geprüft ist.
7. Aufgaben laufen als GitHub-Issues. Label `coder`: Coder-Agent setzt um. `in-arbeit`: läuft. `qk-offen`: PR wartet auf QK. `alex`: braucht Alex. `idee`: noch nicht eingeplant.
8. Am Ende jeder Sitzung "Letzte Übergabe" oben ersetzen (drei Zeilen). Regeln und Arbeitsweise stehen in AGENTS.md.
