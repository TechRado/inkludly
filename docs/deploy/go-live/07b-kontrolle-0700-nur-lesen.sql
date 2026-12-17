-- Kontrolldatei nach Datei 07 (0700). Nur lesen, ändert nichts.
-- Erwartet: versionszeile_0700 = drop_billing_rpcs, abrechnungs_funktionen = 0,
-- policy_abrechnung = 0, ip_adressen_gefuellt = 0.
-- Bei einer Abweichung: STOPP. Nichts wiederholen.

SELECT 'versionszeile_0700' AS pruefung,
       coalesce((SELECT name FROM supabase_migrations.schema_migrations WHERE version = '20261216000700'), 'FEHLT') AS ergebnis
UNION ALL
SELECT 'abrechnungs_funktionen', count(*)::text
  FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
 WHERE n.nspname = 'public'
   AND p.proname IN ('get_sitter_billing_info', 'calculate_booking_price')
UNION ALL
SELECT 'policy_abrechnung', count(*)::text
  FROM pg_policies
 WHERE schemaname = 'public'
   AND policyname = 'Parents with bookings can view sitter billing data'
UNION ALL
SELECT 'ip_adressen_gefuellt', count(*)::text
  FROM public.confirmation_logs
 WHERE ip_address IS NOT NULL;
