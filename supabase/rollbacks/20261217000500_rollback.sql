-- Rollback für 20261217000500_rollen_in_rls.sql (#119).
-- Im SQL-Editor als postgres ausführen. Danach die Versionszeile
-- 20261217000500 aus supabase_migrations.schema_migrations löschen.
-- Stellt die alten Policies ohne Rollenprüfung her (20260403161252,
-- 20260404082010). Löscht keine Daten.

DROP POLICY IF EXISTS "Sitters can insert own profile" ON public.sitter_profiles;
CREATE POLICY "Sitters can insert own profile" ON public.sitter_profiles FOR INSERT
  WITH CHECK (profile_id IN (SELECT id FROM public.profiles WHERE user_id = auth.uid()));

DROP POLICY IF EXISTS "Parents can insert children" ON public.children;
CREATE POLICY "Parents can insert children" ON public.children FOR INSERT
  WITH CHECK (auth.uid() = parent_id);

DROP POLICY IF EXISTS "Parents can create bookings" ON public.bookings;
CREATE POLICY "Parents can create bookings" ON public.bookings FOR INSERT
  WITH CHECK (auth.uid() = parent_id);
