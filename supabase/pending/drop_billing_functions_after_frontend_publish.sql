-- Nach Frontend-Publish als neue Migration einspielen.
-- Nicht hier ausführen und nicht nach supabase/migrations/ verschieben,
-- solange Lovable das neue Frontend noch nicht publiziert hat.
-- Der noch ausgelieferte Client ruft get_sitter_billing_info auf. Die
-- Migration 20261216000400 hat die Ausführung für anon/authenticated
-- bereits entzogen und die Policy gedroppt. Dieses Skript entfernt die
-- Funktionen erst, wenn kein Client sie mehr braucht.
--
-- Anwenden: Inhalt in eine neue Datei
-- supabase/migrations/<neuer_timestamp>_drop_billing_functions.sql kopieren.

DO $$
DECLARE
  fn regprocedure;
BEGIN
  FOR fn IN
    SELECT p.oid::regprocedure
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.proname IN ('get_sitter_billing_info', 'calculate_booking_price')
  LOOP
    EXECUTE format('DROP FUNCTION IF EXISTS %s', fn);
  END LOOP;
END $$;
