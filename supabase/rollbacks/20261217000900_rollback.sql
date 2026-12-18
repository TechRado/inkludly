-- Rollback für 20261217000900_private_profile_nur_eigene.sql (#118)
-- Stellt den alten Stand her (nur auth.uid() = user_id geprüft).

DROP POLICY IF EXISTS "Owner can insert own private profile" ON public.profiles_private;
CREATE POLICY "Owner can insert own private profile"
  ON public.profiles_private FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Owner can update own private profile" ON public.profiles_private;
CREATE POLICY "Owner can update own private profile"
  ON public.profiles_private FOR UPDATE TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Owner can insert own sitter private" ON public.sitter_profiles_private;
CREATE POLICY "Owner can insert own sitter private"
  ON public.sitter_profiles_private FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Owner can update own sitter private" ON public.sitter_profiles_private;
CREATE POLICY "Owner can update own sitter private"
  ON public.sitter_profiles_private FOR UPDATE TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
