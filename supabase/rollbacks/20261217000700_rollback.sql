-- Rollback für 20261217000700_reviews_oeffentlich_ohne_ids.sql (#122).
-- Im SQL-Editor als postgres ausführen. Danach die Versionszeile
-- 20261217000700 aus supabase_migrations.schema_migrations löschen.
-- Vorher das Frontend zurücksetzen (Revert des PRs, Publish), sonst zeigt
-- /fachkraft/:id keine Bewertungen. Löscht keine Daten.

DROP FUNCTION IF EXISTS public.get_sitter_reviews(uuid);
DROP POLICY IF EXISTS "Reviews visible to parent, sitter and admin" ON public.reviews;
DROP POLICY IF EXISTS "Reviews are publicly viewable" ON public.reviews;
CREATE POLICY "Reviews are publicly viewable"
  ON public.reviews FOR SELECT
  USING (true);
GRANT SELECT ON TABLE public.reviews TO anon;
