# Go-live für Alex

Die technische Fassung steht in [GO-LIVE-2026-12.md](GO-LIVE-2026-12.md). Hier sind nur die Klicks.

Ein Merge auf `main` ändert die Live-Datenbank nicht. Die Website bleibt offline, bis Alex den Launch freigibt. Am Abend 21.12. gilt nur der Abschnitt "Abend 21.12.".

Solange die Repository-Variable `FUNCTIONS_AUTODEPLOY` nicht auf `true` steht, deployt GitHub keine Server-Funktionen (der Lauf „Deploy Edge Functions“ zeigt dann „skipped“), und der Deploy passiert nur über den Lovable-Chat.

## Abend 21.12.: Teil 3, Teil 4 und Teil 5

Diese Anleitung ist für einen Abend. Teil 1 und Teil 2 sind schon live. Heute kommen Teil 3, Teil 4a, Teil 4b und Teil 5. Die Website bleibt offline. Getestet wird in der Lovable-Vorschau.

Reihenfolge: zuerst Teil 3, dann Teil 4a, dann Teil 4b, dann Teil 5. Nicht überspringen.

Weg zum SQL-Editor: More, dann Database, dann Manage, dann SQL editor. Die ganze Datei kopieren, einfügen, einmal Run. Ergebnis mit Copy JSON kopieren und an die Qualitätskontrolle schicken.

Weg zum Lovable-Chat: den Text aus dem Kasten unverändert senden. Nichts dazuschreiben.

Stimmt ein Wert nicht, oder kommt ein Fehler: STOPP. Nicht noch einmal Run. Nicht den nächsten Schritt. Nichts selbst zurücksetzen. Den Text oder Screenshot an die Qualitätskontrolle schicken.

Rückweg nur, wenn die Qualitätskontrolle es sagt. Dann die genannte Rollback-Datei im SQL-Editor.

Versionsliste: Wer eine Migration im SQL-Editor ausführt, bekommt keine Zeile in supabase_migrations.schema_migrations. Das DELETE aus schema_migrations beim Rückweg ist nur nötig, wenn Lovable die Datei als Migration geführt hat. 0 gelöschte Zeilen sind kein Fehler. Die Dateien vom 17.12., 18.12. und 19.12. schreiben die Versionszeile nicht selbst.

CERTIFICATE_AI_REVIEW_ENABLED nicht setzen. Kein Geheimnis in den Chat, nicht ins Repo, nicht in diese Anleitung.

Sieht ein Menü anders aus, nur diesen Satz in den Chat:

```text
Wo öffne ich den SQL-Editor? Bitte nur den Klickpfad nennen. Nichts ausführen und keine Datei anlegen.
```

## Teil 3: Datei 08, zwei Server-Funktionen, Kontrolle 08b

Functions: purge-fuehrungszeugnis-copies und verify-certificate. Beide schon da, nur neu deployen.
DB-Änderung: ja. Datei 08. Das sind die Migrationen 20261216000900 bis 20261216001400 in einer Datei.
Commit: f144998 (#107).
Risiko: Die Suche findet niemanden, wenn Postleitzahlen in plz_geodata fehlen. Sitter mit Radius über 50 km stehen danach auf 50 km. Nicht eingesehene Nachweise gehen nach 7 Tagen weg.
Rückweg: supabase/rollbacks/20261216001400_rollback.sql, dann 1300, 1200, 1100, 1000, 0900, in dieser Reihenfolge. Nur auf Ansage der Qualitätskontrolle.

Was danach anders ist: Nicht eingesehene Nachweise (Führungszeugnis, Ausweis, Praxis, Ausbildung) werden nach 7 Tagen gelöscht. Die Admins bekommen nach 3 Tagen eine Erinnerung. Die Suche zeigt nur passende Sitter bis 50 km. Sitter können Fähigkeiten mit "kann ich" oder "mache ich nicht" angeben. Ein Sitter mit Sichtvermerk lässt sich löschen. Den Haken gibt es nur mit Ausweis, Führungszeugnis und Praxis.

### Teil 3, Schritt 0: Postleitzahlen prüfen (nur lesen)

1. SQL-Editor öffnen.
2. Datei docs/deploy/go-live/08a-plz-vorab-nur-lesen.sql komplett kopieren, einfügen, Run.
3. Erwartet: Spalte ok = true. plz_mit_geodaten mindestens 8000. sitter_ohne_geodaten = 0. eltern_ohne_geodaten = 0.
4. eltern_ohne_plz stoppt nicht. Diese Eltern sehen in der Vorschau den Hinweis "Bitte tragt eure PLZ im Profil ein."
5. Steht ok auf false, oder eine der drei Zahlen nicht wie erwartet: STOPP. Datei 08 nicht einspielen. Ergebnis an die Qualitätskontrolle.

### Teil 3, Schritt 1: Datei 08

1. SQL-Editor öffnen.
2. Datei docs/deploy/go-live/08-nachweise-matching.sql komplett kopieren, einfügen, Run.
3. Kommt "Run anyway", nur bestätigen, wenn diese Datei im Editor steht.
4. Erwartet: kein roter Fehler. Die Datei hat BEGIN und COMMIT. Entweder gilt alles, oder nichts.
5. Steht in den Meldungen "pg_cron oder pg_net nicht verfügbar" oder "vault fehlt": kein Abbruch. Dann Schritt 1b. Sonst weiter mit Schritt 2.
6. Fehlermeldung: STOPP. Nichts wiederholen. Text an die Qualitätskontrolle.

### Teil 3, Schritt 1b, nur wenn kein Zeitplan angelegt wurde

In den Lovable-Chat:

```text
Bitte richte einen täglichen Job um 03:15 UTC ein, der die bestehende Edge Function purge-fuehrungszeugnis-copies mit dem Body {"mode":"retention"} aufruft. Der Aufruf muss den Service-Role-Key aus deinen Secrets als Authorization-Header nutzen. Schreibe den Key nicht in eine Datei, nicht in eine Migration und nicht in diesen Chat. Ändere den Code der Function nicht. Die Website bleibt offline. Schalte die Website nicht frei.
```

Antwort an die Qualitätskontrolle. Danach Schritt 2.

### Teil 3, Schritt 2: Server-Funktionen

In den Lovable-Chat:

```text
Bitte deploye die bestehenden Edge Functions purge-fuehrungszeugnis-copies und verify-certificate unverändert. Erzeuge keine neue Function und ändere keinen Code. Setze CERTIFICATE_AI_REVIEW_ENABLED nicht. Die Website bleibt offline. Schalte die Website nicht frei.
```

Kontrolle: More, dann Database, dann Manage, dann Edge functions. Beide Namen stehen dort. Die Zeit liegt nach diesem Chat.

Scheitert dieser Schritt: Datei 08 ist schon live. Die alten Funktionen laufen noch. Chat nicht bitten, den Code zu ändern. Flag nicht setzen. STOPP. Antwort an die Qualitätskontrolle.

Rückweg Funktion: nur auf Ansage. Im Lovable-Chat die beiden Funktionen auf den Stand vor diesem Deploy zurück. Die Website bleibt offline.

### Teil 3, Schritt 3: Kontrolle 08b (nur lesen)

1. SQL-Editor öffnen.
2. Datei docs/deploy/go-live/08b-kontrolle-nur-lesen.sql komplett kopieren, einfügen, Run.
3. Erwartet: jede Zeile ok = true. Nur zeitplan darf false sein, wenn Schritt 1b nötig war.
4. Die Zeilen heißen: frist_fuehrungszeugnis_7_tage, spalte_erinnerung, zeitplan, radius_max_50, faehigkeiten_kann_ich, suche_mit_faehigkeiten, nachweis_vermerke, nachweis_stichtag, loeschen_mit_vermerk, haken_funktion.
5. Steht irgendwo false, außer zeitplan nach Schritt 1b: STOPP. Datei 08 nicht noch einmal. Ergebnis an die Qualitätskontrolle.
6. Das Ergebnis von 08b an die Qualitätskontrolle schicken. Ohne diese Freigabe nicht mit Teil 4a anfangen.

Rückweg Teil 3, nur auf Ansage, in dieser Reihenfolge:
- supabase/rollbacks/20261216001400_rollback.sql
- supabase/rollbacks/20261216001300_rollback.sql
- supabase/rollbacks/20261216001200_rollback.sql
- supabase/rollbacks/20261216001100_rollback.sql
- supabase/rollbacks/20261216001000_rollback.sql
- supabase/rollbacks/20261216000900_rollback.sql
Die auf 50 gesenkten Radien bleiben bei 50. Gelöschte Dateien kommen nicht zurück.

Teil 4a erst nach dieser Kontrolle und nach Freigabe.

## Teil 4a: fünf Rechte-Migrationen vom 17.12. (#145)

Functions: keine.
DB-Änderung: ja. Nur Policies und Rechte. Keine Daten.
Commit: 518aae5. Darin #126, #127, #129, #130, #132.
Risiko: Ein übersehener App-Weg bekommt einen Rechtefehler. Altkonten ohne Rolle können nach 0500 nichts Neues anlegen. Darum zuerst die Zählung.
Rückweg: je Datei die Rollback-Datei in supabase/rollbacks/. Die Versionszeile nur löschen, wenn Lovable die Datei als Migration geführt hat. 0 Zeilen sind kein Fehler. Keine Daten betroffen.

Bedingungen der Qualitätskontrolle: Teil 3 muss fertig sein. Datei 08a muss ok = true gezeigt haben. CERTIFICATE_AI_REVIEW_ENABLED nicht setzen. 08b muss an die Qualitätskontrolle gegangen sein. Die Zählung vor den fünf Dateien muss viermal 0 ergeben. Sonst STOPP.

Reihenfolge der Dateien:
1. supabase/migrations/20261217000100_matching_nur_mit_login.sql
2. supabase/migrations/20261217000200_manual_trackings_nur_lesen.sql
3. supabase/migrations/20261217000300_conversations_gegenseite_pruefen.sql
4. supabase/migrations/20261217000400_confirmation_logs_nur_lesen.sql
5. supabase/migrations/20261217000500_rollen_in_rls.sql

Datei 00100 braucht Teil 3 vorher. Die Funktion get_matching_sitters muss 7 Parameter haben.

Chat-Text aus #145, ohne Website-Schritt. Nur nutzen, wenn die Qualitätskontrolle den Chat-Weg sagt. Danach trotzdem jede Kontrolle unten.

```text
Bitte wende diese fünf Migrationsdateien aus dem Repository unverändert und in dieser Reihenfolge auf die Datenbank an:
supabase/migrations/20261217000100_matching_nur_mit_login.sql
supabase/migrations/20261217000200_manual_trackings_nur_lesen.sql
supabase/migrations/20261217000300_conversations_gegenseite_pruefen.sql
supabase/migrations/20261217000400_confirmation_logs_nur_lesen.sql
supabase/migrations/20261217000500_rollen_in_rls.sql
Ändere nichts an den Dateien, an anderem Code oder an Daten. Die Website bleibt offline. Schalte die Website nicht frei. Sag mir danach nur, ob jede Datei ohne Fehler durchlief.
```

Hauptweg an diesem Abend: SQL-Editor, eine Datei nach der anderen, nach jeder Datei die Kontrolle.

### Teil 4a, Schritt 0: Zählung vor den fünf Dateien (nur lesen)

Quelle: docs/deploy/20261217000500.md. Vor den fünf Dateien, nicht erst vor 0500.

1. SQL-Editor öffnen.
2. Diesen Block einfügen, Run:

```sql
SELECT
  (SELECT count(*) FROM public.profiles p
     WHERE NOT EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = p.user_id)) AS ohne_rolle,
  (SELECT count(DISTINCT p.user_id) FROM public.sitter_profiles sp JOIN public.profiles p ON p.id = sp.profile_id
     WHERE NOT public.has_role(p.user_id, 'fachkraft')) AS sitter_ohne_fachkraft,
  (SELECT count(DISTINCT c.parent_id) FROM public.children c
     WHERE NOT public.has_role(c.parent_id, 'eltern')) AS kinder_ohne_eltern,
  (SELECT count(*) FROM (SELECT user_id FROM public.user_roles WHERE role IN ('eltern','fachkraft')
     GROUP BY user_id HAVING count(DISTINCT role) > 1) x) AS beide_rollen;
```

3. Erwartet: ohne_rolle = 0, sitter_ohne_fachkraft = 0, kinder_ohne_eltern = 0, beide_rollen = 0.
4. Steht irgendwo mehr als 0: STOPP. Keine der fünf Dateien einspielen. Die vier Zahlen an die Qualitätskontrolle. Die Abfrage zeigt nur Zahlen, keine Namen.

### Teil 4a, Datei 00100

1. SQL-Editor. Datei supabase/migrations/20261217000100_matching_nur_mit_login.sql komplett kopieren, Run.
2. Kein Fehler: weiter zur Kontrolle. Fehler: STOPP.
3. Kontrolle, nur lesen:

```sql
SELECT has_function_privilege('anon', 'public.get_matching_sitters(text, text[], text, text[], boolean, boolean, text[])', 'EXECUTE') AS anon,
       has_function_privilege('authenticated', 'public.get_matching_sitters(text, text[], text, text[], boolean, boolean, text[])', 'EXECUTE') AS eingeloggt;
```

4. Erwartet: anon = false, eingeloggt = true.
5. Anderer Wert: STOPP.
6. Rückweg: supabase/rollbacks/20261217000100_rollback.sql, danach DELETE FROM supabase_migrations.schema_migrations WHERE version = '20261217000100';

### Teil 4a, Datei 00200

1. SQL-Editor. Datei supabase/migrations/20261217000200_manual_trackings_nur_lesen.sql komplett kopieren, Run.
2. Kontrolle:

```sql
SELECT polname FROM pg_policy WHERE polrelid = 'public.manual_trackings'::regclass ORDER BY 1;
SELECT has_table_privilege('authenticated', 'public.manual_trackings', 'INSERT') AS insert_ok,
       has_table_privilege('authenticated', 'public.manual_trackings', 'UPDATE') AS update_ok,
       has_table_privilege('authenticated', 'public.manual_trackings', 'SELECT') AS select_ok;
```

3. Erwartet: nur die zwei Policies "Parents can view own trackings" und "Sitters can view own trackings". insert_ok = false, update_ok = false, select_ok = true.
4. Anderer Wert: STOPP.
5. Rückweg: supabase/rollbacks/20261217000200_rollback.sql, danach die Versionszeile 20261217000200 löschen.

### Teil 4a, Datei 00300

1. SQL-Editor. Datei supabase/migrations/20261217000300_conversations_gegenseite_pruefen.sql komplett kopieren, Run.
2. Kontrolle:

```sql
SELECT polname, pg_get_expr(polwithcheck, polrelid) FROM pg_policy
WHERE polrelid = 'public.conversations'::regclass AND polcmd = 'a';
SELECT has_function_privilege('anon', 'public.can_create_conversation(uuid, uuid)', 'EXECUTE');
```

3. Erwartet: eine Zeile mit can_create_conversation(parent_id, sitter_user_id), dann false.
4. Anderer Wert: STOPP.
5. Rückweg: supabase/rollbacks/20261217000300_rollback.sql, danach die Versionszeile 20261217000300 löschen.

### Teil 4a, Datei 00400

1. SQL-Editor. Datei supabase/migrations/20261217000400_confirmation_logs_nur_lesen.sql komplett kopieren, Run.
2. Kontrolle:

```sql
SELECT polname FROM pg_policy WHERE polrelid = 'public.confirmation_logs'::regclass ORDER BY 1;
SELECT has_table_privilege('authenticated', 'public.confirmation_logs', 'UPDATE') AS update_ok,
       has_table_privilege('authenticated', 'public.confirmation_logs', 'SELECT') AS select_ok;
```

3. Erwartet: nur "Users can view own confirmation logs". update_ok = false, select_ok = true.
4. Anderer Wert: STOPP.
5. Rückweg: supabase/rollbacks/20261217000400_rollback.sql, danach die Versionszeile 20261217000400 löschen.

### Teil 4a, Datei 00500

Nur wenn Schritt 0 viermal 0 gezeigt hat.

1. SQL-Editor. Datei supabase/migrations/20261217000500_rollen_in_rls.sql komplett kopieren, Run.
2. Kontrolle:

```sql
SELECT c.relname, p.polname, pg_get_expr(p.polwithcheck, p.polrelid)
FROM pg_policy p JOIN pg_class c ON c.oid = p.polrelid
WHERE p.polname IN ('Sitters can insert own profile', 'Parents can insert children', 'Parents can create bookings');
```

3. Erwartet: drei Zeilen, jede mit has_role(...).
4. Anderer Wert: STOPP.
5. Rückweg: supabase/rollbacks/20261217000500_rollback.sql, danach die Versionszeile 20261217000500 löschen.

Teil 4b erst nach diesen Kontrollen und nach Freigabe.

## Teil 4b: elf Migrationen (#182), nach Zeitstempel

Functions: keine.
DB-Änderung: ja.
Commit: cbfd215. Darin #148, #149, #150, #151, #152, #156, #158, #159, #161, #162, #164.
Risiko: Die Sortierung der Suche ändert sich. Sitter ohne Login seit 60 Tagen verschwinden aus der Suche. Der erste Lauf der Löschfrist löscht überfällige Führungszeugnis-Vermerke. Das ist gewollt und kommt nicht zurück. Ohne 01300 kann in der Vorschau niemand buchen, die Vorschau hat den neuen App-Stand schon.
Rückweg: je Datei die Rollback-Datei. Die Versionszeile nur löschen, wenn Lovable die Datei als Migration geführt hat. 0 Zeilen sind kein Fehler. Bei 00700, 01000, 01300 und 18000100 zuerst das Frontend zurück. Gelöschte Vermerke aus 18000200 kommen nicht zurück. Rückweg Pflicht: zuerst 18000300, dann 18000200. Grund: der Rollback von 18000200 löscht sitter_letzte_taetigkeit, und 18000300 braucht diese Funktion.

Bedingungen der Qualitätskontrolle: Teil 3 muss fertig sein. Datei 08a muss ok = true gezeigt haben. CERTIFICATE_AI_REVIEW_ENABLED nicht setzen. 08b muss an die Qualitätskontrolle gegangen sein. Teil 4a muss fertig sein.

Die Dateien 20261217000600 bis 20261218000300 haben ältere Zeitstempel als 20261218000400 bis 0700. Heute nur diese elf, streng nach Zeitstempel. 00400 bis 00700 gehören zu Teil 5.

Reihenfolge:
1. supabase/migrations/20261217000600_rollen_nur_fuer_sich_selbst.sql
2. supabase/migrations/20261217000700_reviews_oeffentlich_ohne_ids.sql
3. supabase/migrations/20261217000800_profile_views_eigene_id.sql
4. supabase/migrations/20261217000900_private_profile_nur_eigene.sql
5. supabase/migrations/20261217001000_notifications_feste_texte.sql
6. supabase/migrations/20261217001100_sightings_kein_truncate.sql
7. supabase/migrations/20261217001200_ranking_praxis.sql
8. supabase/migrations/20261217001300_kennenlernen_pflicht.sql
9. supabase/migrations/20261218000100_referenzen_fuer_eltern.sql
10. supabase/migrations/20261218000200_fuehrungszeugnis_loeschfrist.sql
11. supabase/migrations/20261218000300_inaktive_sitter_ausblenden.sql

Chat-Text aus #182, ohne Website-Schritt. Nur nutzen, wenn die Qualitätskontrolle den Chat-Weg sagt. Vorher die Zählungen. Danach jede Kontrolle.

```text
Bitte wende diese elf Migrationsdateien aus dem Repository unverändert und in dieser Reihenfolge auf die Datenbank an:
supabase/migrations/20261217000600_rollen_nur_fuer_sich_selbst.sql
supabase/migrations/20261217000700_reviews_oeffentlich_ohne_ids.sql
supabase/migrations/20261217000800_profile_views_eigene_id.sql
supabase/migrations/20261217000900_private_profile_nur_eigene.sql
supabase/migrations/20261217001000_notifications_feste_texte.sql
supabase/migrations/20261217001100_sightings_kein_truncate.sql
supabase/migrations/20261217001200_ranking_praxis.sql
supabase/migrations/20261217001300_kennenlernen_pflicht.sql
supabase/migrations/20261218000100_referenzen_fuer_eltern.sql
supabase/migrations/20261218000200_fuehrungszeugnis_loeschfrist.sql
supabase/migrations/20261218000300_inaktive_sitter_ausblenden.sql
Ändere nichts an den Dateien, an anderem Code oder an Daten. Die Website bleibt offline. Schalte die Website nicht frei. Sag mir, ob jede Datei ohne Fehler durchlief.
```

Hauptweg: SQL-Editor, eine Datei nach der anderen.

### Teil 4b, Datei 00600

1. SQL-Editor. Datei supabase/migrations/20261217000600_rollen_nur_fuer_sich_selbst.sql komplett kopieren, Run.
2. Kontrolle:

```sql
SELECT public.is_admin((SELECT user_id FROM public.user_roles WHERE role = 'admin' LIMIT 1)) AS als_postgres;
```

3. Erwartet im SQL-Editor: true.
4. Anderer Wert oder keine Zeile: STOPP.
5. Rückweg: supabase/rollbacks/20261217000600_rollback.sql, danach die Versionszeile 20261217000600 löschen.

### Teil 4b, Datei 00700

1. SQL-Editor. Datei supabase/migrations/20261217000700_reviews_oeffentlich_ohne_ids.sql komplett kopieren, Run.
2. Kontrolle:

```sql
SELECT has_table_privilege('anon', 'public.reviews', 'SELECT') AS anon_tabelle,
       has_function_privilege('anon', 'public.get_sitter_reviews(uuid)', 'EXECUTE') AS anon_funktion;
```

3. Erwartet: anon_tabelle = false, anon_funktion = true.
4. Anderer Wert: STOPP.
5. Danach in der Vorschau: ohne Login ein Sitter-Profil mit Bewertung öffnen. Bewertungen sollen sichtbar sein. Fehlen sie: STOPP, Screenshot an die Qualitätskontrolle.
6. Rückweg: zuerst Frontend zurück. Dann supabase/rollbacks/20261217000700_rollback.sql, danach die Versionszeile 20261217000700 löschen.

### Teil 4b, Datei 00800

1. SQL-Editor. Datei supabase/migrations/20261217000800_profile_views_eigene_id.sql komplett kopieren, Run.
2. Kontrolle:

```sql
SELECT polname FROM pg_policy WHERE polrelid = 'public.sitter_profile_views'::regclass ORDER BY 1;
SELECT prosecdef, proconfig FROM pg_proc WHERE oid = 'public.get_profile_view_stats(uuid)'::regprocedure;
```

3. Erwartet: "Admins can view profile views" und "Profile views insert own viewer id". prosecdef = true, proconfig enthält search_path=public.
4. Anderer Wert: STOPP.
5. Rückweg: supabase/rollbacks/20261217000800_rollback.sql, danach die Versionszeile 20261217000800 löschen.

### Teil 4b, vor Datei 00900: Paare zählen (nur lesen)

Quelle: docs/deploy/20261217000900.md.

```sql
SELECT count(*) AS falsche_paare_profile
FROM public.profiles_private pp
LEFT JOIN public.profiles p ON p.id = pp.profile_id
WHERE p.id IS NULL OR p.user_id <> pp.user_id;

SELECT count(*) AS falsche_paare_sitter
FROM public.sitter_profiles_private spp
LEFT JOIN public.sitter_profiles sp ON sp.id = spp.sitter_profile_id
LEFT JOIN public.profiles p ON p.id = sp.profile_id
WHERE p.id IS NULL OR p.user_id <> spp.user_id;
```

Erwartet: beide 0. Steht eine Zahl über 0: STOPP. Nicht selbst löschen. Zahlen an die Qualitätskontrolle. Die Migration ändert bestehende Zeilen nicht. Die Notiz sagt trotzdem: Ergebnis an den Coder.

### Teil 4b, Datei 00900

1. SQL-Editor. Datei supabase/migrations/20261217000900_private_profile_nur_eigene.sql komplett kopieren, Run.
2. Kontrolle:

```sql
SELECT polname, pg_get_expr(polwithcheck, polrelid) AS check_ausdruck
FROM pg_policy
WHERE polrelid IN ('public.profiles_private'::regclass, 'public.sitter_profiles_private'::regclass)
  AND polname LIKE 'Owner can%'
ORDER BY 1;
```

3. Erwartet: die vier Owner-Policies für Insert und Update enthalten EXISTS.
4. Anderer Wert: STOPP.
5. Rückweg: supabase/rollbacks/20261217000900_rollback.sql, danach die Versionszeile 20261217000900 löschen.

### Teil 4b, Datei 01000

1. SQL-Editor. Datei supabase/migrations/20261217001000_notifications_feste_texte.sql komplett kopieren, Run.
2. Kontrolle:

```sql
SELECT polname FROM pg_policy WHERE polrelid = 'public.notifications'::regclass ORDER BY 1;
SELECT has_function_privilege('anon', 'public.notify_booking_response(uuid)', 'EXECUTE') AS anon_ok,
       has_function_privilege('authenticated', 'public.notify_booking_response(uuid)', 'EXECUTE') AS auth_ok;
```

3. Erwartet: Insert-Policy "Users can insert own notifications with internal link". Keine Partner-Policy mehr. anon_ok = false, auth_ok = true.
4. Anderer Wert: STOPP.
5. Danach in der Vorschau testen, wie #182 sagt.
6. Rückweg: supabase/rollbacks/20261217001000_rollback.sql, danach die Versionszeile 20261217001000 löschen. Für den vollen Rückweg auch den App-Stand zurück.

### Teil 4b, Datei 01100

Braucht Teil 3, weil die Tabelle sitter_nachweis_sightings erst mit Datei 08 da ist.

1. SQL-Editor. Datei supabase/migrations/20261217001100_sightings_kein_truncate.sql komplett kopieren, Run.
2. Kontrolle:

```sql
SELECT has_table_privilege('service_role', 'public.fuehrungszeugnis_sightings', 'TRUNCATE') AS fz,
       has_table_privilege('service_role', 'public.sitter_nachweis_sightings', 'TRUNCATE') AS nw;
```

3. Erwartet: fz = false, nw = false.
4. Anderer Wert: STOPP.
5. Rückweg: supabase/rollbacks/20261217001100_rollback.sql, danach die Versionszeile 20261217001100 löschen.

### Teil 4b, Datei 01200

Braucht Teil 3.

1. SQL-Editor. Datei supabase/migrations/20261217001200_ranking_praxis.sql komplett kopieren, Run.
2. Kontrolle:

```sql
SELECT has_function_privilege('authenticated', 'public.sitter_ranking_points(uuid, text[])', 'EXECUTE') AS eltern_direkt,
       has_function_privilege('authenticated', 'public.get_matching_sitters(text, text[], text, text[], boolean, boolean, text[])', 'EXECUTE') AS suche;
```

3. Erwartet: eltern_direkt = false, suche = true.
4. Anderer Wert: STOPP.
5. Rückweg: supabase/rollbacks/20261217001200_rollback.sql, danach die Versionszeile 20261217001200 löschen.

### Teil 4b, Datei 01300

1. SQL-Editor. Datei supabase/migrations/20261217001300_kennenlernen_pflicht.sql komplett kopieren, Run.
2. Kontrolle:

```sql
SELECT polname, pg_get_expr(polwithcheck, polrelid) FROM pg_policy
WHERE polrelid = 'public.bookings'::regclass AND polname = 'Parents can create bookings';
SELECT has_table_privilege('authenticated', 'public.kennenlernen', 'SELECT') AS direkt_lesen,
       has_function_privilege('authenticated', 'public.meine_kennenlernen()', 'EXECUTE') AS funktion;
```

3. Erwartet: die Policy enthält kennenlernen_frei. direkt_lesen = false, funktion = true.
4. Anderer Wert: STOPP.
5. Danach in der Vorschau testen. Ohne diese Datei kann dort niemand buchen.
6. Rückweg: supabase/rollbacks/20261217001300_rollback.sql, danach die Versionszeile 20261217001300 löschen. Die Rollback-Datei löscht die Tabelle kennenlernen. Gibt es echte Einträge, vorher sichern. Der Befehl steht in der Rollback-Datei. App-Stand dazu zurück.

### Teil 4b, Datei 18000100

1. SQL-Editor. Datei supabase/migrations/20261218000100_referenzen_fuer_eltern.sql komplett kopieren, Run.
2. Kontrolle:

```sql
SELECT has_function_privilege('anon', 'public.get_sitter_referenzen(uuid)', 'EXECUTE') AS anon_ok,
       has_function_privilege('authenticated', 'public.get_sitter_referenzen(uuid)', 'EXECUTE') AS auth_ok;
```

3. Erwartet: anon_ok = false, auth_ok = true.
4. Anderer Wert: STOPP.
5. Danach in der Vorschau testen.
6. Rückweg: zuerst Frontend zurück. Dann supabase/rollbacks/20261218000100_rollback.sql, danach die Versionszeile 20261218000100 löschen.

### Teil 4b, Datei 18000200

Issue #182 sagt: vorher die Zählabfrage. Die Notiz docs/deploy/20261218000200.md sagt: die Abfrage geht erst nach der Migration, weil sie sitter_letzte_taetigkeit braucht. Deshalb: Datei einspielen, dann zählen, Zahl an die Qualitätskontrolle, erst danach die nächste Datei.

1. SQL-Editor. Datei supabase/migrations/20261218000200_fuehrungszeugnis_loeschfrist.sql komplett kopieren, Run.
2. Steht in den Meldungen "pg_cron nicht verfügbar": kein Abbruch. Dann Qualitätskontrolle fragen. Job nicht von Hand anlegen.
3. Kontrolle:

```sql
SELECT jobname, schedule, active FROM cron.job WHERE jobname = 'fuehrungszeugnis-vermerke-loeschfrist-daily';
SELECT has_function_privilege('service_role', 'public.fuehrungszeugnis_vermerke_loeschen()', 'EXECUTE') AS service_ok;
```

4. Erwartet: ein Job, schedule = 45 3 * * *, active = true. service_ok = false. Fehlt der Job und kam der NOTICE zu pg_cron: Qualitätskontrolle fragen.
5. Zählung, nur lesen. Beim Einspielen selbst wird nichts gelöscht. Die erste Löschung kommt mit dem ersten Lauf um 03:45 UTC.

```sql
SELECT count(*) FROM public.fuehrungszeugnis_sightings s
WHERE greatest(s.viewed_at::timestamptz,
               coalesce(public.sitter_letzte_taetigkeit(s.sitter_profile_id), '-infinity'::timestamptz))
      < now() - interval '6 months';
```

6. Die Zahl sofort an die Qualitätskontrolle schicken. Kein Sollwert in der Notiz. Fehler bei der Abfrage: STOPP.
7. Auf die Freigabe warten. Die erste Löschung kommt mit dem ersten Lauf um 04:45 MEZ. Vor diesem Lauf muss die Freigabe da sein. Ohne Freigabe nicht mit 18000300 anfangen.
8. Anderer Kontrollwert: STOPP.
9. Rückweg: zuerst 18000300 zurück, falls 18000300 schon lief. Dann supabase/rollbacks/20261218000200_rollback.sql. Die Versionszeile nur löschen, wenn Lovable die Datei als Migration geführt hat. Schon gelöschte Vermerke kommen nicht zurück. Der Rollback von 18000200 löscht sitter_letzte_taetigkeit. Deshalb ist 18000300 zuerst Pflicht.

### Teil 4b, vor Datei 18000300: inaktive Sitter zählen (nur lesen)

Quelle: docs/deploy/20261218000300.md. Nach 01200. Die Notiz nennt keinen Sollwert.

```sql
SELECT count(*) FROM public.sitter_profiles sp
JOIN public.profiles p ON p.id = sp.profile_id
JOIN auth.users u ON u.id = p.user_id
WHERE greatest(coalesce(u.last_sign_in_at, '-infinity'),
               coalesce((SELECT max(b.updated_at) FROM public.bookings b
                         WHERE b.sitter_profile_id = sp.id AND b.status = 'completed'), '-infinity'))
      < now() - interval '60 days';
```

Die Zahl noch einmal an die Qualitätskontrolle schicken. Das ist die zweite Meldung, nach der Zahl aus 18000200. Fehler: STOPP. Datei 18000300 erst nach Freigabe.

### Teil 4b, Datei 18000300

1. SQL-Editor. Datei supabase/migrations/20261218000300_inaktive_sitter_ausblenden.sql komplett kopieren, Run.
2. Kein Fehler: weiter zur Kontrolle. Fehler: STOPP.
3. Kontrolle, nur lesen:

```sql
SELECT public.sitter_inaktiv_nach_tagen() AS tage,
       has_function_privilege('anon', 'public.sitter_letzte_taetigkeit(uuid)', 'EXECUTE') AS anon_ok,
       has_function_privilege('authenticated', 'public.sitter_letzte_taetigkeit(uuid)', 'EXECUTE') AS auth_ok;
```

4. Erwartet: tage = 60, anon_ok = false, auth_ok = false.
5. Anderer Wert: STOPP.
6. Rückweg: supabase/rollbacks/20261218000300_rollback.sql. Die Versionszeile nur löschen, wenn Lovable die Datei als Migration geführt hat. Die Suche ist danach wieder wie nach 01200. Nichts wurde gelöscht. Wenn auch 18000200 zurück soll: zuerst dieser Rückweg, dann 18000200.

Teil 5 erst nach Freigabe.

## Teil 5: Migrationen und die Function delete-own-account (#183)

Warnung: 18000500, die Nachzug-Datei supabase/migrations/20261219000100_konto_loeschen_private_sitter.sql und delete-own-account nur, wenn die Qualitätskontrolle den Nachzug freigegeben hat. Sonst Teil 5 am Montag überspringen.

Die Nachzug-Datei kommt nicht aus diesem PR. Sie kommt aus dem eigenen Fix-PR. Erst einspielen, wenn diese Datei auf main liegt.

Functions: neu delete-own-account. verify_jwt bleibt an.
DB-Änderung: ja. Dazu die Datei supabase/migrations/20261219000100_konto_loeschen_private_sitter.sql aus dem eigenen Fix-PR.
Commit: die vier Dateien aus #183 liegen auf main. Die Nachzug-Datei liegt erst auf main, wenn der Fix-PR gemergt ist.
Risiko: Nach 00600 können Familien nur Sitter mit eingesehenem Führungszeugnis anfragen. Testsitter ohne Vermerk sind dann in der Vorschau nicht anfragbar. Konto löschen ist für echte Konten endgültig. In der Vorschau nur mit Testkonto. Ohne 20261219000100 bleiben private Sitter-Daten nach dem Löschen liegen.
Rückweg: Function delete-own-account im Lovable-Chat entfernen lassen. Dann je Datei die Rollback-Datei. Zuerst 20261219000100, dann 18000500. Die Versionszeile nur löschen, wenn Lovable die Datei als Migration geführt hat. Gelöschte Konten kommen nicht zurück.

Reihenfolge:
1. supabase/migrations/20261218000400_meldungen.sql
2. supabase/migrations/20261218000500_konto_selbst_loeschen.sql
3. supabase/migrations/20261219000100_konto_loeschen_private_sitter.sql
4. Edge Function delete-own-account
5. supabase/migrations/20261218000600_anfrage_nur_mit_fuehrungszeugnis.sql
6. supabase/migrations/20261218000700_antwortzeit.sql

Zuerst 00500, dann der Nachzug, dann die Function. Ohne 00500 antwortet die Function mit Fehler und löscht nichts. Ohne den Nachzug bleiben private Sitter-Daten liegen.

Chat-Text aus #183, ohne Website-Schritt. Der Issue-Text kennt den Nachzug noch nicht. Deshalb Hauptweg: SQL-Editor, Datei für Datei. Den Chat-Text nur nutzen, wenn die Qualitätskontrolle den Chat-Weg sagt, und danach den Nachzug extra einspielen.

```text
Bitte wende diese vier Migrationsdateien aus dem Repository unverändert und in dieser Reihenfolge auf die Datenbank an:
supabase/migrations/20261218000400_meldungen.sql
supabase/migrations/20261218000500_konto_selbst_loeschen.sql
supabase/migrations/20261218000600_anfrage_nur_mit_fuehrungszeugnis.sql
supabase/migrations/20261218000700_antwortzeit.sql
Danach deploye die Edge Function supabase/functions/delete-own-account unverändert, mit verify_jwt an.
Ändere nichts an den Dateien, an anderem Code oder an Daten. Die Website bleibt offline. Schalte die Website nicht frei. Sag mir, ob jeder Schritt ohne Fehler durchlief.
```

Wenn der Chat-Weg genutzt wird: nach 00500 zuerst supabase/migrations/20261219000100_konto_loeschen_private_sitter.sql, dann die Function. Die Kontrollen danach trotzdem laufen lassen. Ohne Freigabe des Nachzugs den Chat-Text nicht senden.

### Teil 5, Datei 18000400

1. SQL-Editor. Datei supabase/migrations/20261218000400_meldungen.sql komplett kopieren, Run.
2. Kontrolle:

```sql
SELECT polname FROM pg_policy WHERE polrelid = 'public.reports'::regclass;
SELECT has_table_privilege('authenticated', 'public.reports', 'INSERT') AS insert_ok;
```

3. Erwartet: eine Policy "Melder und Admin lesen Meldungen", insert_ok = false.
4. Anderer Wert: STOPP.
5. Rückweg: zuerst Frontend zurück. Dann supabase/rollbacks/20261218000400_rollback.sql, danach die Versionszeile 20261218000400 löschen. Die Rollback-Datei löscht alle Meldungen. Vorher sichern, falls welche da sind.

### Teil 5, Datei 18000500

1. SQL-Editor. Datei supabase/migrations/20261218000500_konto_selbst_loeschen.sql komplett kopieren, Run.
2. Kontrolle:

```sql
SELECT has_function_privilege('authenticated', 'public.konto_daten_loeschen(uuid)', 'EXECUTE') AS auth_ok,
       has_function_privilege('service_role', 'public.konto_daten_loeschen(uuid)', 'EXECUTE') AS service_ok;
```

3. Erwartet: auth_ok = false, service_ok = true.
4. Anderer Wert: STOPP. Function noch nicht deployen.
5. Rückweg: zuerst Function entfernen, falls sie schon da ist. Dann den Nachzug 20261219000100 zurück, falls er schon lief. Dann Frontend zurück. Dann supabase/rollbacks/20261218000500_rollback.sql. Die Versionszeile nur löschen, wenn Lovable die Datei als Migration geführt hat.

### Teil 5, Datei 20261219000100

Die Datei supabase/migrations/20261219000100_konto_loeschen_private_sitter.sql kommt aus dem eigenen Fix-PR, nicht aus diesem PR. Nur nach Freigabe der Qualitätskontrolle. Nach 00500, vor der Function. Fehlt die Datei auf main: STOPP. Teil 5 nicht weiter.

1. SQL-Editor. Datei supabase/migrations/20261219000100_konto_loeschen_private_sitter.sql komplett kopieren, Run.
2. Kein Fehler: weiter zur Kontrolle. Fehler: STOPP. Function noch nicht deployen.
3. Kontrolle, nur lesen:

```sql
SELECT pg_get_functiondef('public.konto_daten_loeschen(uuid)'::regprocedure) LIKE '%sitter_profiles_private%' AS private_dabei,
       has_function_privilege('authenticated', 'public.konto_daten_loeschen(uuid)', 'EXECUTE') AS auth_ok,
       has_function_privilege('service_role', 'public.konto_daten_loeschen(uuid)', 'EXECUTE') AS service_ok;
```

4. Erwartet: private_dabei = true, auth_ok = false, service_ok = true.
5. Anderer Wert: STOPP. Function noch nicht deployen.
6. Rückweg: zuerst Function entfernen, falls sie schon da ist. Dann supabase/rollbacks/20261219000100_rollback.sql. Das stellt die Funktion auf den Stand von 0500 zurück. Die Versionszeile nur löschen, wenn Lovable die Datei als Migration geführt hat.

### Teil 5, Function delete-own-account

In den Lovable-Chat:

```text
Bitte deploye die Edge Function supabase/functions/delete-own-account unverändert, mit verify_jwt an. Erzeuge keine andere Function und ändere keinen Code. Die Website bleibt offline. Schalte die Website nicht frei.
```

Kontrolle: More, dann Database, dann Manage, dann Edge functions. Der Name delete-own-account steht dort. Die Zeit liegt nach diesem Chat.

Klick-Test nur mit einem Testkonto, nie mit einem echten Konto. Ablauf steht in docs/deploy/20261218000500.md. Scheitert der Test: STOPP. Nichts weiter löschen.

Rückweg Function: im Lovable-Chat delete-own-account entfernen lassen. Nur auf Ansage.

### Teil 5, vor Datei 18000600: Sitter ohne gültiges Führungszeugnis zählen (nur lesen)

Quelle: docs/deploy/20261218000600.md. Die Notiz nennt keinen Sollwert. Die Funktion sitter_fuehrungszeugnis_current kommt aus Teil 2, Datei 0600.

```sql
SELECT count(*) FROM public.sitter_profiles sp
WHERE NOT public.sitter_fuehrungszeugnis_current(sp.id);
```

Die Zahl an die Qualitätskontrolle. Fehler: STOPP. Datei 18000600 erst nach Freigabe.

### Teil 5, Datei 18000600

1. SQL-Editor. Datei supabase/migrations/20261218000600_anfrage_nur_mit_fuehrungszeugnis.sql komplett kopieren, Run.
2. Kein Fehler: weiter zur Kontrolle. Fehler: STOPP.
3. Kontrolle, nur lesen:

```sql
SELECT tgname, tgenabled FROM pg_trigger WHERE tgrelid = 'public.bookings'::regclass AND tgname = 'trg_booking_nur_mit_fuehrungszeugnis';
```

4. Erwartet: eine Zeile, tgenabled = O.
5. Anderer Wert oder keine Zeile: STOPP.
6. Rückweg: supabase/rollbacks/20261218000600_rollback.sql. Die Versionszeile nur löschen, wenn Lovable die Datei als Migration geführt hat. Keine Daten betroffen.

### Teil 5, Datei 18000700

1. SQL-Editor. Datei supabase/migrations/20261218000700_antwortzeit.sql komplett kopieren, Run.
2. Kein Fehler: weiter zur Kontrolle. Fehler: STOPP.
3. Kontrolle, nur lesen:

```sql
SELECT has_function_privilege('anon', 'public.sitter_antwortzeit(uuid)', 'EXECUTE') AS anon_ok,
       has_function_privilege('authenticated', 'public.sitter_antwortzeit(uuid)', 'EXECUTE') AS auth_ok;
```

4. Erwartet: anon_ok = false, auth_ok = true.
5. Anderer Wert: STOPP.
6. Rückweg: supabase/rollbacks/20261218000700_rollback.sql. Die Versionszeile nur löschen, wenn Lovable die Datei als Migration geführt hat. Keine Daten betroffen.

Danach ist der Abend zu Ende. Die Website bleibt offline. Klick-Test nur in der Lovable-Vorschau, und nur wenn die Qualitätskontrolle ihn freigibt.

## Ältere Teile, schon erledigt

Teil 1 und Teil 2 sind am 16.12. gelaufen. Die Abschnitte darunter bleiben als Verlauf. Am Abend 21.12. gelten nur die Abschnitte Teil 3, Teil 4a, Teil 4b und Teil 5 oben.


## Wer macht was

Vorschlag. Alex entscheidet das am Ende selbst.

| Was | Vorschlag |
| --- | --- |
| SQL-Blöcke kopieren und ausführen | Alex |
| Server-Funktion im Lovable-Chat deployen lassen | Alex |
| Website einschalten, erst zum Launch | Alex |
| Klick-Test mit einem Sitter-Testkonto | Alex |
| Freigabe jedes nächsten Schritts, auch nach dem Klick-Test | Qualitätskontrolle |

Alle Ergebnisse gehen an die Qualitätskontrolle. Sie gibt den nächsten Schritt frei. Auch nach dem Klick-Test wartest du auf diese Freigabe.

`CERTIFICATE_AI_REVIEW_ENABLED` nicht setzen. Supabase-Deploy-Secrets nicht eintragen, bis die Qualitätskontrolle es sagt. Solange die alte Website noch die alte Fassung zeigt, im alten Sitter-Profil nichts speichern. Sonst geht die KI-Markierung verloren.

## Bevor du etwas änderst

Warte auf eine ruhige Stunde für die Änderungsdateien, die Funktion und das Einschalten der Website. Die beiden Vorab-Dateien darfst du vorher ausführen. Sie ändern nichts. Danach wartest du. Nicht weiterklicken, bis die Qualitätskontrolle den nächsten Schritt freigibt.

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

Scheitert genau dieser Schritt, ist von diesem Go-live noch nichts live. Datei 01 nicht noch einmal ausführen, Datei 02 nicht starten, die Funktion nicht deployen, die Website nicht einschalten. Den Fehler an die Qualitätskontrolle schicken.

## 4. Datei 02

Datei: [go-live/02-ki-zuruecksetzen.sql](go-live/02-ki-zuruecksetzen.sql)

Wahrscheinlich kommen mehrere Rückfragen. Jede Rückfrage nur bestätigen, wenn sie diese Datei zeigt, sonst STOPP. Kein roter Fehler. Diese Datei setzt die KI-Vorprüfung zurück. `manual_approved` und bereits abgelehnte Nachweise bleiben.

Scheitert genau dieser Schritt, ist Datei 01 schon live. Datei 02 nicht noch einmal ausführen, Datei 01 nicht wiederholen, die Website nicht einschalten und die Funktion nicht deployen, bis die Qualitätskontrolle es sagt. Den Fehler an die Qualitätskontrolle schicken.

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

Wahrscheinlich kommen mehrere Rückfragen. Jede nur bestätigen, wenn sie diese Datei zeigt, sonst STOPP. Scheitert der Schritt, sind Datei 01 und Datei 02 live, Datei 0300 nicht. Nicht noch einmal ausführen, die Website nicht einschalten. Den Fehler an die Qualitätskontrolle schicken.

Danach kann sich niemand selbst zum Admin machen. Die Anmeldung vergibt nur „eltern“ oder „fachkraft“. Eine Admin-Rolle lässt die Funktion `user_role_write_is_authorized` nur durch, wenn der Aufruf die Rolle `service_role` trägt oder ein schon eingeloggter Admin sie setzt. Der SQL-Editor hat meist kein solches Zeichen und legt darüber keinen Admin an. Bestehende Admins bleiben. Einen neuen Admin setzt die Qualitätskontrolle über einen Aufruf mit `service_role`. Den Schlüssel nicht in den Chat, nicht ins Repo und nicht in diese Anleitung schreiben.

0400 ([#25](https://github.com/TechRado/inkludly/pull/25)) nur, wenn sie auf `main` ist und die Qualitätskontrolle sie freigibt. Sonst überspringen. Scheitert sie, ist 0300 schon live. Nicht wiederholen, die Website nicht einschalten. Den Fehler an die Qualitätskontrolle schicken.

## 6. Datei 0600, Teil dieses Go-live

[#31](https://github.com/TechRado/inkludly/pull/31) ist gemergt (`3d332c3`, Code gleich mit dem geprüften Stand `e70f7ca`). Datei: [go-live/06-fuehrungszeugnis-sichtvermerk.sql](go-live/06-fuehrungszeugnis-sichtvermerk.sql)

Die Versionszeile steckt in der Datei:

```sql
INSERT INTO supabase_migrations.schema_migrations (version, name)
VALUES ('20261216000600', 'fuehrungszeugnis_sighting');
```

Wahrscheinlich kommen mehrere Rückfragen. Jede nur bestätigen, wenn sie diese Datei zeigt, sonst STOPP.

Scheitert genau dieser Schritt, ist alles live, was davor ohne Fehler durch ist: Datei 01, Datei 02 und Datei 0300, und Datei 0400 nur, wenn sie gelaufen ist. Datei 0600 ist nicht live. Nicht noch einmal ausführen, die Funktion nicht deployen, die Website nicht einschalten. Den Fehler an die Qualitätskontrolle schicken.

Direkt danach die Kontrolle, nur wenn Datei 0600 ohne Fehler durch ist: [go-live/06b-kontrolle-0300-0600-nur-lesen.sql](go-live/06b-kontrolle-0300-0600-nur-lesen.sql). Sie ändert nichts.

Du solltest sehen:

- `versionszeile_0300` = `signup_role_whitelist`
- `versionszeile_0600` = `fuehrungszeugnis_sighting`
- `trigger_0300_anzahl` = `3`
- `alte_rollen_policies_anzahl` = `0`
- `tabelle_sichtvermerk` = `ja`, `tabelle_pruefversuche` = `ja`
- `trigger_0600_anzahl` = `3`

Steht irgendwo `FEHLT` oder eine andere Zahl: STOPP. Nichts wiederholen, die Funktion nicht deployen, die Website nicht einschalten. Das Ergebnis an die Qualitätskontrolle schicken.

## 7. Server-Funktion, Stand von #31, direkt danach

In den Projektchat:

```text
Bitte deploye die bestehenden Edge Functions verify-certificate und purge-fuehrungszeugnis-copies unverändert. Erzeuge keine neue Function und ändere den Code nicht. Setze CERTIFICATE_AI_REVIEW_ENABLED nicht.
```

`CERTIFICATE_AI_REVIEW_ENABLED` bleibt ungesetzt. Die KI ist aus.

Kontrolle: **More → Database → Manage → Edge functions**. Beide Namen stehen dort, die Zeit liegt nach diesem Chat.

Die Funktion zu deployen, solange die alte Website noch live ist, ist in Ordnung. Gefährlich ist nur, die Website einzuschalten, bevor diese Funktion deployt ist.

Scheitert genau dieser Schritt, ist Datei 0600 schon live, die alte Funktion bedient die Website noch. Die Website nicht einschalten. Den Chat nicht bitten, den Code zu ändern. Das Flag nicht setzen. Die Antwort an die Qualitätskontrolle schicken.

## 8. Website einschalten, direkt nach der Funktion

Oben rechts den Knopf zum Einschalten der Website, dann den zweiten Knopf.

Das Einschalten nimmt alles mit, was in diesem Moment auf `main` ist. Eine einzelne Änderung kannst du dort nicht auswählen.

Auf `main` liegen [#42](https://github.com/TechRado/inkludly/pull/42) (Impressum Hilden), [#29](https://github.com/TechRado/inkludly/pull/29), [#8](https://github.com/TechRado/inkludly/pull/8), [#31](https://github.com/TechRado/inkludly/pull/31) und auch [#32](https://github.com/TechRado/inkludly/pull/32), [#24](https://github.com/TechRado/inkludly/pull/24) und [#27](https://github.com/TechRado/inkludly/pull/27). Die gehen mit. [#24](https://github.com/TechRado/inkludly/pull/24) hat keine Migration und keine Server-Funktion. Der Rechner zeigt „Der Rechner für 2027 wird gerade aktualisiert.“ statt neuer Euro-Beträge. Das ist so gewollt, kein Fehler des Go-live.

Wird vorher noch etwas gemergt, geht es auch mit. Kurz vorher fragt die Qualitätskontrolle deshalb, welcher Stand auf `main` liegt. [#26](https://github.com/TechRado/inkludly/pull/26) und [#28](https://github.com/TechRado/inkludly/pull/28) sind nicht Teil dieses Go-live.

Scheitert genau dieser Schritt, sind die SQL-Dateien und die neue Funktion schon live, die Website zeigt noch die alte Fassung. Das ist unkritisch. Die Website nicht noch einmal einschalten und nichts selbst zurücksetzen. Die Meldung an die Qualitätskontrolle schicken.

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

Scheitert der Klick-Test: anhalten. Nichts weiter löschen, die Website nicht noch einmal einschalten, nichts selbst zurücksetzen. Screenshot an die Qualitätskontrolle. Den Rückweg nur, wenn sie es sagt.

Screenshot machen, bevor du aufräumst. Das Löschen des Kontos löscht die Dateien im Speicher nicht. Deshalb in dieser Reihenfolge, nur das Testkonto, nie ein echtes Dokument:

1. **More → Storage**, Bucket `sitter-documents`, den Ordner des Testkontos öffnen. Alle Dummy-Dateien dieses Testkontos löschen, also auch „Erste Hilfe am Kind“. Den Ordner neu öffnen: keine Datei mehr da. Ist der Ordner schon leer, ist das in Ordnung.
2. **More → Database**, Tabelle `fuehrungszeugnis_sightings`. Die Zeile des Testkontos löschen. Die Tabelle neu laden: keine Zeile zu diesem Konto. Steht sie noch, STOPP. Das Konto nicht löschen. Die Qualitätskontrolle fragen.
3. Erst dann https://inkludly.de/admin, Reiter **Nutzer**, nur dieses Testkonto, Dialog „Nutzer wirklich löschen?“. Den Reiter neu öffnen: der Name ist weg. Den Bucket noch einmal öffnen: die Dummy-Dateien sind weiter weg.

Sieht ein Menü anders aus, nur den Klickpfad erfragen und nichts löschen:

```text
Wo lösche ich eine Datei im Bucket sitter-documents und eine Zeile in fuehrungszeugnis_sightings? Bitte nur den Klickpfad nennen. Nichts löschen.
```

## Teil 2 (16.12. nachmittags): Dateien 04 und 07, dann die Website einschalten

Teil 1 (Dateien 01, 02, 0300, 0600 und die Server-Funktionen) ist am 16.12. live gegangen. Teil 2 spielt zwei weitere Dateien ein und schaltet dann die Website ein, mit allem, was auf `main` liegt. Es gibt keine neue Server-Funktion.

Weg zum Editor: **Mehr → Database → Manage → SQL editor**. Inhalt jeweils komplett einfügen, **Run**.

### Datei 04: Buchungsregeln

Datei: [go-live/04-buchungsregeln.sql](go-live/04-buchungsregeln.sql). Ändert keine Zeilen. Ersetzt zwei Prüfregeln für Buchungen und Profile: „Nicht erschienen“ geht erst nach Terminbeginn, „Abschließen“ erst nach Terminende.

Danach [go-live/04b-kontrolle-0400-nur-lesen.sql](go-live/04b-kontrolle-0400-nur-lesen.sql). Du solltest sehen: `versionszeile_0400` = `onboarding_booking_rules`, `hilfsfunktionen_0400` = `4`, `booking_trigger_neu` = `ja`, `profil_trigger_neu` = `ja`, `trigger_anzahl` = `2`. Sonst STOPP.

### Datei 07: Abrechnungs-Funktionen entfernen

Datei: [go-live/07-abrechnung-entfernen.sql](go-live/07-abrechnung-entfernen.sql). Löscht zwei Datenbankfunktionen, darunter die, die Steuer-ID und Anschrift von Sittern herausgab. Leert die IP-Adressen in `confirmation_logs`. **Das Leeren lässt sich nicht rückgängig machen.** Die Rückfrage „Run anyway“ nur bestätigen, wenn diese Datei im Editor steht.

Danach [go-live/07b-kontrolle-0700-nur-lesen.sql](go-live/07b-kontrolle-0700-nur-lesen.sql). Du solltest sehen: `versionszeile_0700` = `drop_billing_rpcs`, `abrechnungs_funktionen` = `0`, `policy_abrechnung` = `0`, `ip_adressen_gefuellt` = `0`. Sonst STOPP.

### Website einschalten

Oben rechts den Knopf zum Einschalten der Website, dann den zweiten Knopf. Mit geht alles auf `main`, unter anderem #11 (Abrechnung entfernt), #25, #36 (Datenschutz), #53, #55, #56 und #42 bis #49. Den genauen Commit nennt die Qualitätskontrolle direkt vorher.

Scheitert Datei 04 oder 07: STOPP, die Website nicht einschalten, Fehler an die Qualitätskontrolle. Ist 04 gelaufen und 07 nicht, ist das unkritisch: 04 hängt nicht von 07 ab.

### Rückweg Teil 2

Website: wie unten unter „Rückweg“ (History → Revert). Datenbank, nur wenn die Qualitätskontrolle es sagt: zuerst `supabase/rollbacks/20261216000700_rollback.sql`, danach die Versionszeile 0700 löschen. Dann `supabase/rollbacks/20261216000400_rollback.sql`, danach die Versionszeile 0400 löschen. Die geleerten IP-Adressen kommen nicht zurück.

## Teil 3, Teil 4 und Teil 5

Am Abend 21.12. gelten die Abschnitte oben: Teil 3, Teil 4a, Teil 4b, Teil 5. Die alten Abschnitte zu Teil 3 vom 17.12. sind darin aufgegangen.

## Betroffene Sitter

Die Zahl `profile_werden_pending` aus Datei 00 ist die Warteschlange. Diese Sitter-Profile stehen nach Datei 02 auf „in Prüfung“. Ein Mensch sieht sie an. Nicht automatisch wieder freigeben.

Textentwurf, **nicht versenden**:

```text
Hallo, wir haben die automatische Prüfung von Nachweisen abgeschaltet. Dein Profil steht deshalb wieder auf „in Prüfung“. Eine KI-Markierung ist kein Nachweis. Das inkludly-Team schaut die Unterlagen an. Du musst nichts erneut hochladen, solange dein Dokument noch in deinem Profil liegt. Dein Konto bleibt nutzbar.
```

## Rückweg

Nur wenn die Qualitätskontrolle es sagt.

Umgekehrte Reihenfolge. Zuerst 0600, wenn sie gelaufen ist: `supabase/rollbacks/20261216000600_rollback.sql`. Dann 0400, nur wenn sie gelaufen ist. Dann 0300 mit [go-live/rollback-0300-ohne-truncate.sql](go-live/rollback-0300-ohne-truncate.sql). Diese Kopie gibt `TRUNCATE` nicht an `anon` oder `authenticated` zurück. Die Datei unter `supabase/rollbacks` dafür nicht nehmen. Dann `supabase/rollbacks/20261216000200_rollback.sql`, danach `supabase/rollbacks/20261216000100_rollback.sql`. Der letzte Rückweg macht die alten, zu offenen Regeln wieder an.

Website und Server-Funktion nur gemeinsam zurück. Ziel ist die Fassung, die vorher eingeschaltet war. Oben **History**, oder Menü neben dem Chat, **Project → History**. Diese ältere Zeile öffnen, **Revert**, bestätigen. Danach wahrscheinlich noch einmal die Website einschalten, sonst bleibt die alte Live-Seite stehen. Revert setzt den Code zurück und spielt die Server-Funktionen dieser Fassung wieder ein. Die Datenbank macht das nicht rückgängig. Nicht die Website zurücksetzen und die neue Funktion liegen lassen, und nicht umgekehrt.

Sieht das Menü anders aus:

```text
Wie stelle ich eine frühere Projektversion wieder her? Bitte nur den Klickpfad nennen. Nichts zurücksetzen.
```

## Sicherungstabelle, erst in 30 Tagen

Datei 02 legt `verification_reset_backup_20261216` an. Die alten Stände liegen dort, damit man sie zurückholen kann. Die Führungszeugnis-Datei löscht der Sichtvermerk aus [#31](https://github.com/TechRado/inkludly/pull/31), nicht diese Tabelle. Alex löscht die Tabelle im SQL-Editor, frühestens 30 Tage nach dem erfolgreichen Klick-Test, und nur nach Freigabe der Qualitätskontrolle. Datum und Auftrag: [loeschfrist-backup-20261216.md](loeschfrist-backup-20261216.md). Die Datei [go-live/99-backup-loeschen-nach-30-tagen.sql](go-live/99-backup-loeschen-nach-30-tagen.sql) heute nicht ausführen.

## Beim Launch: Live-Prüfung wieder einschalten (#105)

Solange die Website offline ist, läuft die automatische Live-Prüfung nicht. Sie meldet "skipped". Direkt nachdem die Website zum Launch eingeschaltet ist:

1. Auf GitHub im Repository: Settings, dann Secrets and variables, dann Actions, Reiter Variables.
2. New repository variable. Name `LIVE_SMOKE_ENABLED`, Wert `true`.
3. Fertig. Ab dem nächsten Merge auf `main` prüft der Test wieder Startseite, Login und Rechner.
