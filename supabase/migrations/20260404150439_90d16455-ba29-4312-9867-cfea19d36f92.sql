
CREATE TABLE public.billing_history (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  parent_id UUID NOT NULL,
  child_id UUID NOT NULL REFERENCES public.children(id) ON DELETE CASCADE,
  health_insurance TEXT NOT NULL DEFAULT '',
  total_amount NUMERIC NOT NULL DEFAULT 0,
  booking_count INTEGER NOT NULL DEFAULT 0,
  period_start DATE,
  period_end DATE,
  pdf_file_path TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.billing_history ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Parents can view own billing history"
ON public.billing_history FOR SELECT
USING (auth.uid() = parent_id OR is_admin(auth.uid()));

CREATE POLICY "Parents can insert own billing history"
ON public.billing_history FOR INSERT
WITH CHECK (auth.uid() = parent_id);

CREATE INDEX idx_billing_history_child ON public.billing_history(child_id);
CREATE INDEX idx_billing_history_parent ON public.billing_history(parent_id);
