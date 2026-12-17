-- Rollback für 20261217000200_manual_trackings_nur_lesen.sql (#114).
-- Im SQL-Editor als postgres ausführen. Danach die Versionszeile
-- 20261217000200 aus supabase_migrations.schema_migrations löschen.
-- Stellt den alten, unsicheren Stand wieder her (Policies wie in
-- 20260415082344). Nur nutzen, wenn etwas Unerwartetes kaputt ist.
-- Löscht keine Daten.

GRANT INSERT, UPDATE, DELETE, TRUNCATE ON TABLE public.manual_trackings TO anon, authenticated;

DROP POLICY IF EXISTS "Parents can insert trackings" ON public.manual_trackings;
CREATE POLICY "Parents can insert trackings"
ON public.manual_trackings FOR INSERT
WITH CHECK (auth.uid() = parent_id AND auth.uid() = created_by);

DROP POLICY IF EXISTS "Sitters can insert trackings" ON public.manual_trackings;
CREATE POLICY "Sitters can insert trackings"
ON public.manual_trackings FOR INSERT
WITH CHECK (sitter_profile_id = get_own_sitter_profile_id(auth.uid()) AND auth.uid() = created_by);

DROP POLICY IF EXISTS "Parents can update own trackings" ON public.manual_trackings;
CREATE POLICY "Parents can update own trackings"
ON public.manual_trackings FOR UPDATE
USING (auth.uid() = parent_id);

DROP POLICY IF EXISTS "Sitters can update own trackings" ON public.manual_trackings;
CREATE POLICY "Sitters can update own trackings"
ON public.manual_trackings FOR UPDATE
USING (sitter_profile_id = get_own_sitter_profile_id(auth.uid()));
