
CREATE TABLE public.health_data_consents (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  consent_type TEXT NOT NULL DEFAULT 'health_data_processing',
  consented_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  revoked_at TIMESTAMP WITH TIME ZONE,
  ip_address TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE (user_id, consent_type)
);

ALTER TABLE public.health_data_consents ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own consents"
ON public.health_data_consents FOR SELECT
USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own consents"
ON public.health_data_consents FOR INSERT
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own consents"
ON public.health_data_consents FOR UPDATE
USING (auth.uid() = user_id);
