# Go-live für Alex

Die technische Fassung steht in [GO-LIVE-2026-12.md](GO-LIVE-2026-12.md). Hier sind nur die Klicks.

Ein Merge auf `main` ändert die Live-Datenbank nicht. Publish schaltet die Website um. Publish führt kein SQL aus und schaltet die Server-Funktion nicht scharf.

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
| `davon_gerade_als_geprueft_markiert` | eine Zahl. So viele davon sind gerade als geprüft markiert |
| `dokumente_fuehrungszeugnis_ki` | eine Zahl. So viele Führungszeugnisse gehen von „KI geprüft“ auf „in Prüfung“ |
| `kompetenzen_mit_ki_markierung` | eine Zahl. So viele Kompetenz-Zeilen verlieren die KI-Markierung |

Das Ergebnis an die Qualitätskontrolle schicken. Die Zahlen sind die Warteschlange für das Team: so viele Profile muss danach ein Mensch ansehen. Nichts davon jetzt ändern.

## 2. Vorab-Datei 00b, nur ansehen

Datei: [go-live/00b-vorab-rollen-0300-nur-lesen.sql](go-live/00b-vorab-rollen-0300-nur-lesen.sql)

Das ist die Vorbereitung für die spätere Rollen-Änderung ([#8](https://github.com/TechRado/inkludly/pull/8), Datei 0300). **0300 nur ausführen, wenn #8 auf `main` ist und die Qualitätskontrolle sie freigibt.** Diese Datei ändert nichts.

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

## 5. Datei 0300 und Datei 0400, nur wenn freigegeben

Reihenfolge: 0300 ([#8](https://github.com/TechRado/inkludly/pull/8)), dann 0400 ([#25](https://github.com/TechRado/inkludly/pull/25)). 0400 nur, wenn sie auf `main` ist und die Qualitätskontrolle sie freigibt. 0300 ebenfalls nur, wenn #8 auf `main` ist und die Qualitätskontrolle sie freigibt. Sonst überspringen. Nicht aus dem Gedächtnis ausführen. Scheitert eine freigegebene Datei: das davor Freigegebene ist live, diese Datei nicht. Nicht wiederholen, nicht publishen, den Fehler an die Qualitätskontrolle schicken.

## 6. Datei 0600, Teil dieses Go-live

[#31](https://github.com/TechRado/inkludly/pull/31) gehört dazu. Datei auf `main`: `supabase/migrations/20261216000600_fuehrungszeugnis_sighting.sql`. Stand der PR: `f80a1d0`. Liegt die Datei noch nicht auf `main`, STOPP und die Qualitätskontrolle fragen. Nicht selbst aus dem Nebenbranch kopieren.

Ganze Datei in den SQL-Editor. Wahrscheinlich kommen mehrere Rückfragen. Jede nur bestätigen, wenn sie diese Datei zeigt, sonst STOPP.

Scheitert genau dieser Schritt, sind Datei 01 und Datei 02 live. Datei 0600 ist nicht live. Nicht noch einmal ausführen, die Funktion nicht deployen, nicht publishen. Den Fehler an die Qualitätskontrolle schicken.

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

Zum Zeitpunkt dieser Anleitung ist `main` `6c7e2e40de82b08de338fc21129561f1048d489b`. Darin liegen [#32](https://github.com/TechRado/inkludly/pull/32) (Texte), [#24](https://github.com/TechRado/inkludly/pull/24) (Rechner, nur Frontend) und [#27](https://github.com/TechRado/inkludly/pull/27) (Optik). Die gehen mit. [#24](https://github.com/TechRado/inkludly/pull/24) hat keine Migration und keine Server-Funktion. Der Rechner zeigt „Der Rechner für 2027 wird gerade aktualisiert.“ statt neuer Euro-Beträge. Das ist so gewollt, kein Fehler des Go-live.

[#31](https://github.com/TechRado/inkludly/pull/31) ist Teil dieses Go-live und geht mit, sobald es auf `main` liegt. [#26](https://github.com/TechRado/inkludly/pull/26) und [#28](https://github.com/TechRado/inkludly/pull/28) sind nicht Teil dieses Go-live.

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

Screenshot machen, bevor du aufräumst. Die Erste-Hilfe-Datei über den Papierkorb an der Zeile löschen. Die Frage „Zertifikat wirklich löschen?“ mit **Löschen** bestätigen. Du solltest „Zertifikat gelöscht“ sehen. Danach das Testkonto löschen: mit einem Admin-Konto https://inkludly.de/admin öffnen, Reiter **Nutzer**, nur dieses Testkonto, Dialog „Nutzer wirklich löschen?“. Nie ein echtes Konto. Das Ergebnis des Klick-Tests an die Qualitätskontrolle schicken und auf ihre Freigabe warten.

## Betroffene Sitter

Die Zahl `profile_werden_pending` aus Datei 00 ist die Warteschlange. Diese Sitter-Profile stehen nach Datei 02 auf „in Prüfung“. Ein Mensch sieht sie an. Nicht automatisch wieder freigeben.

Textentwurf, **nicht versenden**:

```text
Hallo, wir haben die automatische Prüfung von Nachweisen abgeschaltet. Dein Profil steht deshalb wieder auf „in Prüfung“. Eine KI-Markierung ist kein Nachweis. Das inkludly-Team schaut die Unterlagen an. Du musst nichts erneut hochladen, solange dein Dokument noch in deinem Profil liegt. Dein Konto bleibt nutzbar.
```

## Rückweg

Nur wenn die Qualitätskontrolle es sagt.

Zuerst den Rückweg der zweiten Änderung, danach den der ersten. Der Rückweg der ersten Änderung macht die alten, zu offenen Regeln wieder an. Nutzer können dann wieder Dinge setzen, die sie nicht setzen sollen. Dateien: `supabase/rollbacks/20261216000200_rollback.sql`, danach `supabase/rollbacks/20261216000100_rollback.sql`.

Website und Server-Funktion nur gemeinsam zurück. Ziel ist die Fassung, die vor diesem Publish das Schild **Published** trug. Oben **History**, oder Menü neben dem Chat, **Project → History**. Diese ältere Zeile öffnen, **Revert**, bestätigen. Danach wahrscheinlich noch einmal **Publish**, dann **Publish changes**, sonst bleibt die alte Live-Seite stehen. Revert setzt den Code zurück und spielt die Server-Funktionen dieser Fassung wieder ein. Die Datenbank macht das nicht rückgängig. Nicht die Website zurücksetzen und die neue Funktion liegen lassen, und nicht umgekehrt.

Sieht das Menü anders aus:

```text
Wie stelle ich eine frühere Projektversion wieder her? Bitte nur den Klickpfad nennen. Nichts zurücksetzen.
```

## Sicherungstabelle, erst in 30 Tagen

Datei 02 legt `verification_reset_backup_20261216` an. Die alten Stände liegen dort, damit man sie zurückholen kann. Die Führungszeugnis-Datei löscht der Sichtvermerk aus [#31](https://github.com/TechRado/inkludly/pull/31), nicht diese Tabelle. Alex löscht die Tabelle im SQL-Editor, frühestens 30 Tage nach dem erfolgreichen Klick-Test, und nur nach Freigabe der Qualitätskontrolle. Datum und Auftrag: [loeschfrist-backup-20261216.md](loeschfrist-backup-20261216.md). Die Datei [go-live/99-backup-loeschen-nach-30-tagen.sql](go-live/99-backup-loeschen-nach-30-tagen.sql) heute nicht ausführen.
