CREATE POLICY "Parents with bookings can view sitter billing data"
ON public.sitter_profiles_private
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.bookings b
    WHERE b.sitter_profile_id = sitter_profiles_private.sitter_profile_id
      AND b.parent_id = auth.uid()
  )
  OR EXISTS (
    SELECT 1 FROM public.manual_trackings m
    WHERE m.sitter_profile_id = sitter_profiles_private.sitter_profile_id
      AND m.parent_id = auth.uid()
  )
);