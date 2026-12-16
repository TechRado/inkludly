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
| Freigabe nach dem Vorab-Ergebnis | die Prüfung, Alex gibt den Start frei |

## Bevor du etwas änderst

Warte auf eine ruhige Stunde für die Änderungsdateien, die Funktion und den Publish. Die beiden Vorab-Dateien darfst du vorher ausführen. Sie ändern nichts. Danach wartest du. Nicht weiterklicken, bis die Freigabe da ist.

SQL-Editor, so benennt Lovable es heute: **More → Database → Manage → SQL editor**. Dann **Run**.

Sieht das Menü anders aus, diesen Satz in den Projektchat setzen und sonst nichts tun:

```text
Wo öffne ich den SQL-Editor? Bitte nur den Klickpfad nennen. Nichts ausführen und keine Datei anlegen.
```

Bei jeder Datei: die ganze Datei kopieren, einfügen, einmal Run. Lovable kann vor einer Änderung einmal nachfragen. Einmal bestätigen. Eine rote Fehlermeldung ist kein Erfolg.

Wenn etwas anderes kommt als hier beschrieben: **STOPP**. Nichts wiederholen. Nicht noch einmal auf Run klicken. Den Text kopieren und an die Prüfung schicken.

Ob der SQL-Editor mehrere Befehle von selbst als ein Paket zurücknimmt, steht in der Lovable-Doku nicht. Die Änderungsdateien haben deshalb am Anfang `BEGIN` und am Ende `COMMIT`. Entweder gilt die ganze Datei, oder nichts davon.

Die Versionsliste heißt in der Datenbank `supabase_migrations.schema_migrations`. Das ist nur die Liste „diese Änderung war schon dran“. Du musst den Namen nicht eintippen. Er steht in den Dateien.

## 1. Vorab-Datei 00

Datei: [go-live/00-vorab-nur-lesen.sql](go-live/00-vorab-nur-lesen.sql)

Du solltest eine Tabelle sehen. Die Zeile `pruefung` sagt, was geprüft wurde. `ergebnis` ist der Wert.

| pruefung | was du sehen solltest, bevor wir freigeben |
| --- | --- |
| `datenbank_nutzer` | ein Name, kein Fehler |
| `versionszeile_0100` und `versionszeile_0200` | `0`. Steht dort `1` oder `tabelle_fehlt`, STOPP |
| `trigger_0100_anzahl` | `0`. Steht dort nicht `0`, STOPP |
| `trigger_0200_anzahl` | `0`. Steht dort nicht `0`, STOPP |
| jede Zeile `spalte_…` | `ja`. Steht irgendwo `nein`, STOPP |
| `darf_versionsliste_schreiben` | `ja`. Steht dort `nein` oder `tabelle_fehlt`, STOPP |
| `profile_werden_pending` | eine Zahl. So viele Betreuer-Profile verlieren die KI-Vorprüfung und stehen danach auf „in Prüfung“ |
| `davon_gerade_als_geprueft_markiert` | eine Zahl. So viele davon sind gerade als geprüft markiert |
| `dokumente_fuehrungszeugnis_ki` | eine Zahl. So viele Führungszeugnisse gehen von „KI geprüft“ auf „in Prüfung“ |
| `kompetenzen_mit_ki_markierung` | eine Zahl. So viele Kompetenz-Zeilen verlieren die KI-Markierung |

Das Ergebnis schicken. Die Zahlen sind die Warteschlange für das Team: so viele Profile muss danach ein Mensch ansehen. Nichts davon jetzt ändern.

## 2. Vorab-Datei 00b, nur ansehen

Datei: [go-live/00b-vorab-rollen-0300-nur-lesen.sql](go-live/00b-vorab-rollen-0300-nur-lesen.sql)

Das ist die Vorbereitung für die spätere Rollen-Änderung ([#8](https://github.com/TechRado/inkludly/pull/8), Datei 0300). **0300 bleibt später.** Sie wird erst ausgeführt, wenn #8 auf `main` ist und die Prüfung sie freigibt. Diese Datei ändert nichts.

Du solltest eine Tabelle mit `abschnitt`, `name`, `detail` sehen. Jeder Abschnitt hat mindestens eine Zeile. `keine` heißt: dort ist nichts.

| abschnitt | normal | auffällig, dann STOPP und schicken |
| --- | --- | --- |
| `trigger` | eine Zeile `auth.users / on_auth_user_created`, Detail beginnt mit `AFTER INSERT` und endet mit `handle_new_user`. Für `user_roles` ist `keine` in Ordnung | jeder andere Trigger-Name |
| `funktion_schreibt_rollen` | `keine`. Im Repo schreibt die Anlege-Funktion nur das Profil, nicht die Rollentabelle | jeder Funktionsname |
| `rule` | `keine` | jede Zeile außer `keine` |
| `view` | `keine` | jede Zeile außer `keine` |
| `admin` | die E-Mails der Leute, die Admin sein sollen, mit Nutzer-Nummer und zwei Datumsangaben | eine fremde E-Mail, oder `keine` |
| `mehrere_rollen` | `keine`, oder Konten mit mehr als einer Rolle | jede Zeile mit einer E-Mail schicken. Wir entscheiden. 0300 nicht starten |

Das Ergebnis enthält E-Mail-Adressen. Nur an die Prüfung schicken. Nicht in GitHub schreiben. Nicht in den Lovable-Chat kleben.

## 3. Datei 01, erst nach Freigabe

Datei: [go-live/01-schutzregeln.sql](go-live/01-schutzregeln.sql)

Kein roter Fehler. Die Nachfrage zu DROP einmal bestätigen. Danach sofort Datei 02, in derselben Stunde.

## 4. Datei 02

Datei: [go-live/02-ki-zuruecksetzen.sql](go-live/02-ki-zuruecksetzen.sql)

Die Nachfrage zu UPDATE einmal bestätigen. Kein roter Fehler. Diese Datei setzt die KI-Vorprüfung zurück. `manual_approved` und bereits abgelehnte Nachweise bleiben.

Direkt danach die Kontrolle: [go-live/03-kontrolle-danach.sql](go-live/03-kontrolle-danach.sql)

Du solltest sehen:

- `versionszeile_0100` = `protect_verification_profiles_bookings`
- `versionszeile_0200` = `verify_certificate_no_auto_verify`
- `trigger_0100_anzahl` = `9`
- `trigger_0200_anzahl` = `3`

Steht irgendwo `FEHLT` oder eine andere Zahl: STOPP. Die Dateien 01 und 02 nicht noch einmal ausführen.

## 5. Server-Funktion, direkt danach

In den Projektchat, als eigenen Auftrag:

```text
Bitte deploye die Edge Function verify-certificate aus supabase/functions/verify-certificate unverändert. Erzeuge keine neue Function und ändere den Code nicht.
```

Kontrolle: **More → Database → Manage → Edge functions**. `verify-certificate` steht dort, die Zeit liegt nach diesem Chat.

Die Funktion zu deployen, solange die alte Website noch live ist, ist in Ordnung. Die alte Website schickt die Dokument-Nummer schon mit. Gefährlich ist nur der Publish, bevor diese Funktion deployt ist. Dann trifft die neue Website die alte Funktion, und der Upload bricht.

## 6. Publish, direkt nach der Funktion

Oben rechts **Publish**, dann **Publish changes**.

Publish nimmt alles mit, was in diesem Moment auf `main` ist. Eine einzelne Änderung kannst du dort nicht auswählen.

Design [#13](https://github.com/TechRado/inkludly/pull/13) liegt auf `main` und geht mit. [#27](https://github.com/TechRado/inkludly/pull/27) ist nur Optik und kein Muss. Ist #27 schon auf `main`, geht es mit. Darauf warten musst du nicht. Die Textkorrektur N1 ist [#32](https://github.com/TechRado/inkludly/pull/32). Sie geht nur mit, wenn sie geprüft auf `main` liegt. Sonst nicht darauf warten. `FeatureCard` und `SpecializationBadge` werden von keiner Seite benutzt. `InclusionDeco` ist in Ordnung.

## 7. Klick-Test

Testkonto: ein **Sitter-Konto**. Kein Admin. Kein echtes Familienkonto.

1. Auf https://inkludly.de einloggen.
2. Profil öffnen: https://inkludly.de/sitter/profil
3. Ein Dummy-PDF hochladen, ohne Namen und ohne echte Daten. Kein Führungszeugnis.
4. Lesen, was auf dem Bildschirm steht.

Du solltest sinngemäß sehen: ein KI-Vorschlag wird erstellt, das Profil ist noch nicht verifiziert, die Freigabe macht das Team. Das Profil darf nicht als verifiziert umspringen.

STOPP und einen Screenshot schicken, wenn du „Hokus Pokus“ siehst, das Profil verifiziert wird, oder „Prüfung fehlgeschlagen“ kommt.

## Betroffene Sitter

Die Zahl `profile_werden_pending` aus Datei 00 ist die Warteschlange. Diese Profile stehen nach Datei 02 auf „in Prüfung“. Ein Mensch sieht sie an. Nicht automatisch wieder freigeben.

Textentwurf, **nicht versenden**:

```text
Hallo, wir haben die automatische Prüfung von Nachweisen abgeschaltet. Dein Profil steht deshalb wieder auf „in Prüfung“. Eine KI-Markierung ist kein Nachweis. Das inkludly-Team schaut die Unterlagen an. Du musst nichts erneut hochladen, solange dein Dokument noch in deinem Profil liegt. Dein Konto bleibt nutzbar.
```

## Rückweg

Nur wenn die Prüfung es sagt.

Zuerst den Rückweg der zweiten Änderung, danach den der ersten. Der Rückweg der ersten Änderung macht die alten, zu offenen Regeln wieder an. Nutzer können dann wieder Dinge setzen, die sie nicht setzen sollen. Dateien: `supabase/rollbacks/20261216000200_rollback.sql`, danach `supabase/rollbacks/20261216000100_rollback.sql`.

Website zurück: oben **History**, oder Menü neben dem Chat, **Project → History**. Die Zeile mit dem Schild **Published** ist die heute live sichtbare Fassung. Eine ältere Zeile öffnen, **Revert**, bestätigen. Das setzt die Website zurück und spielt die Server-Funktionen dieser alten Fassung wieder ein. Die Datenbank macht das nicht rückgängig.

Sieht das Menü anders aus:

```text
Wie stelle ich eine frühere Projektversion wieder her? Bitte nur den Klickpfad nennen. Nichts zurücksetzen.
```

## Sicherungstabelle, erst in 30 Tagen

Datei 02 legt `verification_reset_backup_20261216` an. Die alten Stände liegen dort, damit man sie zurückholen kann. Alex löscht sie im SQL-Editor, frühestens 30 Tage nach dem erfolgreichen Klick-Test. Datum und Auftrag: [loeschfrist-backup-20261216.md](loeschfrist-backup-20261216.md). Die Datei [go-live/99-backup-loeschen-nach-30-tagen.sql](go-live/99-backup-loeschen-nach-30-tagen.sql) heute nicht ausführen.

## Später, nicht in diesem Lauf

0300 ([#8](https://github.com/TechRado/inkludly/pull/8)) und 0400 ([#25](https://github.com/TechRado/inkludly/pull/25)) erst, wenn sie auf `main` sind und die Prüfung sie freigibt. Die Lücke in der Versionsliste ist so in Ordnung. [#11](https://github.com/TechRado/inkludly/pull/11) hat die Datei `20261216000700`, nicht `0400`.
