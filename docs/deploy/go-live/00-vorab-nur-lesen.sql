-- Datei 00. Nur lesen. Nichts ändern.
-- Gesamten Inhalt kopieren, im SQL-Editor einfügen, einmal ausführen.
-- Eine Tabelle mit den Spalten pruefung und ergebnis.
-- Wenn supabase_migrations.schema_migrations oder eine gelesene Tabelle
-- (sitter_profiles, sitter_documents, sitter_care_competencies) fehlt,
-- bricht die Datei mit einem Fehler ab. Der Zweig tabelle_fehlt kommt dann
-- nicht als Zeile. STOPP. Den Fehler an die Qualitätskontrolle schicken.
-- Nicht noch einmal ausführen.

SELECT 'datenbank_nutzer' AS pruefung, current_user::text AS ergebnis
UNION ALL
SELECT 'versionszeile_0100',
       CASE
         WHEN to_regclass('supabase_migrations.schema_migrations') IS NULL THEN 'tabelle_fehlt'
         ELSE (
           SELECT count(*)::text
           FROM supabase_migrations.schema_migrations
           WHERE version = '20261216000100'
         )
       END
UNION ALL
SELECT 'versionszeile_0200',
       CASE
         WHEN to_regclass('supabase_migrations.schema_migrations') IS NULL THEN 'tabelle_fehlt'
         ELSE (
           SELECT count(*)::text
           FROM supabase_migrations.schema_migrations
           WHERE version = '20261216000200'
         )
       END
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
UNION ALL
SELECT 'spalte_' || cols.column_name,
       CASE WHEN EXISTS (
         SELECT 1
         FROM information_schema.columns c
         WHERE c.table_schema = 'public'
           AND c.table_name = cols.table_name
           AND c.column_name = cols.column_name
       ) THEN 'ja' ELSE 'nein' END
FROM (
  VALUES
    ('sitter_profiles', 'verification_status'),
    ('sitter_profiles', 'is_verified'),
    ('sitter_documents', 'validation_status'),
    ('sitter_documents', 'document_type'),
    ('sitter_documents', 'education_label'),
    ('sitter_care_competencies', 'is_ai_verified')
) AS cols(table_name, column_name)
UNION ALL
SELECT 'darf_versionsliste_schreiben',
       CASE
         WHEN to_regclass('supabase_migrations.schema_migrations') IS NULL THEN 'tabelle_fehlt'
         WHEN has_table_privilege(current_user, 'supabase_migrations.schema_migrations', 'INSERT') THEN 'ja'
         ELSE 'nein'
       END
UNION ALL
SELECT 'profile_werden_pending', count(*)::text
FROM public.sitter_profiles p
WHERE (to_jsonb(p)->>'verification_status') = 'ai_pre_verified'
UNION ALL
SELECT 'davon_gerade_als_geprueft_markiert', count(*)::text
FROM public.sitter_profiles p
WHERE (to_jsonb(p)->>'verification_status') = 'ai_pre_verified'
  AND (to_jsonb(p)->>'is_verified') = 'true'
UNION ALL
SELECT 'dokumente_fuehrungszeugnis_ki', count(*)::text
FROM public.sitter_documents d
WHERE (to_jsonb(d)->>'validation_status') = 'ai_checked'
  AND (
    coalesce(to_jsonb(d)->>'document_type', '') ILIKE '%fuehrungszeugnis%'
    OR coalesce(to_jsonb(d)->>'document_type', '') ILIKE '%führungszeugnis%'
    OR coalesce(to_jsonb(d)->>'education_label', '') ILIKE '%fuehrungszeugnis%'
    OR coalesce(to_jsonb(d)->>'education_label', '') ILIKE '%führungszeugnis%'
  )
UNION ALL
SELECT 'kompetenzen_mit_ki_markierung', count(*)::text
FROM public.sitter_care_competencies c
WHERE (to_jsonb(c)->>'is_ai_verified') = 'true'
ORDER BY 1;
