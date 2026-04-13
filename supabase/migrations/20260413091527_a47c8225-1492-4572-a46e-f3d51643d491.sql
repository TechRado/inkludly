
-- Add ai_checked to document_status enum
ALTER TYPE public.document_status ADD VALUE IF NOT EXISTS 'ai_checked';

-- Create sitter_verifications table
CREATE TABLE public.sitter_verifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sitter_profile_id uuid NOT NULL REFERENCES public.sitter_profiles(id) ON DELETE CASCADE,
  document_id uuid NOT NULL REFERENCES public.sitter_documents(id) ON DELETE CASCADE,
  full_name text,
  qualification_type text,
  issue_date text,
  issuing_institution text,
  confidence_score integer DEFAULT 0,
  status text NOT NULL DEFAULT 'ai_checked',
  admin_notes text,
  verified_at timestamptz,
  verified_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.sitter_verifications ENABLE ROW LEVEL SECURITY;

-- Sitters can view own verifications
CREATE POLICY "Sitters can view own verifications"
ON public.sitter_verifications
FOR SELECT
USING (sitter_profile_id = get_own_sitter_profile_id(auth.uid()) OR is_admin(auth.uid()));

-- Admins can update verifications
CREATE POLICY "Admins can update verifications"
ON public.sitter_verifications
FOR UPDATE
USING (is_admin(auth.uid()));

-- Service role inserts (edge function uses service role)
CREATE POLICY "Service role can insert verifications"
ON public.sitter_verifications
FOR INSERT
WITH CHECK (true);
