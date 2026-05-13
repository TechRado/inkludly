
-- Storage DELETE policies
CREATE POLICY "Parents can delete own billing PDFs"
  ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'billing-pdfs' AND (auth.uid())::text = (storage.foldername(name))[1]);

CREATE POLICY "Sitters can delete own documents"
  ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'sitter-documents' AND (auth.uid())::text = (storage.foldername(name))[1]);

-- Revoke column-level SELECT on sitter_profiles tax_id / address from anonymous role
-- (owner reads via authenticated; marketplace search uses get_matching_sitters RPC which doesn't return these)
REVOKE SELECT (tax_id, address) ON public.sitter_profiles FROM anon;
