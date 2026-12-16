-- Kontrolldatei nach Datei 04 (0400). Nur lesen, ändert nichts.
-- Erwartet: versionszeile_0400 = onboarding_booking_rules, hilfsfunktionen_0400 = 4,
-- booking_trigger_neu = ja, profil_trigger_neu = ja, trigger_anzahl = 2.
-- Bei einer Abweichung: STOPP. Nichts wiederholen.

SELECT 'versionszeile_0400' AS pruefung,
       coalesce((SELECT name FROM supabase_migrations.schema_migrations WHERE version = '20261216000400'), 'FEHLT') AS ergebnis
UNION ALL
SELECT 'hilfsfunktionen_0400', count(*)::text
  FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
 WHERE n.nspname = 'public'
   AND p.proname IN ('booking_billing_patch', 'booking_json_changed', 'booking_slot_start', 'booking_slot_end')
UNION ALL
SELECT 'booking_trigger_neu',
       CASE WHEN pg_get_functiondef('public.enforce_booking_write()'::regprocedure) LIKE '%booking_slot_end%' THEN 'ja' ELSE 'NEIN' END
UNION ALL
SELECT 'profil_trigger_neu',
       CASE WHEN pg_get_functiondef('public.protect_profile_admin_columns()'::regprocedure) LIKE '%jsonb_populate_record%' THEN 'ja' ELSE 'NEIN' END
UNION ALL
SELECT 'trigger_anzahl', count(*)::text
  FROM pg_trigger
 WHERE NOT tgisinternal
   AND tgname IN ('trg_enforce_booking_write', 'trg_protect_profile_admin_columns');
