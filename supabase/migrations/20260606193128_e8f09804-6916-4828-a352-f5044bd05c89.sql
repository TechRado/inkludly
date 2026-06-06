
-- Audit logs: no direct client insert; only via SECURITY DEFINER function
DROP POLICY IF EXISTS "Users can insert own audit logs" ON public.audit_logs;

CREATE OR REPLACE FUNCTION public.log_audit_event(
  _action text,
  _target_type text,
  _target_id uuid,
  _metadata jsonb DEFAULT '{}'::jsonb
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE v_user uuid := auth.uid();
BEGIN
  IF v_user IS NULL THEN RETURN; END IF;
  INSERT INTO public.audit_logs (user_id, action, target_type, target_id, metadata)
  VALUES (v_user, _action, _target_type, _target_id, COALESCE(_metadata, '{}'::jsonb));
END;
$$;
GRANT EXECUTE ON FUNCTION public.log_audit_event(text, text, uuid, jsonb) TO authenticated;

-- Beta invites: revoke anon read access
REVOKE SELECT ON public.beta_invites FROM anon;
