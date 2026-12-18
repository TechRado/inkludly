-- Rückweg für 20261218000400 (Meldefunktion). ACHTUNG: löscht alle Meldungen.
-- Vorher exportieren, falls Meldungen da sind: SELECT * FROM public.reports;
DROP FUNCTION IF EXISTS public.meldung_erledigen(uuid);
DROP FUNCTION IF EXISTS public.melden(uuid, text, text, text, uuid);
DROP TABLE IF EXISTS public.reports;
