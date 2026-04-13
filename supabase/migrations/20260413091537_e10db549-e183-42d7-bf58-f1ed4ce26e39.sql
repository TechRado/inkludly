
DROP POLICY "Service role can insert verifications" ON public.sitter_verifications;

CREATE POLICY "Authenticated users can insert verifications"
ON public.sitter_verifications
FOR INSERT
WITH CHECK (
  sitter_profile_id = get_own_sitter_profile_id(auth.uid())
  OR is_admin(auth.uid())
);
