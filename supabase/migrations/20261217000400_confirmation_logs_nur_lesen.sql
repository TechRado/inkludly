-- #117: confirmation_logs nur noch lesen.
-- Seit #11 entstehen keine neuen Bestätigungen mehr (Datenschutzseite:
-- "Neue Einträge entstehen nicht mehr"). Kein Code schreibt in die Tabelle.
-- Die alte Update-Policy erlaubte trotzdem, full_name, document_type und
-- confirmed_at im eigenen Protokoll zu ändern. Damit taugt es nicht als Nachweis.
-- Statt UPDATE auf pdf_file_path zu begrenzen, nehmen wir Clients das Schreiben
-- ganz. Lesen (eigene Zeilen, Admin) bleibt. Ändert keine Daten. Wiederholbar.

DROP POLICY IF EXISTS "Users can update own confirmation pdf path" ON public.confirmation_logs;
DROP POLICY IF EXISTS "Users can insert own confirmation logs" ON public.confirmation_logs;

REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON TABLE public.confirmation_logs FROM PUBLIC, anon, authenticated;
