
-- get_own_sitter_profile_id: safe as INVOKER because profiles RLS allows owner SELECT
-- and sitter_profiles is publicly viewable
CREATE OR REPLACE FUNCTION public.get_own_sitter_profile_id(_user_id uuid)
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT sp.id FROM public.sitter_profiles sp
  JOIN public.profiles p ON p.id = sp.profile_id
  WHERE p.user_id = _user_id
  LIMIT 1
$$;

-- get_profile_view_stats: safe as INVOKER because sitter_profile_views RLS
-- already restricts SELECT to the owning sitter or admin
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
