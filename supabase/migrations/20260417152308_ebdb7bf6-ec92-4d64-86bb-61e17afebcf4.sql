-- Allow parents to delete their own billing_history entries
CREATE POLICY "Parents can delete own billing history"
ON public.billing_history
FOR DELETE
USING (auth.uid() = parent_id);

-- Allow parents to delete submissions linked to their billing history
CREATE POLICY "Parents can delete own submissions"
ON public.billing_submissions
FOR DELETE
USING (
  billing_history_id IN (
    SELECT id FROM public.billing_history WHERE parent_id = auth.uid()
  )
);