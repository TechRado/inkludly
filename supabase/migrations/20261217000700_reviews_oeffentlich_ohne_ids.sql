-- #122: Bewertungen öffentlich nur ohne parent_id und booking_id.
-- Bisher las jeder, auch ohne Login, alle Spalten von reviews (USING (true)).
-- Damit war sichtbar, welches Elternkonto welchen Sitter gebucht hat.
-- Neu:
--   - Tabelle: Lesen nur für die Eltern der Bewertung, den bewerteten
--     Sitter und Admins. Kein Tabellenrecht für anon.
--   - Öffentlich: Funktion get_sitter_reviews(sitter_profile_id) mit
--     rating, comment, created_at. Für anon und authenticated.
-- Freitext bleibt öffentlich, wie bisher auf /fachkraft/:id.
-- Ändert keine Daten. Wiederholbar.

DROP POLICY IF EXISTS "Reviews are publicly viewable" ON public.reviews;
DROP POLICY IF EXISTS "Reviews visible to parent, sitter and admin" ON public.reviews;
CREATE POLICY "Reviews visible to parent, sitter and admin"
  ON public.reviews FOR SELECT
  TO authenticated
  USING (
    auth.uid() = parent_id
    OR sitter_profile_id = public.get_own_sitter_profile_id(auth.uid())
    OR public.is_admin(auth.uid())
  );

REVOKE ALL ON TABLE public.reviews FROM anon;

CREATE OR REPLACE FUNCTION public.get_sitter_reviews(_sitter_profile_id uuid)
RETURNS TABLE (rating integer, comment text, created_at timestamptz)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT r.rating, r.comment, r.created_at
  FROM public.reviews r
  WHERE r.sitter_profile_id = _sitter_profile_id
  ORDER BY r.created_at DESC
  LIMIT 200
$$;

REVOKE ALL ON FUNCTION public.get_sitter_reviews(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_sitter_reviews(uuid) TO anon, authenticated, service_role;
