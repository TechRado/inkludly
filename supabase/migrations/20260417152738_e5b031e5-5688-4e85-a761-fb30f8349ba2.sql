CREATE TABLE public.billing_cancellations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  source_type text NOT NULL CHECK (source_type IN ('booking', 'manual_tracking')),
  source_id uuid NOT NULL,
  sitter_profile_id uuid NOT NULL,
  parent_id uuid NOT NULL,
  cancelled_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(source_type, source_id)
);

CREATE INDEX idx_billing_cancellations_sitter ON public.billing_cancellations(sitter_profile_id);
CREATE INDEX idx_billing_cancellations_source ON public.billing_cancellations(source_type, source_id);

ALTER TABLE public.billing_cancellations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Parents create own cancellations"
ON public.billing_cancellations
FOR INSERT
WITH CHECK (auth.uid() = parent_id);

CREATE POLICY "Parents view own cancellations"
ON public.billing_cancellations
FOR SELECT
USING (auth.uid() = parent_id);

CREATE POLICY "Sitters view own cancellations"
ON public.billing_cancellations
FOR SELECT
USING (sitter_profile_id = public.get_own_sitter_profile_id(auth.uid()));

CREATE POLICY "Parents delete own cancellations"
ON public.billing_cancellations
FOR DELETE
USING (auth.uid() = parent_id);