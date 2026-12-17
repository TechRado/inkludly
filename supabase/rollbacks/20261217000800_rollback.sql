-- Rollback für 20261217000800_profile_views_eigene_id.sql (#120)
-- Stellt den Stand vorher wieder her (fremde viewer_user_id wieder möglich, Sitter sehen Rohdaten).

DROP POLICY IF EXISTS "Profile views insert own viewer id" ON public.sitter_profile_views;
DROP POLICY IF EXISTS "Anyone can insert profile views except own" ON public.sitter_profile_views;
CREATE POLICY "Anyone can insert profile views except own"
ON public.sitter_profile_views
FOR INSERT
WITH CHECK (
  sitter_profile_id IS DISTINCT FROM public.get_own_sitter_profile_id(auth.uid())
);

DROP POLICY IF EXISTS "Admins can view profile views" ON public.sitter_profile_views;
DROP POLICY IF EXISTS "Sitters can view own profile views" ON public.sitter_profile_views;
CREATE POLICY "Sitters can view own profile views"
ON public.sitter_profile_views
FOR SELECT
USING (
  sitter_profile_id = public.get_own_sitter_profile_id(auth.uid())
  OR public.is_admin(auth.uid())
);

CREATE OR REPLACE FUNCTION public.get_profile_view_stats(_sitter_profile_id uuid)
RETURNS TABLE(total bigint, last_7_days bigint, today bigint, yesterday bigint, last_view_at timestamp with time zone)
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
BEGIN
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

REVOKE ALL ON FUNCTION public.get_profile_view_stats(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_profile_view_stats(uuid) TO authenticated;
