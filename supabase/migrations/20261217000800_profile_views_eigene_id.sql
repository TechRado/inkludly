-- #120: Profil-Aufrufe nur mit eigener Nutzer-ID, Sitter sehen nur Zählwerte.
-- Vorher: Jeder konnte beim Eintragen eines Aufrufs eine fremde viewer_user_id setzen.
-- Sitter konnten per SELECT sehen, welche Nutzer ihr Profil angesehen haben.
-- Nachher: viewer_user_id ist leer oder die eigene ID. Rohdaten lesen nur Admins.
-- Sitter bekommen ihre Zahlen weiter über get_profile_view_stats.

DROP POLICY IF EXISTS "Anyone can insert profile views except own" ON public.sitter_profile_views;
DROP POLICY IF EXISTS "Profile views insert own viewer id" ON public.sitter_profile_views;
CREATE POLICY "Profile views insert own viewer id"
ON public.sitter_profile_views
FOR INSERT
TO anon, authenticated
WITH CHECK (
  sitter_profile_id IS DISTINCT FROM public.get_own_sitter_profile_id(auth.uid())
  AND (viewer_user_id IS NULL OR viewer_user_id = auth.uid())
);

DROP POLICY IF EXISTS "Sitters can view own profile views" ON public.sitter_profile_views;
DROP POLICY IF EXISTS "Admins can view profile views" ON public.sitter_profile_views;
CREATE POLICY "Admins can view profile views"
ON public.sitter_profile_views
FOR SELECT
TO authenticated
USING (public.is_admin(auth.uid()));

-- Zählwerte laufen jetzt mit Rechten des Besitzers, prüfen aber selbst,
-- ob der Aufrufer der Sitter dieses Profils oder Admin ist.
CREATE OR REPLACE FUNCTION public.get_profile_view_stats(_sitter_profile_id uuid)
RETURNS TABLE(total bigint, last_7_days bigint, today bigint, yesterday bigint, last_view_at timestamp with time zone)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT (
    _sitter_profile_id IS NOT DISTINCT FROM public.get_own_sitter_profile_id(auth.uid())
    OR public.is_admin(auth.uid())
  ) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  RETURN QUERY
  SELECT
    COUNT(*)::BIGINT AS total,
    COUNT(*) FILTER (WHERE v.created_at >= now() - INTERVAL '7 days')::BIGINT AS last_7_days,
    COUNT(*) FILTER (WHERE v.created_at::date = CURRENT_DATE)::BIGINT AS today,
    COUNT(*) FILTER (WHERE v.created_at::date = CURRENT_DATE - 1)::BIGINT AS yesterday,
    MAX(v.created_at) AS last_view_at
  FROM public.sitter_profile_views v
  WHERE v.sitter_profile_id = _sitter_profile_id;
END;
$$;

REVOKE ALL ON FUNCTION public.get_profile_view_stats(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_profile_view_stats(uuid) TO authenticated, service_role;
