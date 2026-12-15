-- Soft-cancel for billing: keep audit trail, reopen sources, no silent hard-delete.
-- Callers: src/components/SubmittedBillingsList.tsx → rpc("cancel_billing")

ALTER TABLE public.billing_history
  ADD COLUMN IF NOT EXISTS cancelled_at timestamptz,
  ADD COLUMN IF NOT EXISTS cancel_reason text;

-- Allow soft-cancel status (was: generated|submitted|paid only)
ALTER TABLE public.billing_history DROP CONSTRAINT IF EXISTS billing_history_submission_status_check;
ALTER TABLE public.billing_history
  ADD CONSTRAINT billing_history_submission_status_check
  CHECK (submission_status IN ('generated', 'submitted', 'paid', 'cancelled'));

-- Parents may no longer hard-delete billing rows / submissions
DROP POLICY IF EXISTS "Parents can delete own billing history" ON public.billing_history;
DROP POLICY IF EXISTS "Parents can delete own submissions" ON public.billing_submissions;

CREATE OR REPLACE FUNCTION public.cancel_billing(
  _billing_history_id uuid,
  _reason text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  uid uuid := auth.uid();
  hist public.billing_history%ROWTYPE;
  sub record;
  cancel_count int := 0;
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'not authenticated' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO hist
  FROM public.billing_history
  WHERE id = _billing_history_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'billing not found' USING ERRCODE = 'P0002';
  END IF;

  IF hist.parent_id <> uid AND NOT public.is_admin(uid) THEN
    RAISE EXCEPTION 'not authorized' USING ERRCODE = '42501';
  END IF;

  IF hist.cancelled_at IS NOT NULL THEN
    RETURN jsonb_build_object(
      'billing_history_id', hist.id,
      'already_cancelled', true,
      'cancelled_at', hist.cancelled_at
    );
  END IF;

  -- Re-open sources: record cancellations, then drop submissions (UNIQUE free)
  FOR sub IN
    SELECT source_type, source_id, sitter_profile_id
    FROM public.billing_submissions
    WHERE billing_history_id = hist.id
  LOOP
    INSERT INTO public.billing_cancellations (source_type, source_id, sitter_profile_id, parent_id)
    VALUES (sub.source_type, sub.source_id, sub.sitter_profile_id, hist.parent_id)
    ON CONFLICT (source_type, source_id) DO NOTHING;
    cancel_count := cancel_count + 1;
  END LOOP;

  DELETE FROM public.billing_submissions
  WHERE billing_history_id = hist.id;

  UPDATE public.billing_history
  SET
    cancelled_at = now(),
    cancel_reason = NULLIF(trim(COALESCE(_reason, '')), ''),
    submission_status = 'cancelled',
    pdf_file_path = hist.pdf_file_path
  WHERE id = hist.id;

  PERFORM public.log_audit_event(
    'delete',
    'billing',
    hist.id,
    jsonb_build_object(
      'action', 'cancel_billing',
      'entries_reopened', cancel_count,
      'total_amount', hist.total_amount,
      'reason', _reason
    )
  );

  RETURN jsonb_build_object(
    'billing_history_id', hist.id,
    'already_cancelled', false,
    'entries_reopened', cancel_count,
    'pdf_file_path', hist.pdf_file_path
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.cancel_billing(uuid, text) TO authenticated;

-- Hide cancelled rows from default parent selects via helper view optional —
-- clients should filter cancelled_at IS NULL.
