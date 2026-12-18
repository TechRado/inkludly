-- #118: Private Profiltabellen nur für das eigene Profil.
-- Vorher prüften Insert und Update nur auth.uid() = user_id. Eine Person konnte so
-- die profile_id oder sitter_profile_id eines fremden Profils belegen.
-- Nachher muss das Profil der Person gehören. Admin-Policies bleiben unverändert.

-- profiles_private
DROP POLICY IF EXISTS "Owner can insert own private profile" ON public.profiles_private;
CREATE POLICY "Owner can insert own private profile"
  ON public.profiles_private FOR INSERT TO authenticated
  WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = profiles_private.profile_id AND p.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Owner can update own private profile" ON public.profiles_private;
CREATE POLICY "Owner can update own private profile"
  ON public.profiles_private FOR UPDATE TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = profiles_private.profile_id AND p.user_id = auth.uid()
    )
  );

-- sitter_profiles_private
DROP POLICY IF EXISTS "Owner can insert own sitter private" ON public.sitter_profiles_private;
CREATE POLICY "Owner can insert own sitter private"
  ON public.sitter_profiles_private FOR INSERT TO authenticated
  WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM public.sitter_profiles sp
      JOIN public.profiles p ON p.id = sp.profile_id
      WHERE sp.id = sitter_profiles_private.sitter_profile_id AND p.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Owner can update own sitter private" ON public.sitter_profiles_private;
CREATE POLICY "Owner can update own sitter private"
  ON public.sitter_profiles_private FOR UPDATE TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM public.sitter_profiles sp
      JOIN public.profiles p ON p.id = sp.profile_id
      WHERE sp.id = sitter_profiles_private.sitter_profile_id AND p.user_id = auth.uid()
    )
  );
