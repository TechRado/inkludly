# Go-live für Alex

Die technische Fassung steht in [GO-LIVE-2026-12.md](GO-LIVE-2026-12.md). Hier sind nur die Klicks.

Ein Merge auf `main` ändert die Live-Datenbank nicht. Publish schaltet die Website um. Publish führt kein SQL aus und schaltet die Server-Funktion nicht scharf.

Solange die Repository-Variable `FUNCTIONS_AUTODEPLOY` nicht auf `true` steht, deployt GitHub keine Server-Funktionen (der Lauf „Deploy Edge Functions“ zeigt dann „skipped“), und der Deploy passiert nur über den Lovable-Chat.

## Wer macht was

Vorschlag. Alex entscheidet das am Ende selbst.

| Was | Vorschlag |
| --- | --- |
| SQL-Blöcke kopieren und ausführen | Alex |
| Server-Funktion im Lovable-Chat deployen lassen | Alex |
| Publish | Alex |
| Klick-Test mit einem Sitter-Testkonto | Alex |
| Freigabe jedes nächsten Schritts, auch nach dem Klick-Test | Qualitätskontrolle |

Alle Ergebnisse gehen an die Qualitätskontrolle. Sie gibt den nächsten Schritt frei. Auch nach dem Klick-Test wartest du auf diese Freigabe.

`CERTIFICATE_AI_REVIEW_ENABLED` nicht setzen. Supabase-Deploy-Secrets nicht eintragen, bis die Qualitätskontrolle es sagt. Bis zum Publish im alten Sitter-Profil nichts speichern. Sonst geht die KI-Markierung verloren.

## Bevor du etwas änderst

Warte auf eine ruhige Stunde für die Änderungsdateien, die Funktion und den Publish. Die beiden Vorab-Dateien darfst du vorher ausführen. Sie ändern nichts. Danach wartest du. Nicht weiterklicken, bis die Qualitätskontrolle den nächsten Schritt freigibt.

SQL-Editor: **More → Database → Manage → SQL editor**. Dann **Run**. Das Ergebnis über **Copy JSON** kopieren und an die Qualitätskontrolle schicken.

Sieht das Menü anders aus, diesen Satz in den Projektchat setzen und sonst nichts tun:

```text
Wo öffne ich den SQL-Editor? Bitte nur den Klickpfad nennen. Nichts ausführen und keine Datei anlegen.
```

Bei jeder Änderungsdatei: die ganze Datei kopieren, einfügen, einmal Run. Wahrscheinlich kommen mehrere Rückfragen. Jede Rückfrage nur bestätigen, wenn sie diese Datei zeigt, sonst STOPP.

Wenn etwas anderes kommt als hier beschrieben: **STOPP**. Nichts wiederholen. Nicht noch einmal auf Run klicken. Den Text an die Qualitätskontrolle schicken.

Ob der SQL-Editor mehrere Befehle von selbst als ein Paket zurücknimmt, steht in der Lovable-Doku nicht. Die Änderungsdateien haben deshalb am Anfang `BEGIN` und am Ende `COMMIT`. Entweder gilt die ganze Datei, oder nichts davon.

Die Versionsliste heißt in der Datenbank `supabase_migrations.schema_migrations`. Das ist nur die Liste „diese Änderung war schon dran“. Du musst den Namen nicht eintippen. Er steht in den Dateien.

## 1. Vorab-Datei 00

Datei: [go-live/00-vorab-nur-lesen.sql](go-live/00-vorab-nur-lesen.sql)

Du solltest eine Tabelle sehen. Die Zeile `pruefung` sagt, was geprüft wurde. `ergebnis` ist der Wert. Fehlt die Versionsliste `supabase_migrations.schema_migrations` oder eine gelesene Tabelle, bricht die Datei mit einem Fehler ab. Dann gibt es keine Zeile `tabelle_fehlt`. STOPP. Den Fehler an die Qualitätskontrolle schicken. Nicht noch einmal ausführen.

| pruefung | was du sehen solltest, bevor wir freigeben |
| --- | --- |
| `datenbank_nutzer` | ein Name, kein Fehler |
| `versionszeile_0100` und `versionszeile_0200` | `0`. Steht dort `1`, STOPP |
| `trigger_0100_anzahl` | `0`. Steht dort nicht `0`, STOPP |
| `trigger_0200_anzahl` | `0`. Steht dort nicht `0`, STOPP |
| jede Zeile `spalte_…` | `ja`. Steht irgendwo `nein`, STOPP |
| `darf_versionsliste_schreiben` | `ja`. Steht dort `nein`, STOPP |
| `profile_werden_pending` | eine Zahl. So viele Sitter-Profile verlieren die KI-Vorprüfung und stehen danach auf „in Prüfung“ |
| `davon_gerade_als_geprueft_markiert` | eine Zahl. So viele davon haben gerade `is_verified = true` aus der alten KI-Vorprüfung. Ein Mensch hat sie nicht eingesehen |
| `dokumente_fuehrungszeugnis_ki` | eine Zahl. So viele Führungszeugnisse verlieren den alten KI-Status `ai_checked` und stehen danach auf `pending`, bis jemand sie einsieht |
| `kompetenzen_mit_ki_markierung` | eine Zahl. So viele Kompetenz-Zeilen verlieren die KI-Markierung |

Das Ergebnis an die Qualitätskontrolle schicken. Die Zahlen sind die Warteschlange für das Team: so viele Profile muss danach ein Mensch ansehen. Nichts davon jetzt ändern.

## 2. Vorab-Datei 00b, Pflicht vor Datei 0300

Datei: [go-live/00b-vorab-rollen-0300-nur-lesen.sql](go-live/00b-vorab-rollen-0300-nur-lesen.sql)

Dieser Schritt ist Pflicht. Ohne das Ergebnis startet Datei 0300 nicht. Besonders die Trigger auf `auth.users`: erlaubt ist nur `on_auth_user_created`. Jeder andere Name dort ist auffällig. Diese Datei ändert nichts. [#8](https://github.com/TechRado/inkludly/pull/8) ist gemergt.

Du solltest eine Tabelle mit `abschnitt`, `name`, `detail` sehen. Keine Zeile mit `public.user_roles` bedeutet: in Ordnung. Eine Zeile namens `keine` ist dafür nicht nötig.

| abschnitt | normal | auffällig, dann STOPP und an die Qualitätskontrolle |
| --- | --- | --- |
| `trigger` | eine Zeile `auth.users / on_auth_user_created`, Detail beginnt mit `AFTER INSERT` und endet mit `handle_new_user`. Keine Zeile mit `public.user_roles` | jeder andere Trigger-Name, oder die Zeile `on_auth_user_created` fehlt |
| `funktion_schreibt_rollen` | keine Zeile | jeder Funktionsname |
| `rule` | keine Zeile | jede Zeile |
| `view` | keine Zeile | jede Zeile |
| `matview` | keine Zeile | jede Zeile |
| `admin` | die E-Mails der Leute, die Admin sein sollen, mit Nutzer-Nummer und zwei Datumsangaben | eine fremde E-Mail, oder `keine` |
| `mehrere_rollen` | `keine`, oder Konten mit mehr als einer Rolle | jede Zeile mit einer E-Mail schicken. 0300 nicht starten |

Das Ergebnis enthält E-Mail-Adressen. Nur an die Qualitätskontrolle schicken. Nicht in GitHub schreiben. Nicht in den Lovable-Chat kleben.

## 3. Datei 01, erst nach Freigabe

Datei: [go-live/01-schutzregeln.sql](go-live/01-schutzregeln.sql)

Kein roter Fehler. Wahrscheinlich kommen mehrere Rückfragen. Jede Rückfrage nur bestätigen, wenn sie diese Datei zeigt, sonst STOPP. Danach sofort Datei 02, in derselben Stunde.

Scheitert genau dieser Schritt, ist von diesem Go-live noch nichts live. Datei 01 nicht noch einmal ausführen, Datei 02 nicht starten, die Funktion nicht deployen, nicht publishen. Den Fehler an die Qualitätskontrolle schicken.

## 4. Datei 02

Datei: [go-live/02-ki-zuruecksetzen.sql](go-live/02-ki-zuruecksetzen.sql)

Wahrscheinlich kommen mehrere Rückfragen. Jede Rückfrage nur bestätigen, wenn sie diese Datei zeigt, sonst STOPP. Kein roter Fehler. Diese Datei setzt die KI-Vorprüfung zurück. `manual_approved` und bereits abgelehnte Nachweise bleiben.

Scheitert genau dieser Schritt, ist Datei 01 schon live. Datei 02 nicht noch einmal ausführen, Datei 01 nicht wiederholen, nicht publishen und die Funktion nicht deployen, bis die Qualitätskontrolle es sagt. Den Fehler an die Qualitätskontrolle schicken.

Direkt danach die Kontrolle, nur wenn Datei 02 ohne Fehler durch ist: [go-live/03-kontrolle-danach.sql](go-live/03-kontrolle-danach.sql)

Du solltest sehen:

- `versionszeile_0100` = `protect_verification_profiles_bookings`
- `versionszeile_0200` = `verify_certificate_no_auto_verify`
- `trigger_0100_anzahl` = `9`
- `trigger_0200_anzahl` = `3`

Steht irgendwo `FEHLT` oder eine andere Zahl: STOPP. Die Dateien 01 und 02 nicht noch einmal ausführen. Das Ergebnis an die Qualitätskontrolle schicken.

## 5. Datei 0300, fest nach Datei 02

[#8](https://github.com/TechRado/inkludly/pull/8) ist gemergt. Datei 0300 gehört in diesen Lauf, direkt nach Datei 02, und erst nachdem die Qualitätskontrolle das Ergebnis von Datei 00b freigegeben hat.

Datei: [go-live/03-rollen-whitelist.sql](go-live/03-rollen-whitelist.sql)

Die Versionszeile steckt in der Datei:

```sql
INSERT INTO supabase_migrations.schema_migrations (version, name)
VALUES ('20261216000300', 'signup_role_whitelist');
```

Wahrscheinlich kommen mehrere Rückfragen. Jede nur bestätigen, wenn sie diese Datei zeigt, sonst STOPP. Scheitert der Schritt, sind Datei 01 und Datei 02 live, Datei 0300 nicht. Nicht noch einmal ausführen, nicht publishen. Den Fehler an die Qualitätskontrolle schicken.

Danach kann sich niemand selbst zum Admin machen. Die Anmeldung vergibt nur „eltern“ oder „fachkraft“. Eine Admin-Rolle lässt die Funktion `user_role_write_is_authorized` nur durch, wenn der Aufruf die Rolle `service_role` trägt oder ein schon eingeloggter Admin sie setzt. Der SQL-Editor hat meist kein solches Zeichen und legt darüber keinen Admin an. Bestehende Admins bleiben. Einen neuen Admin setzt die Qualitätskontrolle über einen Aufruf mit `service_role`. Den Schlüssel nicht in den Chat, nicht ins Repo und nicht in diese Anleitung schreiben.

0400 ([#25](https://github.com/TechRado/inkludly/pull/25)) nur, wenn sie auf `main` ist und die Qualitätskontrolle sie freigibt. Sonst überspringen. Scheitert sie, ist 0300 schon live. Nicht wiederholen, nicht publishen. Den Fehler an die Qualitätskontrolle schicken.

## 6. Datei 0600, Teil dieses Go-live

[#31](https://github.com/TechRado/inkludly/pull/31) ist gemergt (`3d332c3`, Code gleich mit dem geprüften Stand `e70f7ca`). Datei: [go-live/06-fuehrungszeugnis-sichtvermerk.sql](go-live/06-fuehrungszeugnis-sichtvermerk.sql)

Die Versionszeile steckt in der Datei:

```sql
INSERT INTO supabase_migrations.schema_migrations (version, name)
VALUES ('20261216000600', 'fuehrungszeugnis_sighting');
```

Wahrscheinlich kommen mehrere Rückfragen. Jede nur bestätigen, wenn sie diese Datei zeigt, sonst STOPP.

Scheitert genau dieser Schritt, ist alles live, was davor ohne Fehler durch ist: Datei 01, Datei 02 und Datei 0300, und Datei 0400 nur, wenn sie gelaufen ist. Datei 0600 ist nicht live. Nicht noch einmal ausführen, die Funktion nicht deployen, nicht publishen. Den Fehler an die Qualitätskontrolle schicken.

Direkt danach die Kontrolle, nur wenn Datei 0600 ohne Fehler durch ist: [go-live/06b-kontrolle-0300-0600-nur-lesen.sql](go-live/06b-kontrolle-0300-0600-nur-lesen.sql). Sie ändert nichts.

Du solltest sehen:

- `versionszeile_0300` = `signup_role_whitelist`
- `versionszeile_0600` = `fuehrungszeugnis_sighting`
- `trigger_0300_anzahl` = `3`
- `alte_rollen_policies_anzahl` = `0`
- `tabelle_sichtvermerk` = `ja`, `tabelle_pruefversuche` = `ja`
- `trigger_0600_anzahl` = `3`

Steht irgendwo `FEHLT` oder eine andere Zahl: STOPP. Nichts wiederholen, die Funktion nicht deployen, nicht publishen. Das Ergebnis an die Qualitätskontrolle schicken.

## 7. Server-Funktion, Stand von #31, direkt danach

In den Projektchat:

```text
Bitte deploye die bestehenden Edge Functions verify-certificate und purge-fuehrungszeugnis-copies unverändert. Erzeuge keine neue Function und ändere den Code nicht. Setze CERTIFICATE_AI_REVIEW_ENABLED nicht.
```

`CERTIFICATE_AI_REVIEW_ENABLED` bleibt ungesetzt. Die KI ist aus.

Kontrolle: **More → Database → Manage → Edge functions**. Beide Namen stehen dort, die Zeit liegt nach diesem Chat.

Die Funktion zu deployen, solange die alte Website noch live ist, ist in Ordnung. Gefährlich ist nur der Publish, bevor diese Funktion deployt ist.

Scheitert genau dieser Schritt, ist Datei 0600 schon live, die alte Funktion bedient die Website noch. Nicht publishen. Den Chat nicht bitten, den Code zu ändern. Das Flag nicht setzen. Die Antwort an die Qualitätskontrolle schicken.

## 8. Publish, direkt nach der Funktion

Oben rechts **Publish**, dann **Publish changes**.

Publish nimmt alles mit, was in diesem Moment auf `main` ist. Eine einzelne Änderung kannst du dort nicht auswählen.

Auf `main` liegen [#42](https://github.com/TechRado/inkludly/pull/42) (Impressum Hilden), [#29](https://github.com/TechRado/inkludly/pull/29), [#8](https://github.com/TechRado/inkludly/pull/8), [#31](https://github.com/TechRado/inkludly/pull/31) und auch [#32](https://github.com/TechRado/inkludly/pull/32), [#24](https://github.com/TechRado/inkludly/pull/24) und [#27](https://github.com/TechRado/inkludly/pull/27). Die gehen mit. [#24](https://github.com/TechRado/inkludly/pull/24) hat keine Migration und keine Server-Funktion. Der Rechner zeigt „Der Rechner für 2027 wird gerade aktualisiert.“ statt neuer Euro-Beträge. Das ist so gewollt, kein Fehler des Go-live.

Wird vor dem Publish noch etwas gemergt, geht es auch mit. Kurz vor dem Publish fragt die Qualitätskontrolle deshalb, welcher Stand auf `main` liegt. [#26](https://github.com/TechRado/inkludly/pull/26) und [#28](https://github.com/TechRado/inkludly/pull/28) sind nicht Teil dieses Go-live.

Scheitert genau dieser Schritt, sind die SQL-Dateien und die neue Funktion schon live, die Website zeigt noch die alte Fassung. Das ist unkritisch. Publish nicht noch einmal klicken und nichts selbst zurücksetzen. Die Meldung an die Qualitätskontrolle schicken.

## 9. Klick-Test

Testkonto: ein **Sitter-Konto**. Kein Admin. Kein echtes Familienkonto. Nie ein echtes Dokument hochladen.

1. Auf https://inkludly.de einloggen.
2. Profil öffnen: https://inkludly.de/sitter/profil
3. Unter Zertifikate die Liste öffnen. Zuerst **Weitere Dokumente**, dann **Erste Hilfe am Kind**. Nie **Erweitertes Führungszeugnis**. Ohne Auswahl ist die Upload-Fläche blass und nimmt keine Datei an. Kommt „Bitte wähle zuerst einen Dokumenttyp aus“, war nichts ausgewählt.
4. Ein Dummy-PDF hochladen, ohne Namen und ohne echte Daten.

Die KI ist aus. Du solltest „Wird manuell geprüft“ sehen, keinen KI-Vorschlag. In der Liste steht „Erste Hilfe am Kind“ mit dem gelben Schild „In Prüfung“, nicht „Geprüft“. Das Profil darf nicht als verifiziert umspringen.

STOPP und einen Screenshot an die Qualitätskontrolle schicken, wenn du „KI-Vorschlag“, „Hokus Pokus“ oder „Prüfung fehlgeschlagen“ siehst, oder das Profil verifiziert wird.

Danach der Admin-Dialog, mit einem zweiten Dummy, nie mit einem echten Führungszeugnis. Dieselbe Testperson lädt ein leeres PDF über **Führungszeugnis zur Einsicht hochladen** hoch. Die Datei enthält keine Namen und keine echten Daten. Du solltest „Wartet auf Einsicht durch inkludly“ sehen.

Mit dem Admin-Konto, nicht mit dem Testkonto: https://inkludly.de/admin, Reiter **Dokumente prüfen**. In der Zeile dieses Dummys auf **Eingesehen**. Der Dialog heißt „Als eingesehen markieren?“ und sagt, die Datei wird gelöscht und nur der Vermerk bleibt. Button **Eingesehen, Datei löschen**. Du solltest „Vermerkt. Die Datei wurde gelöscht.“ sehen. Steht danach **Erneut löschen**: STOPP, nicht noch einmal klicken, Screenshot an die Qualitätskontrolle.

Scheitert der Klick-Test: anhalten. Nichts weiter löschen, nicht noch einmal publishen, nichts selbst zurücksetzen. Screenshot an die Qualitätskontrolle. Den Rückweg nur, wenn sie es sagt.

Screenshot machen, bevor du aufräumst. Das Löschen des Kontos löscht die Dateien im Speicher nicht. Deshalb in dieser Reihenfolge, nur das Testkonto, nie ein echtes Dokument:

1. **More → Storage**, Bucket `sitter-documents`, den Ordner des Testkontos öffnen. Alle Dummy-Dateien dieses Testkontos löschen, also auch „Erste Hilfe am Kind“. Den Ordner neu öffnen: keine Datei mehr da. Ist der Ordner schon leer, ist das in Ordnung.
2. **More → Database**, Tabelle `fuehrungszeugnis_sightings`. Die Zeile des Testkontos löschen. Die Tabelle neu laden: keine Zeile zu diesem Konto. Steht sie noch, STOPP. Das Konto nicht löschen. Die Qualitätskontrolle fragen.
3. Erst dann https://inkludly.de/admin, Reiter **Nutzer**, nur dieses Testkonto, Dialog „Nutzer wirklich löschen?“. Den Reiter neu öffnen: der Name ist weg. Den Bucket noch einmal öffnen: die Dummy-Dateien sind weiter weg.

Sieht ein Menü anders aus, nur den Klickpfad erfragen und nichts löschen:

```text
Wo lösche ich eine Datei im Bucket sitter-documents und eine Zeile in fuehrungszeugnis_sightings? Bitte nur den Klickpfad nennen. Nichts löschen.
```

## Teil 2 (16.12. nachmittags): Dateien 04 und 07, dann Publish

Teil 1 (Dateien 01, 02, 0300, 0600 und die Server-Funktionen) ist am 16.12. live gegangen. Teil 2 spielt zwei weitere Dateien ein und veröffentlicht dann alles, was auf `main` liegt. Es gibt keine neue Server-Funktion.

Weg zum Editor: **Mehr → Database → Manage → SQL editor**. Inhalt jeweils komplett einfügen, **Run**.

### Datei 04: Buchungsregeln

Datei: [go-live/04-buchungsregeln.sql](go-live/04-buchungsregeln.sql). Ändert keine Zeilen. Ersetzt zwei Prüfregeln für Buchungen und Profile: „Nicht erschienen“ geht erst nach Terminbeginn, „Abschließen“ erst nach Terminende.

Danach [go-live/04b-kontrolle-0400-nur-lesen.sql](go-live/04b-kontrolle-0400-nur-lesen.sql). Du solltest sehen: `versionszeile_0400` = `onboarding_booking_rules`, `hilfsfunktionen_0400` = `4`, `booking_trigger_neu` = `ja`, `profil_trigger_neu` = `ja`, `trigger_anzahl` = `2`. Sonst STOPP.

### Datei 07: Abrechnungs-Funktionen entfernen

Datei: [go-live/07-abrechnung-entfernen.sql](go-live/07-abrechnung-entfernen.sql). Löscht zwei Datenbankfunktionen, darunter die, die Steuer-ID und Anschrift von Sittern herausgab. Leert die IP-Adressen in `confirmation_logs`. **Das Leeren lässt sich nicht rückgängig machen.** Die Rückfrage „Run anyway“ nur bestätigen, wenn diese Datei im Editor steht.

Danach [go-live/07b-kontrolle-0700-nur-lesen.sql](go-live/07b-kontrolle-0700-nur-lesen.sql). Du solltest sehen: `versionszeile_0700` = `drop_billing_rpcs`, `abrechnungs_funktionen` = `0`, `policy_abrechnung` = `0`, `ip_adressen_gefuellt` = `0`. Sonst STOPP.

### Publish

Oben rechts **Publish**, dann **Publish changes**. Mit geht alles auf `main`, unter anderem #11 (Abrechnung entfernt), #25, #36 (Datenschutz), #53, #55, #56 und #42 bis #49. Den genauen Commit nennt die Qualitätskontrolle direkt vorher.

Scheitert Datei 04 oder 07: STOPP, nicht publishen, Fehler an die Qualitätskontrolle. Ist 04 gelaufen und 07 nicht, ist das unkritisch: 04 hängt nicht von 07 ab.

### Rückweg Teil 2

Website: wie unten unter „Rückweg“ (History → Revert). Datenbank, nur wenn die Qualitätskontrolle es sagt: zuerst `supabase/rollbacks/20261216000700_rollback.sql`, danach die Versionszeile 0700 löschen. Dann `supabase/rollbacks/20261216000400_rollback.sql`, danach die Versionszeile 0400 löschen. Die geleerten IP-Adressen kommen nicht zurück.

## Teil 3 (17.12. abends): Datei 08, Server-Funktionen, Kontrolle

Ersetzt Schritt 1 und 3 des alten Teil 3 weiter unten. Die Website bleibt offline, es gibt kein Publish. Getestet wird in der Lovable-Vorschau.

Was danach anders ist: Nicht eingesehene Nachweise (Führungszeugnis, Ausweis, Praxis, Ausbildung) werden nach 7 Tagen gelöscht, die Admins bekommen nach 3 Tagen eine Erinnerung. Die Suche zeigt nur passende Sitter bis 50 km. Sitter können Fähigkeiten mit "kann ich" oder "mache ich nicht" angeben. Ein Sitter mit Sichtvermerk lässt sich löschen. Den Haken gibt es nur mit Ausweis, Führungszeugnis und Praxis.

### Schritt 0: Postleitzahlen prüfen (nur lesen)

1. In Lovable: **More → Database → Manage → SQL editor**.
2. Inhalt von [go-live/08a-plz-vorab-nur-lesen.sql](go-live/08a-plz-vorab-nur-lesen.sql) einfügen, **Run**.
3. Steht in der Spalte `ok` true: weiter mit Schritt 1.
4. Steht dort false: STOPP. Datei 08 nicht einspielen. Screenshot an Claude. Sonst findet die neue Suche für manche Eltern niemanden.

`eltern_ohne_plz` stoppt nicht. Diese Eltern sehen nach dem Publish den Hinweis "Bitte tragt eure PLZ im Profil ein."

### Schritt 1: Datei 08 im SQL-Editor

1. In Lovable: **More → Database → Manage → SQL editor**.
2. Inhalt von [go-live/08-nachweise-matching.sql](go-live/08-nachweise-matching.sql) komplett einfügen.
3. **Run**. Kommt "Run anyway", bestätigen.
4. Steht in den Meldungen "pg_cron oder pg_net nicht verfügbar" oder "vault fehlt": kein Fehler, dann zusätzlich Schritt 1b aus dem alten Teil 3.
5. Fehlermeldung: STOPP. Nichts wiederholen. Fehler an Claude. Die Datei gilt ganz oder gar nicht.

### Schritt 2: Server-Funktionen

In den Lovable-Chat:

```text
Bitte deploye die bestehenden Edge Functions purge-fuehrungszeugnis-copies und verify-certificate unverändert. Erzeuge keine neue Function und ändere keinen Code. Setze CERTIFICATE_AI_REVIEW_ENABLED nicht.
```

### Schritt 3: Kontrolle (nur lesen)

SQL-Editor: Inhalt von [go-live/08b-kontrolle-nur-lesen.sql](go-live/08b-kontrolle-nur-lesen.sql), **Run**. Jede Zeile hat ok = true. Nur "zeitplan" darf false sein, wenn Schritt 1b nötig war. Ergebnis als Screenshot an Claude.

Rückweg: die Rollback-Dateien unter `supabase/rollbacks/` für 1400, 1300, 1200, 1100, 1000, 0900, in dieser Reihenfolge. Nur auf Ansage der Qualitätskontrolle.

## Teil 3 (#41): Führungszeugnis nach 7 Tagen löschen, Erinnerung nach 3 Tagen

Erst nach Teil 2 und nach Freigabe der Qualitätskontrolle. Technische Fassung: [20261216000900.md](20261216000900.md).

Was danach anders ist: Ein Führungszeugnis, das niemand einsieht, wird 7 Tage nach dem Hochladen automatisch gelöscht (bisher 30, und bisher lief das gar nicht von selbst). Nach 3 Tagen ohne Einsicht kommt für jeden Admin eine Mitteilung in der Glocke, nur mit der Anzahl, ohne Namen.

### Schritt 1: Datenbank-Änderung

In den Projektchat:

```text
Bitte wende die Migration supabase/migrations/20261216000900_fuehrungszeugnis_retention_7_days.sql unverändert an. Ändere die Datei nicht und lege keine weitere Migration an. Zeige mir danach die Meldungen (NOTICE) der Ausführung.
```

Jede Rückfrage nur bestätigen, wenn sie diese Datei zeigt, sonst STOPP. Kein Geheimnis eintippen: die Datei erzeugt es selbst.

Steht in den Meldungen „pg_cron oder pg_net nicht verfügbar“ oder „vault fehlt“: kein Fehler, aber der Zeitplan fehlt. Dann Schritt 1b. Sonst weiter mit Schritt 2.

### Schritt 1b, nur wenn kein Zeitplan angelegt wurde

In den Projektchat:

```text
Bitte richte einen täglichen Job um 03:15 UTC ein, der die bestehende Edge Function purge-fuehrungszeugnis-copies mit dem Body {"mode":"retention"} aufruft. Der Aufruf muss den Service-Role-Key aus deinen Secrets als Authorization-Header nutzen. Schreibe den Key nicht in eine Datei, nicht in eine Migration und nicht in diesen Chat. Ändere den Code der Function nicht.
```

Die Antwort an die Qualitätskontrolle schicken.

### Schritt 2: Server-Funktion

In den Projektchat:

```text
Bitte deploye die bestehende Edge Function purge-fuehrungszeugnis-copies unverändert. Erzeuge keine neue Function und ändere den Code nicht. Setze CERTIFICATE_AI_REVIEW_ENABLED nicht.
```

Kontrolle: **More → Database → Manage → Edge functions**, die Zeit bei `purge-fuehrungszeugnis-copies` liegt nach diesem Chat.

### Schritt 3: Kontrolle (nur lesen)

SQL-Editor, den Block „Prüfung nach dem Einspielen“ aus [20261216000900.md](20261216000900.md) einfügen, **Run**. Du solltest sehen: `frist_tage` = 7, `zeitplan` = 1, `takt` = `15 3 * * *`, `geheimnis_da` = 1, `spalte_erinnerung` = 1. Bei Schritt 1b steht `zeitplan` auf 0, das ist dann in Ordnung. Sonst STOPP, Ergebnis an die Qualitätskontrolle.

Am Tag danach: zweiter Block aus derselben Notiz. Erwartet `succeeded`. Dann **Edge functions → purge-fuehrungszeugnis-copies → Logs**: der Aufruf um 03:15 UTC hat Status 200. Ein Screenshot an die Qualitätskontrolle. Danach diesen Schritt hier als erledigt vermerken.

Kein Publish nötig: Die Texte (Sitter-Hinweis, Datenschutz „7 Tage“) gehen mit dem nächsten Publish raus. Bis dahin zeigt die Website noch keine Frist an, gelöscht wird trotzdem nach 7 Tagen.

Scheitert Schritt 1: nichts wiederholen, Schritt 2 nicht starten. Scheitert Schritt 2: die alte Function löscht nach Sichtvermerk weiter sofort, der Zeitplan bekommt 403. Unkritisch, aber an die Qualitätskontrolle.

Rückweg: [20261216000900.md](20261216000900.md), Abschnitt „Rückweg“. Nur auf Ansage der Qualitätskontrolle.

## Betroffene Sitter

Die Zahl `profile_werden_pending` aus Datei 00 ist die Warteschlange. Diese Sitter-Profile stehen nach Datei 02 auf „in Prüfung“. Ein Mensch sieht sie an. Nicht automatisch wieder freigeben.

Textentwurf, **nicht versenden**:

```text
Hallo, wir haben die automatische Prüfung von Nachweisen abgeschaltet. Dein Profil steht deshalb wieder auf „in Prüfung“. Eine KI-Markierung ist kein Nachweis. Das inkludly-Team schaut die Unterlagen an. Du musst nichts erneut hochladen, solange dein Dokument noch in deinem Profil liegt. Dein Konto bleibt nutzbar.
```

## Rückweg

Nur wenn die Qualitätskontrolle es sagt.

Umgekehrte Reihenfolge. Zuerst 0600, wenn sie gelaufen ist: `supabase/rollbacks/20261216000600_rollback.sql`. Dann 0400, nur wenn sie gelaufen ist. Dann 0300 mit [go-live/rollback-0300-ohne-truncate.sql](go-live/rollback-0300-ohne-truncate.sql). Diese Kopie gibt `TRUNCATE` nicht an `anon` oder `authenticated` zurück. Die Datei unter `supabase/rollbacks` dafür nicht nehmen. Dann `supabase/rollbacks/20261216000200_rollback.sql`, danach `supabase/rollbacks/20261216000100_rollback.sql`. Der letzte Rückweg macht die alten, zu offenen Regeln wieder an.

Website und Server-Funktion nur gemeinsam zurück. Ziel ist die Fassung, die vor diesem Publish das Schild **Published** trug. Oben **History**, oder Menü neben dem Chat, **Project → History**. Diese ältere Zeile öffnen, **Revert**, bestätigen. Danach wahrscheinlich noch einmal **Publish**, dann **Publish changes**, sonst bleibt die alte Live-Seite stehen. Revert setzt den Code zurück und spielt die Server-Funktionen dieser Fassung wieder ein. Die Datenbank macht das nicht rückgängig. Nicht die Website zurücksetzen und die neue Funktion liegen lassen, und nicht umgekehrt.

Sieht das Menü anders aus:

```text
Wie stelle ich eine frühere Projektversion wieder her? Bitte nur den Klickpfad nennen. Nichts zurücksetzen.
```

## Sicherungstabelle, erst in 30 Tagen

Datei 02 legt `verification_reset_backup_20261216` an. Die alten Stände liegen dort, damit man sie zurückholen kann. Die Führungszeugnis-Datei löscht der Sichtvermerk aus [#31](https://github.com/TechRado/inkludly/pull/31), nicht diese Tabelle. Alex löscht die Tabelle im SQL-Editor, frühestens 30 Tage nach dem erfolgreichen Klick-Test, und nur nach Freigabe der Qualitätskontrolle. Datum und Auftrag: [loeschfrist-backup-20261216.md](loeschfrist-backup-20261216.md). Die Datei [go-live/99-backup-loeschen-nach-30-tagen.sql](go-live/99-backup-loeschen-nach-30-tagen.sql) heute nicht ausführen.

## Beim Launch: Live-Prüfung wieder einschalten (#105)

Solange die Website offline ist, läuft die automatische Live-Prüfung nicht. Sie meldet "skipped". Direkt nach dem Publish zum Launch:

1. Auf GitHub im Repository: Settings, dann Secrets and variables, dann Actions, Reiter Variables.
2. New repository variable. Name `LIVE_SMOKE_ENABLED`, Wert `true`.
3. Fertig. Ab dem nächsten Merge auf `main` prüft der Test wieder Startseite, Login und Rechner.
