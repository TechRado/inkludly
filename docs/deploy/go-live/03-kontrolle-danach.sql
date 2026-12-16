-- Kontrolldatei. Nur lesen. Nach Datei 01 und Datei 02.
-- Nicht verwechseln mit 03-rollen-whitelist.sql: die ändert die Datenbank (Schritt 0300).
-- Eine Tabelle. Bei einer Fehlermeldung: STOPP. Nicht die Änderungsdateien noch einmal ausführen.

SELECT 'versionszeile_0100' AS pruefung,
       coalesce((
         SELECT name
         FROM supabase_migrations.schema_migrations
         WHERE version = '20261216000100'
       ), 'FEHLT') AS ergebnis
UNION ALL
SELECT 'versionszeile_0200',
       coalesce((
         SELECT name
         FROM supabase_migrations.schema_migrations
         WHERE version = '20261216000200'
       ), 'FEHLT')
UNION ALL
SELECT 'trigger_0100_anzahl', count(*)::text
FROM pg_trigger
WHERE NOT tgisinternal
  AND tgname IN (
    'trg_protect_sitter_profile_columns',
    'trg_protect_sitter_competency_ai_flag',
    'trg_protect_sitter_verification_write',
    'trg_protect_profile_admin_columns',
    'trg_enforce_booking_write',
    'trg_enforce_review_integrity',
    'trg_protect_sitter_document_status',
    'trg_reject_message_when_blocked',
    'trg_reject_conversation_when_blocked'
  )
UNION ALL
SELECT 'trigger_0200_anzahl', count(*)::text
FROM pg_trigger
WHERE NOT tgisinternal
  AND tgname IN (
    'trg_block_function_profile_verification',
    'trg_block_function_competency_verification',
    'trg_block_function_document_validation'
  )
ORDER BY 1;
