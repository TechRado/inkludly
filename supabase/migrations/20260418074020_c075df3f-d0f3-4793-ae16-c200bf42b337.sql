-- Audit Log Tabelle (DSGVO Art. 5 Abs. 2 Rechenschaftspflicht)
CREATE TABLE public.audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  timestamp timestamptz NOT NULL DEFAULT now(),
  user_id uuid NOT NULL,
  action text NOT NULL,
  target_type text NOT NULL,
  target_id uuid,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb
);

CREATE INDEX idx_audit_logs_user_id ON public.audit_logs(user_id);
CREATE INDEX idx_audit_logs_timestamp ON public.audit_logs(timestamp DESC);
CREATE INDEX idx_audit_logs_action ON public.audit_logs(action);

ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- Users see their own logs, admins see all
CREATE POLICY "Users can view own audit logs"
ON public.audit_logs
FOR SELECT
TO authenticated
USING (auth.uid() = user_id OR public.is_admin(auth.uid()));

-- Users can only insert their own logs
CREATE POLICY "Users can insert own audit logs"
ON public.audit_logs
FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id);

-- No update / delete (audit logs are immutable)

-- Verifizierungs-Status für Sitter (3-stufig)
ALTER TABLE public.sitter_profiles
  ADD COLUMN verification_status text NOT NULL DEFAULT 'pending'
  CHECK (verification_status IN ('pending','ai_pre_verified','manual_approved'));

-- Bestehende verifizierte Sitter migrieren: is_verified=true => manual_approved
UPDATE public.sitter_profiles
SET verification_status = 'manual_approved'
WHERE is_verified = true;