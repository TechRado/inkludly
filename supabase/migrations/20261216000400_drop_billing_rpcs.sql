-- K3 / H6: inkludly ist kostenlose reine Vermittlung.
-- get_sitter_billing_info (SECURITY DEFINER) lieferte Straße, Steuer-ID und
-- Qualifikation eines Sitters an jede eingeloggte Person, sobald irgendeine
-- Buchung oder ein manuelles Tracking existierte.
-- calculate_booking_price kodiert eine Plattformgebühr (Default 2,50 €) und
-- hat im Repo keinen Aufrufer, Trigger oder View.
-- Idempotent: Live-DB kann von Lovable abweichen (andere Signatur, Policy
-- erneut angelegt). Es werden keine Tabellen und keine Storage-Objekte gelöscht.

DO $$
BEGIN
  IF to_regclass('public.sitter_profiles_private') IS NOT NULL THEN
    EXECUTE 'DROP POLICY IF EXISTS "Parents with bookings can view sitter billing data" ON public.sitter_profiles_private';
  END IF;
END $$;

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
