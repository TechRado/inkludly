-- Datei 04. Buchungsregeln und Onboarding (Migration 20261216000400, PR #25).
-- Die Datei unter supabase/migrations wird hier nicht verändert.
-- BEGIN und COMMIT: entweder gilt die ganze Datei, oder nichts.
-- Ändert keine Zeilen. Ersetzt zwei Trigger-Funktionen und legt vier Hilfsfunktionen an.
-- Bei einer Fehlermeldung: STOPP. Nicht noch einmal auf Ausführen klicken.

BEGIN;

-- QK-Folge zu 20261216000100. Ersetzt nur Funktionen, keine Zeilen.
-- Idempotent: CREATE OR REPLACE, DROP FUNCTION IF EXISTS.
-- search_path = pg_catalog, public.
--
-- budget_boost_active: altes WelcomeWizard-Frontend schickt true. Der Wert wird
-- auf den gespeicherten Stand zurueckgesetzt, das UPDATE laeuft weiter.
-- no_show: Eltern nur nach Terminbeginn (Europe/Berlin, naechster Wochentag ab created_at).
-- Abschluss confirmed->completed: Unterschrift und Terminende.
-- Billing-Spalten nur als JSON-Schluessel, damit ein spaeteres DROP (#7/#11) nicht
-- an direkten Spaltennamen in diesem Trigger scheitert.

CREATE OR REPLACE FUNCTION public.booking_billing_patch(_new jsonb, _old jsonb)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SET search_path = pg_catalog, public
AS $$
DECLARE
  keys text[] := ARRAY[
    'hourly_rate_at_booking',
    'total_price',
    'platform_fee',
    'sitter_earnings'
  ];
  patch jsonb := '{}'::jsonb;
  k text;
BEGIN
  FOREACH k IN ARRAY keys LOOP
    IF _new ? k THEN
      IF _old IS NULL THEN
        patch := patch || jsonb_build_object(k, NULL);
      ELSE
        patch := patch || jsonb_build_object(k, _old -> k);
      END IF;
    END IF;
  END LOOP;
  RETURN patch;
END;
$$;

CREATE OR REPLACE FUNCTION public.booking_json_changed(_new jsonb, _old jsonb, _key text)
RETURNS boolean
LANGUAGE sql
STABLE
SET search_path = pg_catalog, public
AS $$
  SELECT _new ? _key AND (_new -> _key) IS DISTINCT FROM (_old -> _key);
$$;

-- Naechster Terminbeginn ab created_at. day_of_week: 0 = Sonntag, wie im Client.
CREATE OR REPLACE FUNCTION public.booking_slot_start(
  _created_at timestamptz,
  _day_of_week integer,
  _start_time time
) RETURNS timestamptz
LANGUAGE plpgsql
STABLE
SET search_path = pg_catalog, public
AS $$
DECLARE
  local_created timestamp;
  created_dow integer;
  delta integer;
  candidate timestamp;
  start_ts timestamptz;
BEGIN
  local_created := _created_at AT TIME ZONE 'Europe/Berlin';
  created_dow := EXTRACT(DOW FROM local_created)::integer;
  delta := (_day_of_week - created_dow + 7) % 7;
  candidate := date_trunc('day', local_created) + make_interval(days => delta) + _start_time;
  start_ts := candidate AT TIME ZONE 'Europe/Berlin';
  IF start_ts < _created_at THEN
    start_ts := (candidate + interval '7 days') AT TIME ZONE 'Europe/Berlin';
  END IF;
  RETURN start_ts;
END;
$$;

CREATE OR REPLACE FUNCTION public.booking_slot_end(
  _created_at timestamptz,
  _day_of_week integer,
  _start_time time,
  _end_time time,
  _ends_next_day boolean
) RETURNS timestamptz
LANGUAGE plpgsql
STABLE
SET search_path = pg_catalog, public
AS $$
DECLARE
  start_ts timestamptz;
  local_start timestamp;
  end_local timestamp;
BEGIN
  start_ts := public.booking_slot_start(_created_at, _day_of_week, _start_time);
  local_start := start_ts AT TIME ZONE 'Europe/Berlin';
  end_local := date_trunc('day', local_start) + _end_time;
  IF coalesce(_ends_next_day, false) OR end_local <= local_start THEN
    end_local := end_local + interval '1 day';
  END IF;
  RETURN end_local AT TIME ZONE 'Europe/Berlin';
END;
$$;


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

  -- Altes WelcomeWizard-Frontend schickt budget_boost_active = true.
  -- Nicht ablehnen: gespeicherten Wert behalten. Fehlt die Spalte spaeter,
  -- ist der Schluessel nicht im JSON und es passiert nichts.
  IF to_jsonb(NEW) ? 'budget_boost_active' THEN
    NEW := jsonb_populate_record(
      NEW,
      jsonb_build_object('budget_boost_active', to_jsonb(OLD) -> 'budget_boost_active')
    );
  END IF;

  IF NEW.id IS DISTINCT FROM OLD.id
     OR NEW.user_id IS DISTINCT FROM OLD.user_id
     OR NEW.created_at IS DISTINCT FROM OLD.created_at
     OR NEW.is_blocked IS DISTINCT FROM OLD.is_blocked
     OR NEW.is_pioneer IS DISTINCT FROM OLD.is_pioneer
     OR NEW.pioneer_status IS DISTINCT FROM OLD.pioneer_status
     OR NEW.billing_status IS DISTINCT FROM OLD.billing_status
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

    -- TODO(#7/#11): Preis-Spalten nur ueber JSON. Fehlt der Schluessel, ist die
    -- Spalte schon gedroppt; jsonb_populate_record ignoriert unbekannte Keys.
    NEW := jsonb_populate_record(NEW, public.booking_billing_patch(to_jsonb(NEW), NULL));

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

  -- TODO(#7/#11): hourly_rate_at_booking, total_price, platform_fee,
  -- sitter_earnings. Altes Frontend darf sie mitsenden; gespeicherte Werte bleiben.
  -- Schluessel, die nach einem DROP fehlen, werden uebersprungen.
  NEW := jsonb_populate_record(NEW, public.booking_billing_patch(to_jsonb(NEW), to_jsonb(OLD)));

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
       OR public.booking_json_changed(to_jsonb(NEW), to_jsonb(OLD), 'billing_type')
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

      IF NEW.status = 'no_show'::public.booking_status
         AND now() < public.booking_slot_start(OLD.created_at, OLD.day_of_week, OLD.start_time)
      THEN
        RAISE EXCEPTION 'Nicht erschienen ist erst nach Terminbeginn moeglich'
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
         AND (
           NEW.sitter_signature_confirmed_at IS NULL
           OR now() < public.booking_slot_end(
             OLD.created_at, OLD.day_of_week, OLD.start_time, OLD.end_time, OLD.ends_next_day
           )
         )
      THEN
        RAISE EXCEPTION 'Abschluss per Unterschrift ist erst nach Terminende moeglich'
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

  -- TODO(#7/#11): billing_type ebenfalls nur als JSON-Schluessel.
  IF public.booking_json_changed(to_jsonb(NEW), to_jsonb(OLD), 'billing_type') AND NOT is_parent THEN
    RAISE EXCEPTION 'Abrechnungsart kann nur von Eltern gesetzt werden'
      USING ERRCODE = 'check_violation';
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.booking_billing_patch(jsonb, jsonb) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.booking_json_changed(jsonb, jsonb, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.booking_slot_start(timestamptz, integer, time) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.booking_slot_end(timestamptz, integer, time, time, boolean) FROM PUBLIC, anon, authenticated;

INSERT INTO supabase_migrations.schema_migrations (version, name)
VALUES ('20261216000400', 'onboarding_booking_rules');

COMMIT;
