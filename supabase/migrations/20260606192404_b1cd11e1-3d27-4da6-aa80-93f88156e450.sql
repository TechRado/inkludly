
-- Beta invite codes for limited tester access
CREATE TABLE public.beta_invites (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  max_uses INTEGER NOT NULL DEFAULT 1,
  used_count INTEGER NOT NULL DEFAULT 0,
  note TEXT,
  created_by UUID,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  expires_at TIMESTAMP WITH TIME ZONE,
  is_active BOOLEAN NOT NULL DEFAULT true
);

CREATE TABLE public.beta_invite_redemptions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  invite_id UUID NOT NULL REFERENCES public.beta_invites(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  email TEXT,
  redeemed_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(user_id)
);

GRANT SELECT ON public.beta_invites TO anon, authenticated;
GRANT ALL ON public.beta_invites TO service_role;
GRANT SELECT, INSERT ON public.beta_invite_redemptions TO authenticated;
GRANT ALL ON public.beta_invite_redemptions TO service_role;

ALTER TABLE public.beta_invites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.beta_invite_redemptions ENABLE ROW LEVEL SECURITY;

-- Anyone (also during signup) may check if a code exists/is valid via the function;
-- direct SELECT on invites is allowed for admins only (note: validate function is SECURITY DEFINER).
CREATE POLICY "Admins manage invites" ON public.beta_invites
  FOR ALL TO authenticated
  USING (public.is_admin(auth.uid()))
  WITH CHECK (public.is_admin(auth.uid()));

CREATE POLICY "Admins view redemptions" ON public.beta_invite_redemptions
  FOR SELECT TO authenticated
  USING (public.is_admin(auth.uid()) OR user_id = auth.uid());

-- Validate a code without consuming it (used pre-signup)
CREATE OR REPLACE FUNCTION public.validate_beta_code(_code TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.beta_invites
    WHERE UPPER(TRIM(code)) = UPPER(TRIM(_code))
      AND is_active = true
      AND used_count < max_uses
      AND (expires_at IS NULL OR expires_at > now())
  );
$$;

-- Atomically redeem a code for the current authenticated user
CREATE OR REPLACE FUNCTION public.redeem_beta_code(_code TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_invite_id UUID;
  v_user UUID := auth.uid();
  v_email TEXT;
BEGIN
  IF v_user IS NULL THEN
    RAISE EXCEPTION 'not authenticated';
  END IF;

  -- Already redeemed? -> ok, idempotent
  IF EXISTS (SELECT 1 FROM public.beta_invite_redemptions WHERE user_id = v_user) THEN
    RETURN true;
  END IF;

  SELECT id INTO v_invite_id
  FROM public.beta_invites
  WHERE UPPER(TRIM(code)) = UPPER(TRIM(_code))
    AND is_active = true
    AND used_count < max_uses
    AND (expires_at IS NULL OR expires_at > now())
  FOR UPDATE;

  IF v_invite_id IS NULL THEN
    RAISE EXCEPTION 'invalid_or_used_code';
  END IF;

  SELECT email INTO v_email FROM auth.users WHERE id = v_user;

  INSERT INTO public.beta_invite_redemptions (invite_id, user_id, email)
  VALUES (v_invite_id, v_user, v_email);

  UPDATE public.beta_invites SET used_count = used_count + 1 WHERE id = v_invite_id;
  RETURN true;
END;
$$;

GRANT EXECUTE ON FUNCTION public.validate_beta_code(TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.redeem_beta_code(TEXT) TO authenticated;

-- Seed 50 codes (BETA-XXXX, 1 use each)
INSERT INTO public.beta_invites (code, max_uses, note)
SELECT
  'BETA-' || UPPER(substr(md5(random()::text || g::text), 1, 5)),
  1,
  'Initial seed'
FROM generate_series(1, 50) g;
