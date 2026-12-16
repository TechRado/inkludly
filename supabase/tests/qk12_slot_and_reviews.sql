-- Belegt booking_slot_start fuer spaetere und wiederkehrende Buchungen
-- und dass eine Bewertung ohne Familien-Abschluss scheitert.

CREATE OR REPLACE FUNCTION public.qk_expect_one(_label text, _sql text)
RETURNS void
LANGUAGE plpgsql
AS $$
DECLARE
  n integer;
BEGIN
  EXECUTE _sql;
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 1 THEN
    RAISE EXCEPTION '%: erwartet 1 Zeile, war %', _label, n;
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.qk_expect_fail_msg(_label text, _sql text, _fragment text)
RETURNS void
LANGUAGE plpgsql
AS $$
DECLARE
  msg text;
BEGIN
  EXECUTE _sql;
  RAISE EXCEPTION 'erwartet Fehler, lief durch: %', _label;
EXCEPTION
  WHEN check_violation THEN
    GET STACKED DIAGNOSTICS msg = MESSAGE_TEXT;
    IF msg NOT LIKE '%' || _fragment || '%' THEN
      RAISE EXCEPTION '%: Meldung %, erwartet %', _label, msg, _fragment;
    END IF;
END;
$$;

DO $$
DECLARE
  tuesday timestamptz := timestamptz '2026-03-10 15:00:00+01';
  friday_evening timestamptz := timestamptz '2026-03-13 18:00:00+01';
  next_tuesday timestamptz := timestamptz '2026-03-17 12:00:00+01';
  got timestamptz;
  first_week timestamptz;
  later_week timestamptz;
BEGIN
  IF EXTRACT(DOW FROM tuesday AT TIME ZONE 'Europe/Berlin')::int <> 2 THEN
    RAISE EXCEPTION 'Fixture ist kein Dienstag: %', tuesday;
  END IF;

  got := public.booking_slot_start(tuesday, 5, time '10:00');
  IF got <> timestamptz '2026-03-13 10:00:00+01' THEN
    RAISE EXCEPTION 'Spaeterer Wochentag derselben Woche falsch: %', got;
  END IF;

  got := public.booking_slot_start(friday_evening, 5, time '10:00');
  IF got <> timestamptz '2026-03-20 10:00:00+01' THEN
    RAISE EXCEPTION 'Slot am Erstellungstag schon vorbei, falsch: %', got;
  END IF;

  first_week := public.booking_slot_start(tuesday, 5, time '10:00');
  later_week := public.booking_slot_start(next_tuesday, 5, time '10:00');
  IF later_week <> timestamptz '2026-03-20 10:00:00+01' THEN
    RAISE EXCEPTION 'Wiederkehrende spaetere Buchung falsch: %', later_week;
  END IF;
  IF later_week = first_week THEN
    RAISE EXCEPTION 'Wiederkehrende Buchung faellt auf die erste Woche';
  END IF;

  -- Sommerzeit 2026: 29.03. 02:00 CET -> 03:00 CEST. Slot Sonntag 10:00 bleibt 10:00 Ortszeit.
  IF EXTRACT(DOW FROM timestamptz '2026-03-28 15:00:00+01' AT TIME ZONE 'Europe/Berlin')::int <> 6 THEN
    RAISE EXCEPTION 'Sommer-Fixture ist kein Samstag';
  END IF;
  got := public.booking_slot_start(timestamptz '2026-03-28 15:00:00+01', 0, time '10:00');
  IF got <> timestamptz '2026-03-29 10:00:00+02' THEN
    RAISE EXCEPTION 'Sommerzeit falsch: %', got;
  END IF;

  -- Winterzeit 2026: 25.10. 03:00 CEST -> 02:00 CET. Slot Sonntag 10:00 bleibt 10:00 Ortszeit.
  IF EXTRACT(DOW FROM timestamptz '2026-10-24 15:00:00+02' AT TIME ZONE 'Europe/Berlin')::int <> 6 THEN
    RAISE EXCEPTION 'Winter-Fixture ist kein Samstag';
  END IF;
  got := public.booking_slot_start(timestamptz '2026-10-24 15:00:00+02', 0, time '10:00');
  IF got <> timestamptz '2026-10-25 10:00:00+01' THEN
    RAISE EXCEPTION 'Winterzeit falsch: %', got;
  END IF;
END $$;

SELECT public.qk_clear_jwt();
INSERT INTO public.bookings (
  id, parent_id, sitter_profile_id, day_of_week, start_time, end_time, status,
  parent_confirmed_at, sitter_confirmed_at, created_at
) VALUES (
  'cccccccc-cccc-cccc-cccc-ccccccccccc8',
  '11111111-1111-1111-1111-111111111111',
  'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb1',
  5, '10:00', '12:00', 'completed',
  now(), now(), now() - interval '30 days'
);

SELECT public.qk_as_user('11111111-1111-1111-1111-111111111111');
SELECT public.qk_expect_fail(
  'review ohne familien-abschluss',
  $$INSERT INTO public.reviews (booking_id, parent_id, sitter_profile_id, rating)
    VALUES ('cccccccc-cccc-cccc-cccc-ccccccccccc8', '11111111-1111-1111-1111-111111111111', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb1', 5)$$
);

SELECT public.qk_expect_one(
  'familie bestaetigt abschluss auf ccc8',
  $$UPDATE public.bookings SET parent_completion_confirmed_at = now()
    WHERE id = 'cccccccc-cccc-cccc-cccc-ccccccccccc8'$$
);

SELECT public.qk_expect_one(
  'review auf ccc8',
  $$INSERT INTO public.reviews (booking_id, parent_id, sitter_profile_id, rating)
    VALUES ('cccccccc-cccc-cccc-cccc-ccccccccccc8', '11111111-1111-1111-1111-111111111111', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb1', 5)$$
);

SELECT public.qk_as_user('22222222-2222-2222-2222-222222222222');
SELECT public.qk_expect_fail_msg(
  'sitter setzt familien-abschluss auf ccc8',
  $$UPDATE public.bookings SET parent_completion_confirmed_at = now()
    WHERE id = 'cccccccc-cccc-cccc-cccc-ccccccccccc8'$$,
  'Fachkraefte duerfen Eltern-Felder nicht aendern'
);

-- Fehlende Unterschrift hat einen eigenen Code, auch wenn das Terminende schon vorbei ist.
SELECT public.qk_clear_jwt();
INSERT INTO public.bookings (
  id, parent_id, sitter_profile_id, day_of_week, start_time, end_time, status, created_at
) VALUES (
  'cccccccc-cccc-cccc-cccc-ccccccccccc7',
  '11111111-1111-1111-1111-111111111111',
  'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb1',
  5, '10:00', '12:00', 'confirmed',
  now() - interval '30 days'
);
SELECT public.qk_as_user('22222222-2222-2222-2222-222222222222');
SELECT public.qk_expect_fail_msg(
  'abschluss ohne unterschrift',
  $$UPDATE public.bookings SET status = 'completed'
    WHERE id = 'cccccccc-cccc-cccc-cccc-ccccccccccc7'$$,
  'INKLUDLY_SIGNATURE_MISSING'
);

-- Sitter schliesst allein ab, beide Seiten bestaetigen die Zeiten,
-- die Familie bestaetigt den Abschluss, danach ist die Bewertung moeglich.
-- Die DB verlangt weiter alle drei Zeitstempel.
SELECT public.qk_clear_jwt();
INSERT INTO public.bookings (
  id, parent_id, sitter_profile_id, day_of_week, start_time, end_time, status, created_at
) VALUES (
  'cccccccc-cccc-cccc-cccc-ccccccccccc9',
  '11111111-1111-1111-1111-111111111111',
  'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb1',
  5, '10:00', '12:00', 'confirmed',
  now() - interval '30 days'
);

SELECT public.qk_as_user('22222222-2222-2222-2222-222222222222');
DO $$
DECLARE
  n integer;
BEGIN
  UPDATE public.bookings
  SET status = 'completed', sitter_signature_confirmed_at = now()
  WHERE id = 'cccccccc-cccc-cccc-cccc-ccccccccccc9';
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 1 THEN
    RAISE EXCEPTION 'Sitter-Abschluss: erwartet 1 Zeile, war %', n;
  END IF;
END $$;

SELECT public.qk_as_user('11111111-1111-1111-1111-111111111111');
SELECT public.qk_expect_fail(
  'review direkt nach sitter-abschluss',
  $$INSERT INTO public.reviews (booking_id, parent_id, sitter_profile_id, rating)
    VALUES ('cccccccc-cccc-cccc-cccc-ccccccccccc9', '11111111-1111-1111-1111-111111111111', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb1', 5)$$
);

UPDATE public.bookings
SET parent_confirmed_at = now()
WHERE id = 'cccccccc-cccc-cccc-cccc-ccccccccccc9';

SELECT public.qk_as_user('22222222-2222-2222-2222-222222222222');
UPDATE public.bookings
SET sitter_confirmed_at = now()
WHERE id = 'cccccccc-cccc-cccc-cccc-ccccccccccc9';

SELECT public.qk_as_user('11111111-1111-1111-1111-111111111111');
SELECT public.qk_expect_fail(
  'review vor abschluss-bestaetigung der familie',
  $$INSERT INTO public.reviews (booking_id, parent_id, sitter_profile_id, rating)
    VALUES ('cccccccc-cccc-cccc-cccc-ccccccccccc9', '11111111-1111-1111-1111-111111111111', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb1', 5)$$
);

UPDATE public.bookings
SET parent_completion_confirmed_at = now()
WHERE id = 'cccccccc-cccc-cccc-cccc-ccccccccccc9';

INSERT INTO public.reviews (booking_id, parent_id, sitter_profile_id, rating)
VALUES (
  'cccccccc-cccc-cccc-cccc-ccccccccccc9',
  '11111111-1111-1111-1111-111111111111',
  'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb1',
  5
);
