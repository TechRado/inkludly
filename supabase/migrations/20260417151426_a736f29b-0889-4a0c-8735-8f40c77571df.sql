CREATE TABLE public.billing_submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  billing_history_id uuid NOT NULL REFERENCES public.billing_history(id) ON DELETE CASCADE,
  source_type text NOT NULL CHECK (source_type IN ('booking', 'manual_tracking')),
  source_id uuid NOT NULL,
  sitter_profile_id uuid NOT NULL,
  hours numeric NOT NULL,
  amount numeric NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(source_type, source_id)
);

CREATE INDEX idx_billing_submissions_billing_history ON public.billing_submissions(billing_history_id);
CREATE INDEX idx_billing_submissions_source ON public.billing_submissions(source_type, source_id);
CREATE INDEX idx_billing_submissions_sitter ON public.billing_submissions(sitter_profile_id);

ALTER TABLE public.billing_submissions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Parents view own submissions"
  ON public.billing_submissions
  FOR SELECT
  USING (billing_history_id IN (SELECT id FROM public.billing_history WHERE parent_id = auth.uid()));

CREATE POLICY "Parents create own submissions"
  ON public.billing_submissions
  FOR INSERT
  WITH CHECK (billing_history_id IN (SELECT id FROM public.billing_history WHERE parent_id = auth.uid()));

CREATE POLICY "Admins view all submissions"
  ON public.billing_submissions
  FOR SELECT
  USING (public.is_admin(auth.uid()));