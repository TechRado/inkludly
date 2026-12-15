-- K3 / H6: inkludly ist kostenlose reine Vermittlung.
-- Lovable kann diese Migration ausspielen, bevor das neue Frontend publiziert ist.
-- Deshalb hier kein DROP FUNCTION: der noch laufende alte Client darf bei der
-- Abrechnung nur einen Fehler sehen, nicht Straße oder Steuer-ID.
-- Das endgültige DROP liegt in supabase/pending/ und wird nach dem
-- Frontend-Publish als neue Migration eingespielt.
--
-- PUBLIC wird mit entzogen. Ein Grant an PUBLIC gilt auch für anon und
-- authenticated; REVOKE nur von diesen Rollen ließe das Leck sonst offen.
-- service_role behält ein direktes Grant, falls eines existiert.

DO $$
BEGIN
  IF to_regclass('public.sitter_profiles_private') IS NOT NULL THEN
    EXECUTE 'DROP POLICY IF EXISTS "Parents with bookings can view sitter billing data" ON public.sitter_profiles_private';
  END IF;
END $$;

DO $$
DECLARE
  fn regprocedure;
  role_name text;
BEGIN
  FOR fn IN
    SELECT p.oid::regprocedure
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.proname IN ('get_sitter_billing_info', 'calculate_booking_price')
  LOOP
    EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM PUBLIC', fn);
    FOREACH role_name IN ARRAY ARRAY['anon', 'authenticated']
    LOOP
      IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = role_name) THEN
        EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM %I', fn, role_name);
      END IF;
    END LOOP;
  END LOOP;
END $$;
