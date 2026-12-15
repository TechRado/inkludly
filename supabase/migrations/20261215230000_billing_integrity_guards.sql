-- ============================================================
-- Billing integrity & privacy guards
-- 1) bookings / manual_trackings: column + handshake triggers
-- 2) get_sitter_billing_info: only confirmed/completed sessions
-- 3) submit_billing: atomic insert with server-side amounts
-- ============================================================
-- Callers (after this migration is applied):
--   src/components/CreateBillingDialog.tsx → rpc("submit_billing")
--   src/components/CreateBillingDialog.tsx:325 → rpc("get_sitter_billing_info")
--   UPDATE public.bookings / public.manual_trackings → BEFORE UPDATE triggers
-- No prior migration named *billing*integrity* / *guard* exists.
-- User instruction: "Okay, mach bitte, die nächsten Action Points, die jetzt am wichtigsten sind, die dir auffallen, und setz sie als Codebase auch um, bitte."

-- ── Helper: clock-time duration in hours ─────────────────────
CREATE OR REPLACE FUNCTION public.diff_hours_clock(
  _start time,
  _end time,
  _ends_next_day boolean DEFAULT false
)
RETURNS numeric
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT GREATEST(
    0,
    (
      EXTRACT(EPOCH FROM (_end - _start))
      + CASE WHEN _ends_next_day THEN 86400 ELSE 0 END
    ) / 3600.0
  )::numeric;
$$;

-- ============================================================
-- 1a) Guard booking updates
-- ============================================================
CREATE OR REPLACE FUNCTION public.guard_booking_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  uid uuid := auth.uid();
  is_parent boolean;
  is_sitter boolean;
  requested_status public.booking_status;
BEGIN
  -- No JWT / service role / admin: allow (Edge Functions, migrations, admin tools)
  IF uid IS NULL OR public.is_admin(uid) THEN
    RETURN NEW;
  END IF;

  is_parent := (uid = OLD.parent_id);
  is_sitter := (public.get_own_sitter_profile_id(uid) IS NOT DISTINCT FROM OLD.sitter_profile_id);

  IF NOT is_parent AND NOT is_sitter THEN
    RAISE EXCEPTION 'not authorized to update this booking'
      USING ERRCODE = '42501';
  END IF;

  -- Identity + scheduled slot + money fields are immutable after insert
  IF NEW.parent_id IS DISTINCT FROM OLD.parent_id
     OR NEW.sitter_profile_id IS DISTINCT FROM OLD.sitter_profile_id
     OR NEW.day_of_week IS DISTINCT FROM OLD.day_of_week
     OR NEW.start_time IS DISTINCT FROM OLD.start_time
     OR NEW.end_time IS DISTINCT FROM OLD.end_time
     OR NEW.ends_next_day IS DISTINCT FROM OLD.ends_next_day
     OR NEW.hourly_rate_at_booking IS DISTINCT FROM OLD.hourly_rate_at_booking
     OR NEW.sitter_earnings IS DISTINCT FROM OLD.sitter_earnings
     OR NEW.total_price IS DISTINCT FROM OLD.total_price
     OR NEW.platform_fee IS DISTINCT FROM OLD.platform_fee
  THEN
    RAISE EXCEPTION 'booking core fields are immutable'
      USING ERRCODE = '42501';
  END IF;

  requested_status := NEW.status;

  -- Parents cannot write sitter-owned columns
  IF is_parent AND NOT is_sitter THEN
    IF NEW.sitter_started_at IS DISTINCT FROM OLD.sitter_started_at
       OR NEW.sitter_ended_at IS DISTINCT FROM OLD.sitter_ended_at
       OR NEW.sitter_confirmed_at IS DISTINCT FROM OLD.sitter_confirmed_at
       OR NEW.sitter_signature_confirmed_at IS DISTINCT FROM OLD.sitter_signature_confirmed_at
       OR NEW.response_note IS DISTINCT FROM OLD.response_note
    THEN
      RAISE EXCEPTION 'parents cannot modify sitter-owned booking fields'
        USING ERRCODE = '42501';
    END IF;

    IF OLD.parent_started_at IS NOT NULL
       AND NEW.parent_started_at IS DISTINCT FROM OLD.parent_started_at THEN
      RAISE EXCEPTION 'parent_started_at already set';
    END IF;
    IF OLD.parent_ended_at IS NOT NULL
       AND NEW.parent_ended_at IS DISTINCT FROM OLD.parent_ended_at THEN
      RAISE EXCEPTION 'parent_ended_at already set';
    END IF;
    IF OLD.parent_confirmed_at IS NOT NULL
       AND NEW.parent_confirmed_at IS DISTINCT FROM OLD.parent_confirmed_at THEN
      RAISE EXCEPTION 'parent_confirmed_at already set';
    END IF;

    -- Ignore client attempts to set session timestamps / dual-confirm statuses
    NEW.actual_start := OLD.actual_start;
    NEW.actual_end := OLD.actual_end;
    NEW.status := OLD.status;

    IF requested_status IS DISTINCT FROM OLD.status THEN
      IF (OLD.status = 'pending' AND requested_status = 'cancelled')
         OR (OLD.status = 'confirmed' AND requested_status IN ('cancelled', 'no_show')) THEN
        NEW.status := requested_status;
      END IF;
      -- active/completed are applied only by the handshake below
    END IF;
  END IF;

  -- Sitters cannot write parent-owned columns
  IF is_sitter AND NOT is_parent THEN
    IF NEW.parent_started_at IS DISTINCT FROM OLD.parent_started_at
       OR NEW.parent_ended_at IS DISTINCT FROM OLD.parent_ended_at
       OR NEW.parent_confirmed_at IS DISTINCT FROM OLD.parent_confirmed_at
       OR NEW.billing_type IS DISTINCT FROM OLD.billing_type
    THEN
      RAISE EXCEPTION 'sitters cannot modify parent-owned booking fields'
        USING ERRCODE = '42501';
    END IF;

    IF OLD.sitter_started_at IS NOT NULL
       AND NEW.sitter_started_at IS DISTINCT FROM OLD.sitter_started_at THEN
      RAISE EXCEPTION 'sitter_started_at already set';
    END IF;
    IF OLD.sitter_ended_at IS NOT NULL
       AND NEW.sitter_ended_at IS DISTINCT FROM OLD.sitter_ended_at THEN
      RAISE EXCEPTION 'sitter_ended_at already set';
    END IF;
    IF OLD.sitter_confirmed_at IS NOT NULL
       AND NEW.sitter_confirmed_at IS DISTINCT FROM OLD.sitter_confirmed_at THEN
      RAISE EXCEPTION 'sitter_confirmed_at already set';
    END IF;
    IF OLD.sitter_signature_confirmed_at IS NOT NULL
       AND NEW.sitter_signature_confirmed_at IS DISTINCT FROM OLD.sitter_signature_confirmed_at THEN
      RAISE EXCEPTION 'sitter_signature_confirmed_at already set';
    END IF;

    NEW.actual_start := OLD.actual_start;
    NEW.actual_end := OLD.actual_end;
    NEW.status := OLD.status;

    IF requested_status IS DISTINCT FROM OLD.status THEN
      IF (OLD.status = 'pending' AND requested_status IN ('confirmed', 'rejected'))
         OR (OLD.status = 'confirmed' AND requested_status = 'cancelled') THEN
        NEW.status := requested_status;
      END IF;
    END IF;
  END IF;

  -- Dual-control handshake (authoritative)
  IF NEW.status NOT IN ('cancelled', 'rejected', 'no_show') THEN
    IF NEW.parent_started_at IS NOT NULL
       AND NEW.sitter_started_at IS NOT NULL
       AND OLD.status IN ('confirmed', 'active') THEN
      NEW.status := 'active';
      IF NEW.actual_start IS NULL THEN
        NEW.actual_start := now();
      END IF;
    END IF;

    IF NEW.parent_ended_at IS NOT NULL
       AND NEW.sitter_ended_at IS NOT NULL
       AND (OLD.status IN ('active', 'completed') OR NEW.status = 'active') THEN
      NEW.status := 'completed';
      IF NEW.actual_end IS NULL THEN
        NEW.actual_end := now();
      END IF;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_booking_update ON public.bookings;
CREATE TRIGGER trg_guard_booking_update
  BEFORE UPDATE ON public.bookings
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_booking_update();

-- ============================================================
-- 1b) Guard manual_trackings updates
-- ============================================================
CREATE OR REPLACE FUNCTION public.guard_manual_tracking_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  uid uuid := auth.uid();
  is_parent boolean;
  is_sitter boolean;
  requested_status text;
BEGIN
  IF uid IS NULL OR public.is_admin(uid) THEN
    RETURN NEW;
  END IF;

  is_parent := (uid = OLD.parent_id);
  is_sitter := (public.get_own_sitter_profile_id(uid) IS NOT DISTINCT FROM OLD.sitter_profile_id);

  IF NOT is_parent AND NOT is_sitter THEN
    RAISE EXCEPTION 'not authorized to update this tracking'
      USING ERRCODE = '42501';
  END IF;

  -- Core schedule fields immutable once created
  IF NEW.parent_id IS DISTINCT FROM OLD.parent_id
     OR NEW.sitter_profile_id IS DISTINCT FROM OLD.sitter_profile_id
     OR NEW.created_by IS DISTINCT FROM OLD.created_by
     OR NEW.date IS DISTINCT FROM OLD.date
     OR NEW.start_time IS DISTINCT FROM OLD.start_time
     OR NEW.end_time IS DISTINCT FROM OLD.end_time
     OR NEW.ends_next_day IS DISTINCT FROM OLD.ends_next_day
  THEN
    RAISE EXCEPTION 'manual tracking core fields are immutable'
      USING ERRCODE = '42501';
  END IF;

  requested_status := NEW.status;

  IF is_parent AND NOT is_sitter THEN
    IF NEW.sitter_confirmed_at IS DISTINCT FROM OLD.sitter_confirmed_at THEN
      RAISE EXCEPTION 'parents cannot modify sitter_confirmed_at'
        USING ERRCODE = '42501';
    END IF;
    IF OLD.parent_confirmed_at IS NOT NULL
       AND NEW.parent_confirmed_at IS DISTINCT FROM OLD.parent_confirmed_at THEN
      RAISE EXCEPTION 'parent_confirmed_at already set';
    END IF;
    NEW.status := OLD.status;
    NEW.confirmed_at := OLD.confirmed_at;
    IF requested_status = 'rejected' AND OLD.status IN ('pending', 'confirmed') THEN
      NEW.status := 'rejected';
    END IF;
  END IF;

  IF is_sitter AND NOT is_parent THEN
    IF NEW.parent_confirmed_at IS DISTINCT FROM OLD.parent_confirmed_at THEN
      RAISE EXCEPTION 'sitters cannot modify parent_confirmed_at'
        USING ERRCODE = '42501';
    END IF;
    IF OLD.sitter_confirmed_at IS NOT NULL
       AND NEW.sitter_confirmed_at IS DISTINCT FROM OLD.sitter_confirmed_at THEN
      RAISE EXCEPTION 'sitter_confirmed_at already set';
    END IF;
    NEW.status := OLD.status;
    NEW.confirmed_at := OLD.confirmed_at;
    IF requested_status = 'rejected' AND OLD.status IN ('pending', 'confirmed') THEN
      NEW.status := 'rejected';
    END IF;
  END IF;

  -- Dual confirmation → confirmed
  IF NEW.parent_confirmed_at IS NOT NULL
     AND NEW.sitter_confirmed_at IS NOT NULL
     AND NEW.status <> 'rejected' THEN
    NEW.status := 'confirmed';
    IF NEW.confirmed_at IS NULL THEN
      NEW.confirmed_at := now();
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_manual_tracking_update ON public.manual_trackings;
CREATE TRIGGER trg_guard_manual_tracking_update
  BEFORE UPDATE ON public.manual_trackings
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_manual_tracking_update();

-- ============================================================
-- 2) Restrict sitter billing PII to real, confirmed sessions
-- ============================================================
CREATE OR REPLACE FUNCTION public.get_sitter_billing_info(_sitter_profile_ids uuid[])
RETURNS TABLE (
  sitter_profile_id uuid,
  street text,
  house_number text,
  postal_code text,
  city text,
  address text,
  tax_id text,
  qualification_category text,
  qualification_description text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    spp.sitter_profile_id,
    spp.street,
    spp.house_number,
    spp.postal_code,
    spp.city,
    spp.address,
    spp.tax_id,
    spp.qualification_category,
    spp.qualification_description
  FROM public.sitter_profiles_private spp
  WHERE spp.sitter_profile_id = ANY(_sitter_profile_ids)
    AND (
      EXISTS (
        SELECT 1
        FROM public.bookings b
        WHERE b.sitter_profile_id = spp.sitter_profile_id
          AND b.parent_id = auth.uid()
          AND b.status IN ('completed', 'submitted')
          AND b.parent_confirmed_at IS NOT NULL
          AND b.sitter_confirmed_at IS NOT NULL
      )
      OR EXISTS (
        SELECT 1
        FROM public.manual_trackings m
        WHERE m.sitter_profile_id = spp.sitter_profile_id
          AND m.parent_id = auth.uid()
          AND m.status = 'confirmed'
          AND m.parent_confirmed_at IS NOT NULL
          AND m.sitter_confirmed_at IS NOT NULL
      )
    );
$$;

-- ============================================================
-- 3) Atomic submit_billing with server-computed amounts
-- ============================================================
-- Payload shape (synthetic):
--   _child_id: "11111111-1111-1111-1111-111111111111"
--   _health_insurance: "AOK"
--   _entries: [{"source_type":"booking","source_id":"22222222-2222-2222-2222-222222222222"}]
-- Dates returned as YYYY-MM-DD (Europe/Berlin for actual_start).
CREATE OR REPLACE FUNCTION public.submit_billing(
  _child_id uuid,
  _health_insurance text,
  _entries jsonb
)
RETURNS TABLE (
  billing_history_id uuid,
  total_amount numeric,
  booking_count integer,
  period_start date,
  period_end date,
  computed_entries jsonb
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  uid uuid := auth.uid();
  entry jsonb;
  src_type text;
  src_id uuid;
  v_hours numeric;
  v_amount numeric;
  v_sitter uuid;
  v_date date;
  v_start text;
  v_end text;
  v_ends_next boolean;
  computed jsonb := '[]'::jsonb;
  sum_amount numeric := 0;
  min_date date;
  max_date date;
  hist_id uuid;
  bk record;
  mt record;
  rate numeric;
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'not authenticated' USING ERRCODE = '42501';
  END IF;

  IF _entries IS NULL OR jsonb_typeof(_entries) <> 'array' OR jsonb_array_length(_entries) = 0 THEN
    RAISE EXCEPTION 'entries required';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.children c
    WHERE c.id = _child_id AND c.parent_id = uid
  ) THEN
    RAISE EXCEPTION 'child not found or not owned' USING ERRCODE = '42501';
  END IF;

  FOR entry IN SELECT * FROM jsonb_array_elements(_entries)
  LOOP
    src_type := entry->>'source_type';
    src_id := (entry->>'source_id')::uuid;

    IF src_type IS NULL OR src_id IS NULL THEN
      RAISE EXCEPTION 'invalid entry payload';
    END IF;

    IF EXISTS (
      SELECT 1 FROM public.billing_submissions bs
      WHERE bs.source_type = src_type AND bs.source_id = src_id
    ) THEN
      RAISE EXCEPTION 'entry already submitted: %:%', src_type, src_id
        USING ERRCODE = '23505';
    END IF;

    IF src_type = 'booking' THEN
      SELECT * INTO bk
      FROM public.bookings b
      WHERE b.id = src_id AND b.parent_id = uid
      FOR UPDATE;

      IF NOT FOUND THEN
        RAISE EXCEPTION 'booking not found: %', src_id USING ERRCODE = '42501';
      END IF;

      IF bk.status NOT IN ('completed', 'submitted') THEN
        RAISE EXCEPTION 'booking not completed: %', src_id;
      END IF;
      IF bk.parent_confirmed_at IS NULL OR bk.sitter_confirmed_at IS NULL THEN
        RAISE EXCEPTION 'booking not dual-confirmed: %', src_id;
      END IF;

      v_sitter := bk.sitter_profile_id;
      v_ends_next := COALESCE(bk.ends_next_day, false);

      IF bk.actual_start IS NOT NULL AND bk.actual_end IS NOT NULL THEN
        v_date := (bk.actual_start AT TIME ZONE 'Europe/Berlin')::date;
        v_start := to_char(bk.actual_start AT TIME ZONE 'Europe/Berlin', 'HH24:MI');
        v_end := to_char(bk.actual_end AT TIME ZONE 'Europe/Berlin', 'HH24:MI');
        v_hours := GREATEST(
          0,
          EXTRACT(EPOCH FROM (bk.actual_end - bk.actual_start)) / 3600.0
        )::numeric;
        v_ends_next := (
          (bk.actual_end AT TIME ZONE 'Europe/Berlin')::date
          > (bk.actual_start AT TIME ZONE 'Europe/Berlin')::date
        );
      ELSE
        v_date := (bk.created_at AT TIME ZONE 'Europe/Berlin')::date;
        v_start := to_char(bk.start_time, 'HH24:MI');
        v_end := to_char(bk.end_time, 'HH24:MI');
        v_hours := public.diff_hours_clock(bk.start_time, bk.end_time, v_ends_next);
      END IF;

      rate := COALESCE(bk.hourly_rate_at_booking, 0);
      IF rate = 0 THEN
        SELECT COALESCE(sp.hourly_rate, 0) INTO rate
        FROM public.sitter_profiles sp
        WHERE sp.id = v_sitter;
      END IF;

      v_amount := COALESCE(bk.sitter_earnings, round(v_hours * rate, 2));

    ELSIF src_type = 'manual_tracking' THEN
      SELECT * INTO mt
      FROM public.manual_trackings m
      WHERE m.id = src_id AND m.parent_id = uid
      FOR UPDATE;

      IF NOT FOUND THEN
        RAISE EXCEPTION 'tracking not found: %', src_id USING ERRCODE = '42501';
      END IF;

      IF mt.status <> 'confirmed'
         OR mt.parent_confirmed_at IS NULL
         OR mt.sitter_confirmed_at IS NULL THEN
        RAISE EXCEPTION 'tracking not dual-confirmed: %', src_id;
      END IF;

      v_sitter := mt.sitter_profile_id;
      v_date := mt.date;
      v_start := to_char(mt.start_time, 'HH24:MI');
      v_end := to_char(mt.end_time, 'HH24:MI');
      v_ends_next := COALESCE(mt.ends_next_day, false);
      v_hours := public.diff_hours_clock(mt.start_time, mt.end_time, v_ends_next);

      SELECT COALESCE(sp.hourly_rate, 0) INTO rate
      FROM public.sitter_profiles sp
      WHERE sp.id = v_sitter;

      v_amount := round(v_hours * rate, 2);
    ELSE
      RAISE EXCEPTION 'unknown source_type: %', src_type;
    END IF;

    computed := computed || jsonb_build_array(jsonb_build_object(
      'source_type', src_type,
      'source_id', src_id,
      'sitter_profile_id', v_sitter,
      'date', v_date,
      'start_time', v_start,
      'end_time', v_end,
      'ends_next_day', v_ends_next,
      'hours', round(v_hours, 4),
      'amount', round(v_amount, 2)
    ));

    sum_amount := sum_amount + round(v_amount, 2);
    min_date := LEAST(min_date, v_date);
    max_date := GREATEST(max_date, v_date);
  END LOOP;

  INSERT INTO public.billing_history (
    parent_id,
    child_id,
    health_insurance,
    total_amount,
    booking_count,
    period_start,
    period_end,
    pdf_file_path
  ) VALUES (
    uid,
    _child_id,
    COALESCE(NULLIF(trim(_health_insurance), ''), '[Krankenkasse]'),
    sum_amount,
    jsonb_array_length(computed),
    min_date,
    max_date,
    NULL
  )
  RETURNING id INTO hist_id;

  INSERT INTO public.billing_submissions (
    billing_history_id,
    source_type,
    source_id,
    sitter_profile_id,
    hours,
    amount
  )
  SELECT
    hist_id,
    e->>'source_type',
    (e->>'source_id')::uuid,
    (e->>'sitter_profile_id')::uuid,
    (e->>'hours')::numeric,
    (e->>'amount')::numeric
  FROM jsonb_array_elements(computed) AS e;

  DELETE FROM public.billing_cancellations bc
  WHERE EXISTS (
    SELECT 1
    FROM jsonb_array_elements(computed) AS e
    WHERE bc.source_type = e->>'source_type'
      AND bc.source_id = (e->>'source_id')::uuid
  );

  billing_history_id := hist_id;
  total_amount := sum_amount;
  booking_count := jsonb_array_length(computed);
  period_start := min_date;
  period_end := max_date;
  computed_entries := computed;
  RETURN NEXT;
END;
$$;

GRANT EXECUTE ON FUNCTION public.submit_billing(uuid, text, jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.diff_hours_clock(time, time, boolean) TO authenticated;
