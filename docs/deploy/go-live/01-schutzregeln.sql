-- Datei 01. Schutz für Profile, Buchungen und Nachrichten.
-- Erst ausführen, wenn die Vorab-Datei 00 freigegeben wurde.
-- Die Datei unter supabase/migrations bleibt unverändert.
-- BEGIN und COMMIT: entweder gilt die ganze Datei, oder nichts.
-- Bei einer Fehlermeldung: STOPP. Nicht noch einmal auf Ausführen klicken.
-- Lovable kann eine oder mehrere Rückfragen zeigen. Jede nur bestätigen, wenn sie diese Datei zeigt. Eine rote Fehlermeldung ist kein Erfolg.

BEGIN;

-- K1 / K2 / H1: Spaltenschutz fuer Verifizierung, Profil-Adminfelder und Buchungen.
-- Aendert keine bestehenden Zeilen. Schreibt nur Funktionen, Trigger und Policies.
-- Idempotent: CREATE OR REPLACE, DROP TRIGGER/POLICY IF EXISTS.
--
-- verify-certificate laeuft mit service_role. service_role umgeht RLS, aber nicht
-- Trigger. is_trusted_db_actor() laesst durch:
--   1. JWT-Rolle service_role (Edge Functions mit SUPABASE_SERVICE_ROLE_KEY)
--   2. eingeloggte Admins (public.is_admin / has_role admin)
--   3. kein JWT und session_user in (postgres, supabase_admin, supabase_auth_admin)
--      (SQL-Editor, Migrationen, Signup-Trigger; so schreibt Lovable die DB direkt)
-- Normale JWT-Rollen authenticated und anon sind nicht vertrauenswuerdig.
-- Alle Funktionen dieser Migration setzen search_path = pg_catalog, public.
--
-- Rollback (nicht automatisch): supabase/rollbacks/20261216000100_rollback.sql

CREATE OR REPLACE FUNCTION public.is_trusted_db_actor()
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  jwt_role text := '';
  claims text;
BEGIN
  BEGIN
    jwt_role := coalesce(auth.role(), '');
  EXCEPTION WHEN OTHERS THEN
    jwt_role := '';
  END;

  IF jwt_role = '' THEN
    jwt_role := coalesce(nullif(current_setting('request.jwt.claim.role', true), ''), '');
  END IF;

  IF jwt_role = '' THEN
    claims := nullif(current_setting('request.jwt.claims', true), '');
    IF claims IS NOT NULL THEN
      BEGIN
        jwt_role := coalesce(claims::jsonb ->> 'role', '');
      EXCEPTION WHEN OTHERS THEN
        jwt_role := '';
      END;
    END IF;
  END IF;

  IF jwt_role = 'service_role' THEN
    RETURN true;
  END IF;

  IF auth.uid() IS NOT NULL AND (
    public.is_admin(auth.uid())
    OR public.has_role(auth.uid(), 'admin'::public.app_role)
  ) THEN
    RETURN true;
  END IF;

  -- Kein JWT: SQL-Editor und Migrationen. API-Requests laufen als authenticator.
  IF jwt_role = '' AND session_user IN ('postgres', 'supabase_admin', 'supabase_auth_admin') THEN
    RETURN true;
  END IF;

  RETURN false;
END;
$$;

-- ---------------------------------------------------------------------------
-- K1: sitter_profiles — Verifizierung, Highlight, Besitz
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.protect_sitter_profile_columns()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF public.is_trusted_db_actor() THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    NEW.is_verified := false;
    NEW.verification_status := 'pending';
    NEW.is_highlighted := false;
    NEW.highlight_expires_at := NULL;

    IF auth.uid() IS NULL OR NOT EXISTS (
      SELECT 1
      FROM public.profiles p
      WHERE p.id = NEW.profile_id
        AND p.user_id = auth.uid()
    ) THEN
      RAISE EXCEPTION 'profile_id darf nur das eigene Profil sein'
        USING ERRCODE = 'check_violation';
    END IF;

    RETURN NEW;
  END IF;

  IF NEW.id IS DISTINCT FROM OLD.id
     OR NEW.profile_id IS DISTINCT FROM OLD.profile_id
     OR NEW.is_verified IS DISTINCT FROM OLD.is_verified
     OR NEW.verification_status IS DISTINCT FROM OLD.verification_status
     OR NEW.is_highlighted IS DISTINCT FROM OLD.is_highlighted
     OR NEW.highlight_expires_at IS DISTINCT FROM OLD.highlight_expires_at
     OR NEW.created_at IS DISTINCT FROM OLD.created_at
  THEN
    RAISE EXCEPTION 'Verifizierung, Highlight und Profilbesitz duerfen nur von Admins geaendert werden'
      USING ERRCODE = 'check_violation';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_sitter_profile_columns ON public.sitter_profiles;
CREATE TRIGGER trg_protect_sitter_profile_columns
  BEFORE INSERT OR UPDATE ON public.sitter_profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_sitter_profile_columns();

-- ---------------------------------------------------------------------------
-- K1: sitter_care_competencies.is_ai_verified
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.protect_sitter_competency_ai_flag()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF public.is_trusted_db_actor() THEN
    RETURN NEW;
  END IF;

  -- true ist der verifizierte Wert. Nutzer-Inserts speichern immer false,
  -- auch wenn das live Frontend is_ai_verified = true mitschickt.
  IF TG_OP = 'INSERT' THEN
    NEW.is_ai_verified := false;
    RETURN NEW;
  END IF;

  NEW.is_ai_verified := OLD.is_ai_verified;

  IF NEW.sitter_profile_id IS DISTINCT FROM OLD.sitter_profile_id
     OR NEW.id IS DISTINCT FROM OLD.id
  THEN
    RAISE EXCEPTION 'sitter_profile_id einer Kompetenz ist unveraenderlich'
      USING ERRCODE = 'check_violation';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_sitter_competency_ai_flag ON public.sitter_care_competencies;
CREATE TRIGGER trg_protect_sitter_competency_ai_flag
  BEFORE INSERT OR UPDATE ON public.sitter_care_competencies
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_sitter_competency_ai_flag();

-- ---------------------------------------------------------------------------
-- K1: sitter_verifications — keine eigenen Verifizierungen durch Sitter
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.protect_sitter_verification_write()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF public.is_trusted_db_actor() THEN
    RETURN NEW;
  END IF;

  -- Verifizierte/bestaetigte Statuswerte: verified, admin_confirmed, ai_checked.
  -- INSERT und UPDATE sind fuer normale Nutzer ganz gesperrt, weil jede Zeile
  -- einen Status traegt (Default ai_checked).
  IF TG_OP = 'INSERT' OR NEW.status IS DISTINCT FROM OLD.status THEN
    RAISE EXCEPTION 'Verifizierungsstatus darf nur von Admins oder dem Server gesetzt werden'
      USING ERRCODE = 'check_violation';
  END IF;

  RAISE EXCEPTION 'Verifizierungen duerfen nur von Admins oder dem Server geschrieben werden'
    USING ERRCODE = 'check_violation';
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_sitter_verification_write ON public.sitter_verifications;
CREATE TRIGGER trg_protect_sitter_verification_write
  BEFORE INSERT OR UPDATE ON public.sitter_verifications
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_sitter_verification_write();

DROP POLICY IF EXISTS "Authenticated users can insert verifications" ON public.sitter_verifications;
DROP POLICY IF EXISTS "Service role can insert verifications" ON public.sitter_verifications;
DROP POLICY IF EXISTS "Admins can insert verifications" ON public.sitter_verifications;

CREATE POLICY "Admins can insert verifications"
  ON public.sitter_verifications
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin(auth.uid()));

-- ---------------------------------------------------------------------------
-- H1: profiles — Admin- und Identitaetsfelder
-- Nutzer duerfen weiter eigene Profildaten pflegen (Name, Bio, Ort, Wizard).
-- budget_boost_active ist ein Admin-Flag (wird im Client nicht mehr gesetzt).
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.protect_profile_admin_columns()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF public.is_trusted_db_actor() THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    -- billing_status bleibt bestehen. Vor einem DROP zuerst diese Zuweisung
    -- und den Vergleich im UPDATE-Zweig entfernen.
    NEW.is_blocked := false;
    NEW.is_pioneer := true;
    NEW.pioneer_status := 'Pionier der ersten Stunde';
    NEW.billing_status := 'pioneer_free';
    NEW.budget_boost_active := false;

    -- Signup-Trigger (handle_new_user) hat oft kein JWT. RLS blockt fremde Inserts;
    -- hier nur erzwingen, dass ein eingeloggter Nutzer keine fremde user_id setzt.
    IF auth.uid() IS NOT NULL AND NEW.user_id IS DISTINCT FROM auth.uid() THEN
      RAISE EXCEPTION 'user_id darf nur die eigene Nutzer-ID sein'
        USING ERRCODE = 'check_violation';
    END IF;

    RETURN NEW;
  END IF;

  IF NEW.id IS DISTINCT FROM OLD.id
     OR NEW.user_id IS DISTINCT FROM OLD.user_id
     OR NEW.created_at IS DISTINCT FROM OLD.created_at
     OR NEW.is_blocked IS DISTINCT FROM OLD.is_blocked
     OR NEW.is_pioneer IS DISTINCT FROM OLD.is_pioneer
     OR NEW.pioneer_status IS DISTINCT FROM OLD.pioneer_status
     OR NEW.billing_status IS DISTINCT FROM OLD.billing_status
     OR NEW.budget_boost_active IS DISTINCT FROM OLD.budget_boost_active
  THEN
    RAISE EXCEPTION 'Gesperrte Profilfelder duerfen nur von Admins geaendert werden'
      USING ERRCODE = 'check_violation';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_profile_admin_columns ON public.profiles;
CREATE TRIGGER trg_protect_profile_admin_columns
  BEFORE INSERT OR UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_profile_admin_columns();

-- ---------------------------------------------------------------------------
-- K2: bookings — Statusmaschine, unveraenderliche Parteien, keine Preisfelder
--
-- Eltern:  pending→cancelled, confirmed→active|cancelled|no_show, active→completed
--          active/completed: parent_confirmed_at einmalig
-- Fachkraft: pending→confirmed|rejected, confirmed→active,
--            confirmed→completed nur zusammen mit sitter_signature_confirmed_at
--            (bestehender Abschluss-Dialog), active→completed wenn Eltern schon beendet haben
-- Start/Ende wird nur zur eigenen Rolle und nur einmal geschrieben.
-- active entsteht nur, wenn die andere Seite bereits gestartet hat.
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.enforce_booking_write()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  is_parent boolean;
  is_sitter boolean;
BEGIN
  IF public.is_trusted_db_actor() THEN
    RETURN NEW;
  END IF;

  -- Gesperrte Konten duerfen Buchungen weder anlegen noch fortschreiben.
  IF public.actor_is_blocked() THEN
    RAISE EXCEPTION 'Gesperrte Konten koennen keine Buchungen anlegen oder aendern'
      USING ERRCODE = 'check_violation';
  END IF;

  IF TG_OP = 'INSERT' THEN
    IF auth.uid() IS NULL OR NEW.parent_id IS DISTINCT FROM auth.uid() THEN
      RAISE EXCEPTION 'Buchungen koennen nur fuer das eigene Elternkonto angelegt werden'
        USING ERRCODE = 'check_violation';
    END IF;

    IF NEW.status IS DISTINCT FROM 'pending'::public.booking_status THEN
      RAISE EXCEPTION 'Buchungen koennen nur mit Status pending angelegt werden'
        USING ERRCODE = 'check_violation';
    END IF;

    IF NEW.sitter_profile_id IS NOT DISTINCT FROM public.get_own_sitter_profile_id(auth.uid()) THEN
      RAISE EXCEPTION 'Eine Buchung beim eigenen Sitterprofil ist nicht erlaubt'
        USING ERRCODE = 'check_violation';
    END IF;

    -- Preis-Spalten bleiben bestehen (hourly_rate_at_booking, total_price,
    -- platform_fee, sitter_earnings). Vor einem DROP zuerst diese Zuweisungen
    -- entfernen. Vom Client geschickte Werte werden verworfen.
    NEW.hourly_rate_at_booking := NULL;
    NEW.total_price := NULL;
    NEW.platform_fee := NULL;
    NEW.sitter_earnings := NULL;

    IF NEW.parent_confirmed_at IS NOT NULL
       OR NEW.sitter_confirmed_at IS NOT NULL
       OR NEW.parent_started_at IS NOT NULL
       OR NEW.sitter_started_at IS NOT NULL
       OR NEW.parent_ended_at IS NOT NULL
       OR NEW.sitter_ended_at IS NOT NULL
       OR NEW.actual_start IS NOT NULL
       OR NEW.actual_end IS NOT NULL
       OR NEW.sitter_signature_confirmed_at IS NOT NULL
    THEN
      RAISE EXCEPTION 'Preis- und Nachweisfelder koennen beim Anlegen nicht gesetzt werden'
        USING ERRCODE = 'check_violation';
    END IF;

    RETURN NEW;
  END IF;

  is_parent := auth.uid() IS NOT NULL AND auth.uid() = OLD.parent_id;
  -- Selbstbuchung (falls Altdaten): nur Elternrechte, keine Sitter-Uebergaenge.
  is_sitter := auth.uid() IS NOT NULL
    AND NOT is_parent
    AND OLD.sitter_profile_id IS NOT DISTINCT FROM public.get_own_sitter_profile_id(auth.uid());

  IF NOT is_parent AND NOT is_sitter THEN
    RAISE EXCEPTION 'Keine Berechtigung fuer diese Buchung'
      USING ERRCODE = 'check_violation';
  END IF;

  IF NEW.id IS DISTINCT FROM OLD.id
     OR NEW.parent_id IS DISTINCT FROM OLD.parent_id
     OR NEW.sitter_profile_id IS DISTINCT FROM OLD.sitter_profile_id
     OR NEW.created_at IS DISTINCT FROM OLD.created_at
  THEN
    RAISE EXCEPTION 'parent_id und sitter_profile_id sind unveraenderlich'
      USING ERRCODE = 'check_violation';
  END IF;

  -- Billing-Spalten bleiben bestehen: hourly_rate_at_booking, total_price,
  -- platform_fee, sitter_earnings, billing_type. Vor einem DROP dieser Spalten
  -- zuerst die Referenzen in enforce_booking_write entfernen.
  -- Das live Frontend schickt beim Abschluss hourly_rate_at_booking und
  -- total_price mit. Die Werte werden verworfen, der Abschluss laeuft weiter.
  NEW.hourly_rate_at_booking := OLD.hourly_rate_at_booking;
  NEW.total_price := OLD.total_price;
  NEW.platform_fee := OLD.platform_fee;
  NEW.sitter_earnings := OLD.sitter_earnings;

  IF NEW.day_of_week IS DISTINCT FROM OLD.day_of_week
     OR NEW.start_time IS DISTINCT FROM OLD.start_time
     OR NEW.end_time IS DISTINCT FROM OLD.end_time
     OR NEW.ends_next_day IS DISTINCT FROM OLD.ends_next_day
     OR NEW.message IS DISTINCT FROM OLD.message
  THEN
    RAISE EXCEPTION 'Terminangaben einer Buchung sind unveraenderlich'
      USING ERRCODE = 'check_violation';
  END IF;

  IF is_parent THEN
    IF NEW.sitter_started_at IS DISTINCT FROM OLD.sitter_started_at
       OR NEW.sitter_ended_at IS DISTINCT FROM OLD.sitter_ended_at
       OR NEW.sitter_confirmed_at IS DISTINCT FROM OLD.sitter_confirmed_at
       OR NEW.sitter_signature_confirmed_at IS DISTINCT FROM OLD.sitter_signature_confirmed_at
       OR NEW.response_note IS DISTINCT FROM OLD.response_note
    THEN
      RAISE EXCEPTION 'Eltern duerfen Fachkraft-Felder nicht aendern'
        USING ERRCODE = 'check_violation';
    END IF;
  ELSE
    IF NEW.parent_started_at IS DISTINCT FROM OLD.parent_started_at
       OR NEW.parent_ended_at IS DISTINCT FROM OLD.parent_ended_at
       OR NEW.parent_confirmed_at IS DISTINCT FROM OLD.parent_confirmed_at
       OR NEW.billing_type IS DISTINCT FROM OLD.billing_type
    THEN
      RAISE EXCEPTION 'Fachkraefte duerfen Eltern-Felder nicht aendern'
        USING ERRCODE = 'check_violation';
    END IF;
  END IF;

  IF OLD.parent_started_at IS NOT NULL AND NEW.parent_started_at IS DISTINCT FROM OLD.parent_started_at THEN
    RAISE EXCEPTION 'parent_started_at ist bereits gesetzt'
      USING ERRCODE = 'check_violation';
  END IF;
  IF OLD.sitter_started_at IS NOT NULL AND NEW.sitter_started_at IS DISTINCT FROM OLD.sitter_started_at THEN
    RAISE EXCEPTION 'sitter_started_at ist bereits gesetzt'
      USING ERRCODE = 'check_violation';
  END IF;
  IF OLD.parent_ended_at IS NOT NULL AND NEW.parent_ended_at IS DISTINCT FROM OLD.parent_ended_at THEN
    RAISE EXCEPTION 'parent_ended_at ist bereits gesetzt'
      USING ERRCODE = 'check_violation';
  END IF;
  IF OLD.sitter_ended_at IS NOT NULL AND NEW.sitter_ended_at IS DISTINCT FROM OLD.sitter_ended_at THEN
    RAISE EXCEPTION 'sitter_ended_at ist bereits gesetzt'
      USING ERRCODE = 'check_violation';
  END IF;
  IF OLD.actual_start IS NOT NULL AND NEW.actual_start IS DISTINCT FROM OLD.actual_start THEN
    RAISE EXCEPTION 'actual_start ist bereits gesetzt'
      USING ERRCODE = 'check_violation';
  END IF;
  IF OLD.actual_end IS NOT NULL AND NEW.actual_end IS DISTINCT FROM OLD.actual_end THEN
    RAISE EXCEPTION 'actual_end ist bereits gesetzt'
      USING ERRCODE = 'check_violation';
  END IF;
  IF OLD.sitter_signature_confirmed_at IS NOT NULL
     AND NEW.sitter_signature_confirmed_at IS DISTINCT FROM OLD.sitter_signature_confirmed_at
  THEN
    RAISE EXCEPTION 'Unterschrift ist bereits gesetzt'
      USING ERRCODE = 'check_violation';
  END IF;

  IF NEW.status IS DISTINCT FROM OLD.status THEN
    IF is_parent THEN
      IF NOT (
        (OLD.status = 'pending'::public.booking_status AND NEW.status = 'cancelled'::public.booking_status)
        OR (OLD.status = 'confirmed'::public.booking_status AND NEW.status IN (
          'active'::public.booking_status,
          'cancelled'::public.booking_status,
          'no_show'::public.booking_status
        ))
        OR (OLD.status = 'active'::public.booking_status AND NEW.status = 'completed'::public.booking_status)
      ) THEN
        RAISE EXCEPTION 'Dieser Statuswechsel ist fuer Eltern nicht erlaubt'
          USING ERRCODE = 'check_violation';
      END IF;

      IF NEW.status = 'active'::public.booking_status AND (
        OLD.sitter_started_at IS NULL OR NEW.parent_started_at IS NULL
      ) THEN
        RAISE EXCEPTION 'Einsatz kann erst starten, wenn beide Seiten gestartet haben'
          USING ERRCODE = 'check_violation';
      END IF;

      IF NEW.status = 'completed'::public.booking_status AND (
        OLD.sitter_ended_at IS NULL OR NEW.parent_ended_at IS NULL
      ) THEN
        RAISE EXCEPTION 'Einsatz kann erst abgeschlossen werden, wenn beide Seiten beendet haben'
          USING ERRCODE = 'check_violation';
      END IF;
    ELSE
      IF NOT (
        (OLD.status = 'pending'::public.booking_status AND NEW.status IN (
          'confirmed'::public.booking_status,
          'rejected'::public.booking_status
        ))
        OR (OLD.status = 'confirmed'::public.booking_status AND NEW.status = 'active'::public.booking_status)
        OR (OLD.status = 'confirmed'::public.booking_status AND NEW.status = 'completed'::public.booking_status)
        OR (OLD.status = 'active'::public.booking_status AND NEW.status = 'completed'::public.booking_status)
      ) THEN
        RAISE EXCEPTION 'Dieser Statuswechsel ist fuer Fachkraefte nicht erlaubt'
          USING ERRCODE = 'check_violation';
      END IF;

      IF NEW.status = 'active'::public.booking_status AND (
        OLD.parent_started_at IS NULL OR NEW.sitter_started_at IS NULL
      ) THEN
        RAISE EXCEPTION 'Einsatz kann erst starten, wenn beide Seiten gestartet haben'
          USING ERRCODE = 'check_violation';
      END IF;

      IF OLD.status = 'active'::public.booking_status
         AND NEW.status = 'completed'::public.booking_status
         AND (OLD.parent_ended_at IS NULL OR NEW.sitter_ended_at IS NULL)
      THEN
        RAISE EXCEPTION 'Einsatz kann erst abgeschlossen werden, wenn beide Seiten beendet haben'
          USING ERRCODE = 'check_violation';
      END IF;

      IF OLD.status = 'confirmed'::public.booking_status
         AND NEW.status = 'completed'::public.booking_status
         AND NEW.sitter_signature_confirmed_at IS NULL
      THEN
        RAISE EXCEPTION 'Abschluss aus einem bestaetigten Termin braucht die Unterschriftsbestaetigung'
          USING ERRCODE = 'check_violation';
      END IF;
    END IF;
  END IF;

  IF NEW.actual_start IS DISTINCT FROM OLD.actual_start
     AND NOT (
       OLD.actual_start IS NULL
       AND OLD.status = 'confirmed'::public.booking_status
       AND NEW.status = 'active'::public.booking_status
     )
  THEN
    RAISE EXCEPTION 'actual_start darf nur beim Start des Einsatzes gesetzt werden'
      USING ERRCODE = 'check_violation';
  END IF;

  IF NEW.actual_end IS DISTINCT FROM OLD.actual_end
     AND NOT (
       OLD.actual_end IS NULL
       AND OLD.status = 'active'::public.booking_status
       AND NEW.status = 'completed'::public.booking_status
     )
  THEN
    RAISE EXCEPTION 'actual_end darf nur beim Beenden des Einsatzes gesetzt werden'
      USING ERRCODE = 'check_violation';
  END IF;

  IF NEW.parent_started_at IS DISTINCT FROM OLD.parent_started_at
     AND (
       NOT is_parent
       OR OLD.status <> 'confirmed'::public.booking_status
       OR NEW.status NOT IN ('confirmed'::public.booking_status, 'active'::public.booking_status)
     )
  THEN
    RAISE EXCEPTION 'parent_started_at darf nur bei einem bestaetigten Termin gesetzt werden'
      USING ERRCODE = 'check_violation';
  END IF;

  IF NEW.sitter_started_at IS DISTINCT FROM OLD.sitter_started_at
     AND (
       NOT is_sitter
       OR OLD.status <> 'confirmed'::public.booking_status
       OR NEW.status NOT IN ('confirmed'::public.booking_status, 'active'::public.booking_status)
     )
  THEN
    RAISE EXCEPTION 'sitter_started_at darf nur bei einem bestaetigten Termin gesetzt werden'
      USING ERRCODE = 'check_violation';
  END IF;

  IF NEW.parent_ended_at IS DISTINCT FROM OLD.parent_ended_at
     AND (
       NOT is_parent
       OR OLD.status <> 'active'::public.booking_status
       OR NEW.status NOT IN ('active'::public.booking_status, 'completed'::public.booking_status)
     )
  THEN
    RAISE EXCEPTION 'parent_ended_at darf nur bei einem laufenden Einsatz gesetzt werden'
      USING ERRCODE = 'check_violation';
  END IF;

  IF NEW.sitter_ended_at IS DISTINCT FROM OLD.sitter_ended_at
     AND (
       NOT is_sitter
       OR OLD.status <> 'active'::public.booking_status
       OR NEW.status NOT IN ('active'::public.booking_status, 'completed'::public.booking_status)
     )
  THEN
    RAISE EXCEPTION 'sitter_ended_at darf nur bei einem laufenden Einsatz gesetzt werden'
      USING ERRCODE = 'check_violation';
  END IF;

  IF NEW.parent_confirmed_at IS DISTINCT FROM OLD.parent_confirmed_at THEN
    IF OLD.parent_confirmed_at IS NOT NULL THEN
      RAISE EXCEPTION 'Dieser Einsatz wurde bereits bestaetigt'
        USING ERRCODE = 'check_violation';
    END IF;
    IF NOT is_parent
       OR NEW.status IS DISTINCT FROM OLD.status
       OR NEW.status NOT IN ('active'::public.booking_status, 'completed'::public.booking_status)
    THEN
      RAISE EXCEPTION 'Zeiten koennen nur bei einem laufenden oder abgeschlossenen Einsatz bestaetigt werden'
        USING ERRCODE = 'check_violation';
    END IF;
  END IF;

  IF NEW.sitter_confirmed_at IS DISTINCT FROM OLD.sitter_confirmed_at THEN
    IF OLD.sitter_confirmed_at IS NOT NULL THEN
      RAISE EXCEPTION 'Dieser Einsatz wurde bereits bestaetigt'
        USING ERRCODE = 'check_violation';
    END IF;
    IF NOT is_sitter
       OR NEW.status IS DISTINCT FROM OLD.status
       OR NEW.status NOT IN ('active'::public.booking_status, 'completed'::public.booking_status)
    THEN
      RAISE EXCEPTION 'Zeiten koennen nur bei einem laufenden oder abgeschlossenen Einsatz bestaetigt werden'
        USING ERRCODE = 'check_violation';
    END IF;
  END IF;

  IF NEW.sitter_signature_confirmed_at IS DISTINCT FROM OLD.sitter_signature_confirmed_at
     AND (
       NOT is_sitter
       OR NEW.status NOT IN (
         'confirmed'::public.booking_status,
         'active'::public.booking_status,
         'completed'::public.booking_status
       )
     )
  THEN
    RAISE EXCEPTION 'Unterschrift kann in diesem Status nicht gesetzt werden'
      USING ERRCODE = 'check_violation';
  END IF;

  IF NEW.response_note IS DISTINCT FROM OLD.response_note
     AND (NOT is_sitter OR OLD.status <> 'pending'::public.booking_status)
  THEN
    RAISE EXCEPTION 'Antwortnotiz kann nur bei einer offenen Anfrage gesetzt werden'
      USING ERRCODE = 'check_violation';
  END IF;

  IF NEW.billing_type IS DISTINCT FROM OLD.billing_type AND NOT is_parent THEN
    RAISE EXCEPTION 'Abrechnungsart kann nur von Eltern gesetzt werden'
      USING ERRCODE = 'check_violation';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_booking_write ON public.bookings;
CREATE TRIGGER trg_enforce_booking_write
  BEFORE INSERT OR UPDATE ON public.bookings
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_booking_write();

-- ---------------------------------------------------------------------------
-- K2: Reviews nur fuer wirklich abgeschlossene Einsaetze
-- status = completed und beide Seiten haben die Zeiten bestaetigt.
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.enforce_review_integrity()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND public.is_trusted_db_actor() THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    IF public.is_trusted_db_actor() THEN
      RETURN NEW;
    END IF;

    IF auth.uid() IS NULL OR NEW.parent_id IS DISTINCT FROM auth.uid() THEN
      RAISE EXCEPTION 'Bewertungen koennen nur fuer das eigene Elternkonto angelegt werden'
        USING ERRCODE = 'check_violation';
    END IF;

    IF NOT EXISTS (
      SELECT 1
      FROM public.bookings b
      WHERE b.id = NEW.booking_id
        AND b.parent_id = auth.uid()
        AND b.sitter_profile_id = NEW.sitter_profile_id
        AND b.status = 'completed'::public.booking_status
        AND b.parent_confirmed_at IS NOT NULL
        AND b.sitter_confirmed_at IS NOT NULL
    ) THEN
      RAISE EXCEPTION 'Bewertungen sind nur fuer abgeschlossene und von beiden Seiten bestaetigte Einsaetze moeglich'
        USING ERRCODE = 'check_violation';
    END IF;

    RETURN NEW;
  END IF;

  IF auth.uid() IS DISTINCT FROM OLD.parent_id THEN
    RAISE EXCEPTION 'Bewertungen duerfen nur von den Eltern geaendert werden'
      USING ERRCODE = 'check_violation';
  END IF;

  IF NEW.booking_id IS DISTINCT FROM OLD.booking_id
     OR NEW.parent_id IS DISTINCT FROM OLD.parent_id
     OR NEW.sitter_profile_id IS DISTINCT FROM OLD.sitter_profile_id
     OR NEW.created_at IS DISTINCT FROM OLD.created_at
  THEN
    RAISE EXCEPTION 'Der Bezug einer Bewertung ist unveraenderlich'
      USING ERRCODE = 'check_violation';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_review_integrity ON public.reviews;
CREATE TRIGGER trg_enforce_review_integrity
  BEFORE INSERT OR UPDATE ON public.reviews
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_review_integrity();

DROP POLICY IF EXISTS "Parents can create reviews for own bookings" ON public.reviews;
CREATE POLICY "Parents can create reviews for own bookings"
  ON public.reviews
  FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = parent_id
    AND EXISTS (
      SELECT 1
      FROM public.bookings b
      WHERE b.id = booking_id
        AND b.parent_id = auth.uid()
        AND b.sitter_profile_id = reviews.sitter_profile_id
        AND b.status = 'completed'::public.booking_status
        AND b.parent_confirmed_at IS NOT NULL
        AND b.sitter_confirmed_at IS NOT NULL
    )
  );

DROP POLICY IF EXISTS "Parents can update own reviews" ON public.reviews;
CREATE POLICY "Parents can update own reviews"
  ON public.reviews
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = parent_id)
  WITH CHECK (auth.uid() = parent_id);

-- ---------------------------------------------------------------------------
-- Dokumentstatus: validated / ai_checked nur Admin oder service_role.
-- Normaler Upload schickt keinen Status (Default pending) und bleibt gueltig.
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.protect_sitter_document_status()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF public.is_trusted_db_actor() THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    IF NEW.validation_status::text IN ('validated', 'ai_checked') THEN
      NEW.validation_status := 'pending'::public.document_status;
    END IF;
    RETURN NEW;
  END IF;

  IF NEW.validation_status::text IN ('validated', 'ai_checked')
     AND NEW.validation_status IS DISTINCT FROM OLD.validation_status
  THEN
    NEW.validation_status := OLD.validation_status;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_sitter_document_status ON public.sitter_documents;
CREATE TRIGGER trg_protect_sitter_document_status
  BEFORE INSERT OR UPDATE ON public.sitter_documents
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_sitter_document_status();

DROP POLICY IF EXISTS "Sitters can upload docs" ON public.sitter_documents;
CREATE POLICY "Sitters can upload docs"
  ON public.sitter_documents
  FOR INSERT
  TO authenticated
  WITH CHECK (
    sitter_profile_id = public.get_own_sitter_profile_id(auth.uid())
    AND validation_status::text NOT IN ('validated', 'ai_checked')
  );

-- is_ai_verified: Insert mit true wird vom Trigger auf false gesetzt, danach
-- greift WITH CHECK. Updates duerfen ein bereits gesetztes Flag nicht aendern;
-- der Vergleich liest den gespeicherten Wert.
DROP POLICY IF EXISTS "Sitters can insert own competencies" ON public.sitter_care_competencies;
CREATE POLICY "Sitters can insert own competencies"
  ON public.sitter_care_competencies
  FOR INSERT
  TO authenticated
  WITH CHECK (
    sitter_profile_id = public.get_own_sitter_profile_id(auth.uid())
    AND is_ai_verified = false
  );

DROP POLICY IF EXISTS "Competencies can be updated by own sitter" ON public.sitter_care_competencies;
CREATE POLICY "Competencies can be updated by own sitter"
  ON public.sitter_care_competencies
  FOR UPDATE
  TO authenticated
  USING (sitter_profile_id = public.get_own_sitter_profile_id(auth.uid()))
  WITH CHECK (
    sitter_profile_id = public.get_own_sitter_profile_id(auth.uid())
    AND (
      is_ai_verified = false
      OR is_ai_verified IS NOT DISTINCT FROM (
        SELECT c.is_ai_verified
        FROM public.sitter_care_competencies c
        WHERE c.id = sitter_care_competencies.id
      )
    )
  );

-- ---------------------------------------------------------------------------
-- is_blocked: keine Buchungen und keine Nachrichten
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.actor_is_blocked()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT COALESCE(
    (SELECT p.is_blocked FROM public.profiles p WHERE p.user_id = auth.uid()),
    false
  );
$$;

CREATE OR REPLACE FUNCTION public.reject_message_when_blocked()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF public.is_trusted_db_actor() THEN
    RETURN NEW;
  END IF;

  IF public.actor_is_blocked() THEN
    RAISE EXCEPTION 'Gesperrte Konten koennen keine Nachrichten senden'
      USING ERRCODE = 'check_violation';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_reject_message_when_blocked ON public.messages;
CREATE TRIGGER trg_reject_message_when_blocked
  BEFORE INSERT ON public.messages
  FOR EACH ROW
  EXECUTE FUNCTION public.reject_message_when_blocked();

DROP TRIGGER IF EXISTS trg_reject_conversation_when_blocked ON public.conversations;
CREATE TRIGGER trg_reject_conversation_when_blocked
  BEFORE INSERT ON public.conversations
  FOR EACH ROW
  EXECUTE FUNCTION public.reject_message_when_blocked();

-- Nicht per RPC aufrufbar. Trigger laufen als Owner (SECURITY DEFINER).
REVOKE ALL ON FUNCTION public.is_trusted_db_actor() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.protect_sitter_profile_columns() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.protect_sitter_competency_ai_flag() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.protect_sitter_verification_write() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.protect_profile_admin_columns() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.enforce_booking_write() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.enforce_review_integrity() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.protect_sitter_document_status() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.actor_is_blocked() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.reject_message_when_blocked() FROM PUBLIC, anon, authenticated;

INSERT INTO supabase_migrations.schema_migrations (version, name)
VALUES ('20261216000100', 'protect_verification_profiles_bookings');

COMMIT;
