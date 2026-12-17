-- Rollback für 20261217000400_confirmation_logs_nur_lesen.sql (#117).
-- Im SQL-Editor als postgres ausführen. Danach die Versionszeile
-- 20261217000400 aus supabase_migrations.schema_migrations löschen.
-- Stellt den alten, unsicheren Stand her (Policies aus 20260418075026 und
-- 20260418154152). Löscht keine Daten.

GRANT INSERT, UPDATE, DELETE, TRUNCATE ON TABLE public.confirmation_logs TO anon, authenticated;

DROP POLICY IF EXISTS "Users can insert own confirmation logs" ON public.confirmation_logs;
CREATE POLICY "Users can insert own confirmation logs"
  ON public.confirmation_logs
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own confirmation pdf path" ON public.confirmation_logs;
CREATE POLICY "Users can update own confirmation pdf path"
ON public.confirmation_logs
FOR UPDATE
TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);
