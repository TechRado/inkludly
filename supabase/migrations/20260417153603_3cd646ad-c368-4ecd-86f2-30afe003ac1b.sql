ALTER TABLE public.billing_history 
  ADD COLUMN submission_status text NOT NULL DEFAULT 'generated' 
  CHECK (submission_status IN ('generated', 'submitted', 'paid'));

ALTER TABLE public.billing_history 
  ADD COLUMN paid_at timestamptz;