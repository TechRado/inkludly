-- Rollback fuer 20261216000400_onboarding_booking_rules.sql
-- Setzt die Trigger-Funktionen auf den Stand von 20261216000100 zurueck.
-- Die Trigger selbst bleiben. Keine Zeilen werden geaendert.
-- Hilfsfunktionen erst nach dem Zuruecksetzen loeschen, sonst haengt der Trigger daran.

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


DROP FUNCTION IF EXISTS public.booking_slot_end(timestamptz, integer, time, time, boolean);
DROP FUNCTION IF EXISTS public.booking_slot_start(timestamptz, integer, time);
DROP FUNCTION IF EXISTS public.booking_json_changed(jsonb, jsonb, text);
DROP FUNCTION IF EXISTS public.booking_billing_patch(jsonb, jsonb);
