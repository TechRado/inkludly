-- Profil-Aufrufe für Sitter
CREATE TABLE public.sitter_profile_views (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  sitter_profile_id UUID NOT NULL,
  viewer_user_id UUID NULL,
  viewer_session_id TEXT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

CREATE INDEX idx_spv_sitter_created ON public.sitter_profile_views (sitter_profile_id, created_at DESC);
CREATE INDEX idx_spv_sitter_viewer_created ON public.sitter_profile_views (sitter_profile_id, viewer_user_id, created_at DESC);
CREATE INDEX idx_spv_sitter_session_created ON public.sitter_profile_views (sitter_profile_id, viewer_session_id, created_at DESC);

ALTER TABLE public.sitter_profile_views ENABLE ROW LEVEL SECURITY;

-- Jeder darf einen View einfügen (auch anonyme Besucher).
-- Eigener Sitter darf sich selbst NICHT zählen.
CREATE POLICY "Anyone can insert profile views except own"
ON public.sitter_profile_views
FOR INSERT
WITH CHECK (
  sitter_profile_id IS DISTINCT FROM public.get_own_sitter_profile_id(auth.uid())
);

-- Nur der zugehörige Sitter (oder Admin) sieht die eigenen Views.
CREATE POLICY "Sitters can view own profile views"
ON public.sitter_profile_views
FOR SELECT
USING (
  sitter_profile_id = public.get_own_sitter_profile_id(auth.uid())
  OR public.is_admin(auth.uid())
);

-- Aggregations-Funktion
CREATE OR REPLACE FUNCTION public.get_profile_view_stats(_sitter_profile_id UUID)
RETURNS TABLE (
  total BIGINT,
  last_7_days BIGINT,
  today BIGINT,
  yesterday BIGINT,
  last_view_at TIMESTAMP WITH TIME ZONE
)
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Zugriffsschutz: nur eigener Sitter oder Admin
  IF NOT (
    _sitter_profile_id = public.get_own_sitter_profile_id(auth.uid())
    OR public.is_admin(auth.uid())
  ) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  RETURN QUERY
  SELECT
    COUNT(*)::BIGINT AS total,
    COUNT(*) FILTER (WHERE created_at >= now() - INTERVAL '7 days')::BIGINT AS last_7_days,
    COUNT(*) FILTER (WHERE created_at::date = CURRENT_DATE)::BIGINT AS today,
    COUNT(*) FILTER (WHERE created_at::date = CURRENT_DATE - 1)::BIGINT AS yesterday,
    MAX(created_at) AS last_view_at
  FROM public.sitter_profile_views
  WHERE sitter_profile_id = _sitter_profile_id;
END;
$$;