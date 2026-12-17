-- Rollback für 20261217000100_matching_nur_mit_login.sql (#97).
-- Im SQL-Editor als postgres ausführen. Danach die Versionszeile
-- 20261217000100 aus supabase_migrations.schema_migrations löschen.
-- Stellt die alten Standardrechte her: wieder für alle aufrufbar, auch ohne Login.
-- Löscht keine Daten.

GRANT EXECUTE ON FUNCTION public.get_matching_sitters(text, text[], text, text[], boolean, boolean, text[]) TO PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_matching_sitters(text, text[], text, text[], boolean, boolean, text[]) TO anon;
