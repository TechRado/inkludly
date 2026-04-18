CREATE TABLE public.confirmation_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  full_name text NOT NULL,
  document_type text NOT NULL,
  confirmed_at timestamptz NOT NULL DEFAULT now(),
  ip_address text,
  app_version text NOT NULL DEFAULT 'unknown'
);

ALTER TABLE public.confirmation_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can insert own confirmation logs"
  ON public.confirmation_logs
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can view own confirmation logs"
  ON public.confirmation_logs
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id OR is_admin(auth.uid()));

CREATE INDEX idx_confirmation_logs_user_id ON public.confirmation_logs(user_id);
CREATE INDEX idx_confirmation_logs_confirmed_at ON public.confirmation_logs(confirmed_at DESC);