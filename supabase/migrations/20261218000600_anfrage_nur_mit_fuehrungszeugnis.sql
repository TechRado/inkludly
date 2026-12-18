-- Buchungsanfrage nur an Sitter mit eingesehenem Führungszeugnis
-- (Konkurrenz-Liste F3, Auftrag Alex 18.12.2026).
-- Eingesehen heißt: Vermerk mit "gültig bis" heute oder später
-- (sitter_fuehrungszeugnis_current aus 20261216000600).
-- Als Trigger statt in der Insert-Policy, damit er sich nicht mit anderen
-- Änderungen an der Policy (#81 Kennenlernen) überschneidet.
-- Gilt für Nutzer-Aufrufe. Migrationen, SQL-Editor und service_role sind
-- ausgenommen (Admin-Werkzeuge, Testdaten im lokalen Stack).
-- Bestehende Buchungen bleiben unverändert. Nachrichten schreiben geht weiter.
-- Idempotent. Rückweg: supabase/rollbacks/20261218000600_rollback.sql

CREATE OR REPLACE FUNCTION public.booking_nur_mit_fuehrungszeugnis()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  jwt_role text := coalesce(nullif(current_setting('request.jwt.claim.role', true), ''), '');
  claims text := nullif(current_setting('request.jwt.claims', true), '');
BEGIN
  IF jwt_role = '' AND claims IS NOT NULL THEN
    BEGIN
      jwt_role := coalesce(claims::jsonb ->> 'role', '');
    EXCEPTION WHEN OTHERS THEN
      jwt_role := '';
    END;
  END IF;

  IF public.is_db_migration_actor() OR jwt_role = 'service_role' THEN
    RETURN NEW;
  END IF;

  IF NOT public.sitter_fuehrungszeugnis_current(NEW.sitter_profile_id) THEN
    RAISE EXCEPTION 'Anfragen geht erst, wenn inkludly das Führungszeugnis eingesehen hat. Eine Nachricht könnt ihr schon schreiben.'
      USING ERRCODE = 'check_violation';
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.booking_nur_mit_fuehrungszeugnis() FROM PUBLIC;

DROP TRIGGER IF EXISTS trg_booking_nur_mit_fuehrungszeugnis ON public.bookings;
CREATE TRIGGER trg_booking_nur_mit_fuehrungszeugnis
  BEFORE INSERT ON public.bookings
  FOR EACH ROW
  EXECUTE FUNCTION public.booking_nur_mit_fuehrungszeugnis();
