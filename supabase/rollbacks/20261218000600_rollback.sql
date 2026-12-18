-- Rückweg für 20261218000600: Anfragen wieder ohne Führungszeugnis möglich. Keine Daten betroffen.
DROP TRIGGER IF EXISTS trg_booking_nur_mit_fuehrungszeugnis ON public.bookings;
DROP FUNCTION IF EXISTS public.booking_nur_mit_fuehrungszeugnis();
