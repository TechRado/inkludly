-- Rollback fuer 20261216001400_nachweis_haken.sql (#79).
-- Im SQL-Editor als postgres ausfuehren. Danach die Versionszeile
-- 20261216001400 aus supabase_migrations.schema_migrations loeschen.
-- Vorher das Frontend auf den Stand vor #79 zuruecksetzen (Revert des PRs,
-- Publish). Sonst zeigt die App keinen Haken und keine Symbole mehr, sie
-- bricht aber nicht ab.
-- Loescht keine Daten: die Funktion liest nur.

DROP FUNCTION IF EXISTS public.sitter_nachweis_haken(uuid[]);
