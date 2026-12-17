-- Datei 07. Abrechnungs-Funktionen entfernen (Migration 20261216000700, PR #11).
-- Die Datei unter supabase/migrations wird hier nicht verändert.
-- BEGIN und COMMIT: entweder gilt die ganze Datei, oder nichts.
-- Löscht zwei Datenbankfunktionen und leert die IP-Adressen in confirmation_logs.
-- Das Leeren der IP-Adressen lässt sich NICHT rückgängig machen.
-- Wahrscheinlich kommt die Rückfrage "Run anyway" (wegen DROP/UPDATE). Nur bestätigen, wenn diese Datei im Editor steht.
-- Bei einer Fehlermeldung: STOPP. Nicht noch einmal auf Ausführen klicken.

BEGIN;

-- K3 / H6: inkludly ist kostenlose reine Vermittlung.
-- Versionsplatz 20261216000700 (nach 0300 #8, 0400 #25, 0500 KI-Annahme,
-- 0600 verify-certificate-Folge). 20261216000100 wird hier nicht angefasst.
-- get_sitter_billing_info (SECURITY DEFINER) lieferte Straße, Steuer-ID und
-- Qualifikation eines Sitters an jede eingeloggte Person, sobald irgendeine
-- Buchung oder ein manuelles Tracking existierte.
-- calculate_booking_price kodiert eine Plattformgebühr (Default 2,50 €) und
-- hat im Repo keinen Aufrufer, Trigger oder View.
-- Idempotent: Live-DB kann von Lovable abweichen (andere Signatur, Policy
-- erneut angelegt). Es werden keine Tabellen und keine Storage-Objekte gelöscht.
--
-- Rollback (nicht automatisch): supabase/rollbacks/20261216000700_rollback.sql
-- Einspiel-Notiz: docs/deploy/20261216000700.md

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

-- confirmation_logs.ip_address: ohne Kassenabrechnung kein Zweck mehr.
-- Spalte bleibt (kein DROP COLUMN). Nur leeren, wenn sie nullable ist.
DO $$
BEGIN
  IF to_regclass('public.confirmation_logs') IS NULL THEN
    RETURN;
  END IF;
  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'confirmation_logs'
      AND column_name = 'ip_address'
      AND is_nullable = 'YES'
  ) THEN
    UPDATE public.confirmation_logs
    SET ip_address = NULL
    WHERE ip_address IS NOT NULL;
  END IF;
END $$;

INSERT INTO supabase_migrations.schema_migrations (version, name)
VALUES ('20261216000700', 'drop_billing_rpcs');

COMMIT;
