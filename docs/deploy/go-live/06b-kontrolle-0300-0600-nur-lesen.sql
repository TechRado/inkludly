-- Kontrolldatei nach 0300 und 0600. Nur lesen, ändert nichts.
-- Direkt nach Datei 06 (0600) ausführen, vor der Server-Funktion und vor Publish.
-- Eine Tabelle mit pruefung und ergebnis. Bei einer Fehlermeldung: STOPP. Nichts wiederholen.

SELECT 'versionszeile_0300' AS pruefung,
       coalesce((SELECT name FROM supabase_migrations.schema_migrations
                 WHERE version = '20261216000300'), 'FEHLT') AS ergebnis
UNION ALL
SELECT 'versionszeile_0600',
       coalesce((SELECT name FROM supabase_migrations.schema_migrations
                 WHERE version = '20261216000600'), 'FEHLT')
UNION ALL
SELECT 'trigger_0300_anzahl', count(*)::text
FROM pg_trigger
WHERE NOT tgisinternal
  AND tgname IN ('on_auth_user_created', 'trg_guard_user_role_assignment',
                 'trg_user_role_whitelist_constraint')
UNION ALL
SELECT 'alte_rollen_policies_anzahl', count(*)::text
FROM pg_policies
WHERE schemaname = 'public'
  AND tablename = 'user_roles'
  AND policyname IN ('Users can insert own role', 'Users can self-assign only non-admin roles')
UNION ALL
SELECT 'tabelle_sichtvermerk',
       CASE WHEN to_regclass('public.fuehrungszeugnis_sightings') IS NULL THEN 'FEHLT' ELSE 'ja' END
UNION ALL
SELECT 'tabelle_pruefversuche',
       CASE WHEN to_regclass('public.certificate_review_attempts') IS NULL THEN 'FEHLT' ELSE 'ja' END
UNION ALL
SELECT 'trigger_0600_anzahl', count(*)::text
FROM pg_trigger
WHERE NOT tgisinternal
  AND tgname IN ('trg_block_document_delete_after_sighting',
                 'trg_enforce_fuehrungszeugnis_sighting',
                 'trg_normalize_fuehrungszeugnis_document_type');
