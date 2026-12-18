-- Rückweg für 20261218000500: Funktion entfernen. Schon gelöschte Konten kommen nicht zurück.
-- Vorher die Edge Function delete-own-account entfernen oder zurücksetzen.
DROP FUNCTION IF EXISTS public.konto_daten_loeschen(uuid);
