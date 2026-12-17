-- Rollback für 20261217000300_conversations_gegenseite_pruefen.sql (#115).
-- Im SQL-Editor als postgres ausführen. Danach die Versionszeile
-- 20261217000300 aus supabase_migrations.schema_migrations löschen.
-- Stellt die alte, offene Policy aus 20260404070512 her. Löscht keine Daten.

DROP POLICY IF EXISTS "Users can create conversations" ON public.conversations;
CREATE POLICY "Users can create conversations"
  ON public.conversations FOR INSERT
  WITH CHECK (auth.uid() = parent_id OR auth.uid() = sitter_user_id);

DROP FUNCTION IF EXISTS public.can_create_conversation(uuid, uuid);
