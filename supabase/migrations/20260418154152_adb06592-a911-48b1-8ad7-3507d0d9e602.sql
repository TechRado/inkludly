
-- Add pdf_file_path to confirmation_logs so generated antrag PDFs can be re-downloaded later
ALTER TABLE public.confirmation_logs
ADD COLUMN IF NOT EXISTS pdf_file_path text;

-- Allow users to update the pdf_file_path of their own confirmation logs (only this column can be filled later)
DROP POLICY IF EXISTS "Users can update own confirmation pdf path" ON public.confirmation_logs;
CREATE POLICY "Users can update own confirmation pdf path"
ON public.confirmation_logs
FOR UPDATE
TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

-- Storage policy: parents can update their own billing PDFs (e.g. to re-upload via upsert)
DROP POLICY IF EXISTS "Parents can update own billing PDFs" ON storage.objects;
CREATE POLICY "Parents can update own billing PDFs"
ON storage.objects FOR UPDATE
TO authenticated
USING (bucket_id = 'billing-pdfs' AND auth.uid()::text = (storage.foldername(name))[1])
WITH CHECK (bucket_id = 'billing-pdfs' AND auth.uid()::text = (storage.foldername(name))[1]);
