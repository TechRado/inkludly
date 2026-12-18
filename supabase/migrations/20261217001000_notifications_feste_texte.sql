-- #116: Benachrichtigungen an andere Personen nur noch mit festen Texten.
-- Vorher durften Gesprächs- oder Buchungspartner Benachrichtigungen mit frei gewähltem
-- Titel, Text und Link anlegen (Phishing über einen vertrauten Kanal).
-- Nachher: Direkte Inserts nur für sich selbst und nur mit internem Link.
-- Die einzige Benachrichtigung an andere aus der App (Sitter antwortet auf Buchungsanfrage)
-- läuft über notify_booking_response mit festem Text und festem Link.

DROP POLICY IF EXISTS "Users can insert notifications for themselves or partners" ON public.notifications;
DROP POLICY IF EXISTS "Users can insert own notifications with internal link" ON public.notifications;
CREATE POLICY "Users can insert own notifications with internal link"
  ON public.notifications FOR INSERT TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    AND (link IS NULL OR (left(link, 1) = '/' AND left(link, 2) <> '//' AND position('\' IN link) = 0))
  );

CREATE OR REPLACE FUNCTION public.notify_booking_response(_booking_id uuid)
RETURNS void
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_parent uuid;
  v_status text;
  v_day integer;
  v_start time;
  v_end time;
  v_note text;
  v_status_text text;
  v_title text;
  v_body text;
  v_days text[] := ARRAY['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
BEGIN
  SELECT b.parent_id, b.status::text, b.day_of_week, b.start_time, b.end_time, b.response_note
    INTO v_parent, v_status, v_day, v_start, v_end, v_note
  FROM public.bookings b
  JOIN public.sitter_profiles sp ON sp.id = b.sitter_profile_id
  JOIN public.profiles p ON p.id = sp.profile_id
  WHERE b.id = _booking_id
    AND auth.uid() IS NOT NULL
    AND p.user_id = auth.uid();

  IF v_parent IS NULL THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  IF v_status = 'confirmed' THEN
    v_status_text := 'angenommen';
  ELSIF v_status = 'rejected' THEN
    v_status_text := 'abgelehnt';
  ELSE
    RAISE EXCEPTION 'Booking not answered';
  END IF;

  v_title := 'Buchungsanfrage ' || v_status_text;
  v_body := 'Eure Anfrage für ' || coalesce(v_days[v_day + 1], '') || ', '
    || to_char(v_start, 'HH24:MI') || '–' || to_char(v_end, 'HH24:MI')
    || ' Uhr wurde ' || v_status_text || '.';
  IF coalesce(btrim(v_note), '') <> '' THEN
    v_body := v_body || ' Die Nachricht dazu steht bei euren Buchungen.';
  END IF;

  -- Pro Buchung und Antwort nur eine Benachrichtigung, damit niemand die Eltern zuspammen kann.
  IF EXISTS (
    SELECT 1 FROM public.notifications n
    WHERE n.user_id = v_parent AND n.title = v_title AND n.body = v_body AND n.link = '/buchungen'
      AND n.created_at > now() - interval '1 day'
  ) THEN
    RETURN;
  END IF;

  INSERT INTO public.notifications (user_id, title, body, link)
  VALUES (v_parent, v_title, v_body, '/buchungen');
END;
$$;

REVOKE ALL ON FUNCTION public.notify_booking_response(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.notify_booking_response(uuid) TO authenticated, service_role;
