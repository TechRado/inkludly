-- #97: get_matching_sitters nur für eingeloggte Nutzer.
-- Die Funktion ist SECURITY DEFINER und gibt Name, Bio, PLZ und user_id von
-- Sittern zurück. Ohne REVOKE gilt das Standardrecht EXECUTE für PUBLIC,
-- also auch für anon. Die App ruft sie nur mit Login auf
-- (useChildMatching.ts bricht ohne user vor dem Aufruf ab; /suche ist
-- ProtectedRoute). Ändert keine Daten und nicht den Funktionskörper.
-- Wiederholbar: REVOKE und GRANT ändern beim zweiten Lauf nichts.

REVOKE EXECUTE ON FUNCTION public.get_matching_sitters(text, text[], text, text[], boolean, boolean, text[]) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.get_matching_sitters(text, text[], text, text[], boolean, boolean, text[]) FROM anon;
GRANT EXECUTE ON FUNCTION public.get_matching_sitters(text, text[], text, text[], boolean, boolean, text[]) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_matching_sitters(text, text[], text, text[], boolean, boolean, text[]) TO service_role;
