ALTER TABLE public.health_data_consents
  ADD COLUMN IF NOT EXISTS child_id uuid REFERENCES public.children(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS user_agent text,
  ADD COLUMN IF NOT EXISTS document_version text;

CREATE UNIQUE INDEX IF NOT EXISTS health_data_consents_user_child_active_uidx
  ON public.health_data_consents (user_id, child_id)
  WHERE revoked_at IS NULL AND child_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS health_data_consents_child_id_idx
  ON public.health_data_consents (child_id);