-- Negative Tests fuer verbotene Writes (lokale Fixture, nicht die Live-DB).
-- Erwartet die Funktionen aus 20261216000100 und 20261216000400.

CREATE OR REPLACE FUNCTION public.qk_as_user(_uid uuid)
RETURNS void
LANGUAGE plpgsql
AS $$
BEGIN
  PERFORM set_config('request.jwt.claim.role', 'authenticated', false);
  PERFORM set_config('request.jwt.claim.sub', _uid::text, false);
  PERFORM set_config(
    'request.jwt.claims',
    json_build_object('role', 'authenticated', 'sub', _uid::text)::text,
    false
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.qk_clear_jwt()
RETURNS void
LANGUAGE plpgsql
AS $$
BEGIN
  PERFORM set_config('request.jwt.claim.role', '', false);
  PERFORM set_config('request.jwt.claim.sub', '', false);
  PERFORM set_config('request.jwt.claims', '', false);
END;
$$;

CREATE OR REPLACE FUNCTION public.qk_expect_fail(_label text, _sql text)
RETURNS void
LANGUAGE plpgsql
AS $$
BEGIN
  EXECUTE _sql;
  RAISE EXCEPTION 'erwartet Fehler, lief durch: %', _label;
EXCEPTION
  WHEN check_violation THEN
    RETURN;
END;
$$;

SELECT public.qk_clear_jwt();

INSERT INTO public.profiles (id, user_id, full_name, budget_boost_active)
VALUES
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1', '11111111-1111-1111-1111-111111111111', 'Eltern', false),
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa2', '22222222-2222-2222-2222-222222222222', 'Sitter', false);

INSERT INTO public.sitter_profiles (id, profile_id)
VALUES ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb1', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa2');

-- Morgen, Termin liegt noch vor uns.
INSERT INTO public.bookings (
  id, parent_id, sitter_profile_id, day_of_week, start_time, end_time, status, created_at, total_price
)
VALUES (
  'cccccccc-cccc-cccc-cccc-ccccccccccc1',
  '11111111-1111-1111-1111-111111111111',
  'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb1',
  EXTRACT(DOW FROM ((now() AT TIME ZONE 'Europe/Berlin') + interval '1 day'))::integer,
  '09:00', '12:00', 'confirmed', now(), 40
);

-- Vor drei Wochen: Beginn und Ende liegen in der Vergangenheit.
INSERT INTO public.bookings (
  id, parent_id, sitter_profile_id, day_of_week, start_time, end_time, status, created_at
)
VALUES (
  'cccccccc-cccc-cccc-cccc-ccccccccccc2',
  '11111111-1111-1111-1111-111111111111',
  'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb1',
  EXTRACT(DOW FROM (now() AT TIME ZONE 'Europe/Berlin'))::integer,
  '00:00', '01:00', 'confirmed', now() - interval '21 days'
);

SELECT public.qk_as_user('11111111-1111-1111-1111-111111111111');

UPDATE public.profiles
SET budget_boost_active = true, wizard_completed = true
WHERE user_id = '11111111-1111-1111-1111-111111111111';

DO $$
DECLARE
  boost boolean;
BEGIN
  SELECT budget_boost_active INTO boost
  FROM public.profiles
  WHERE user_id = '11111111-1111-1111-1111-111111111111';
  IF boost IS DISTINCT FROM false THEN
    RAISE EXCEPTION 'budget_boost_active wurde uebernommen: %', boost;
  END IF;
END $$;

SELECT public.qk_clear_jwt();
UPDATE public.profiles SET is_blocked = true WHERE user_id = '11111111-1111-1111-1111-111111111111';
SELECT public.qk_as_user('11111111-1111-1111-1111-111111111111');

SELECT public.qk_expect_fail(
  'is_blocked',
  $$UPDATE public.profiles SET is_blocked = false WHERE user_id = '11111111-1111-1111-1111-111111111111'$$
);

SELECT public.qk_clear_jwt();
UPDATE public.profiles SET is_blocked = false WHERE user_id = '11111111-1111-1111-1111-111111111111';
SELECT public.qk_as_user('11111111-1111-1111-1111-111111111111');

SELECT public.qk_expect_fail(
  'completed insert',
  $$INSERT INTO public.bookings (parent_id, sitter_profile_id, day_of_week, start_time, end_time, status)
    VALUES ('11111111-1111-1111-1111-111111111111', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb1', 1, '10:00', '11:00', 'completed')$$
);

SELECT public.qk_expect_fail(
  'no_show vor beginn',
  $$UPDATE public.bookings SET status = 'no_show' WHERE id = 'cccccccc-cccc-cccc-cccc-ccccccccccc1'$$
);

UPDATE public.bookings
SET total_price = 1, hourly_rate_at_booking = 9
WHERE id = 'cccccccc-cccc-cccc-cccc-ccccccccccc1';

DO $$
DECLARE
  price numeric;
BEGIN
  SELECT total_price INTO price FROM public.bookings WHERE id = 'cccccccc-cccc-cccc-cccc-ccccccccccc1';
  IF price IS DISTINCT FROM 40 THEN
    RAISE EXCEPTION 'Preis wurde veraendert: %', price;
  END IF;
END $$;

UPDATE public.bookings SET status = 'no_show' WHERE id = 'cccccccc-cccc-cccc-cccc-ccccccccccc2';

SELECT public.qk_as_user('22222222-2222-2222-2222-222222222222');

SELECT public.qk_expect_fail(
  'is_verified',
  $$UPDATE public.sitter_profiles SET is_verified = true WHERE id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb1'$$
);

SELECT public.qk_expect_fail(
  'unterschrift vor terminende',
  $$UPDATE public.bookings
    SET status = 'completed', sitter_signature_confirmed_at = now()
    WHERE id = 'cccccccc-cccc-cccc-cccc-ccccccccccc1'$$
);

-- Frischen bestaetigten Termin in der Vergangenheit fuer den erlaubten Abschluss.
SELECT public.qk_clear_jwt();
INSERT INTO public.bookings (
  id, parent_id, sitter_profile_id, day_of_week, start_time, end_time, status, created_at
)
VALUES (
  'cccccccc-cccc-cccc-cccc-ccccccccccc3',
  '11111111-1111-1111-1111-111111111111',
  'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb1',
  EXTRACT(DOW FROM (now() AT TIME ZONE 'Europe/Berlin'))::integer,
  '00:00', '01:00', 'confirmed', now() - interval '21 days'
);

SELECT public.qk_as_user('22222222-2222-2222-2222-222222222222');
UPDATE public.bookings
SET status = 'completed', sitter_signature_confirmed_at = now()
WHERE id = 'cccccccc-cccc-cccc-cccc-ccccccccccc3';

DO $$
BEGIN
  IF (SELECT status FROM public.bookings WHERE id = 'cccccccc-cccc-cccc-cccc-ccccccccccc2') <> 'no_show' THEN
    RAISE EXCEPTION 'no_show nach Terminbeginn wurde nicht gespeichert';
  END IF;
  IF (SELECT status FROM public.bookings WHERE id = 'cccccccc-cccc-cccc-cccc-ccccccccccc3') <> 'completed' THEN
    RAISE EXCEPTION 'Abschluss nach Terminende wurde nicht gespeichert';
  END IF;
END $$;
