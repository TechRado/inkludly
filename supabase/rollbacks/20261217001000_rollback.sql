-- Rollback für 20261217001000_notifications_feste_texte.sql (#116)
-- Stellt den alten Stand her (Partner dürfen freie Benachrichtigungen anlegen).
-- Achtung: Der App-Code aus demselben PR ruft notify_booking_response auf. Nach dem Rollback
-- schlägt dieser Aufruf fehl, die Buchungsantwort selbst klappt aber weiter. Für den
-- vollen Rückweg auch den App-Commit zurücknehmen.

DROP POLICY IF EXISTS "Users can insert own notifications with internal link" ON public.notifications;
DROP POLICY IF EXISTS "Users can insert notifications for themselves or partners" ON public.notifications;
CREATE POLICY "Users can insert notifications for themselves or partners"
  ON public.notifications FOR INSERT TO authenticated
  WITH CHECK (public.can_notify_user(user_id));

DROP FUNCTION IF EXISTS public.notify_booking_response(uuid);
