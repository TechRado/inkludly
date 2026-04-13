CREATE POLICY "Sitters can delete own docs"
ON public.sitter_documents FOR DELETE
USING (sitter_profile_id = get_own_sitter_profile_id(auth.uid()));