
-- Storage bucket for billing PDFs
INSERT INTO storage.buckets (id, name, public) VALUES ('billing-pdfs', 'billing-pdfs', false);

-- RLS: Parents can upload their own billing PDFs
CREATE POLICY "Parents can upload own billing PDFs"
ON storage.objects FOR INSERT
WITH CHECK (bucket_id = 'billing-pdfs' AND auth.uid()::text = (storage.foldername(name))[1]);

-- RLS: Parents can read their own billing PDFs
CREATE POLICY "Parents can read own billing PDFs"
ON storage.objects FOR SELECT
USING (bucket_id = 'billing-pdfs' AND auth.uid()::text = (storage.foldername(name))[1]);

-- Allow parents to update their own billing_history (for pdf_file_path)
CREATE POLICY "Parents can update own billing history"
ON public.billing_history FOR UPDATE
USING (auth.uid() = parent_id)
WITH CHECK (auth.uid() = parent_id);
