-- Meldefunktion (Konkurrenz-Liste F6, Auftrag Alex 18.12.2026).
-- Nutzer melden ein Profil oder einen Chat. Admins sehen die Meldungen und
-- vermerken sie als erledigt. Alles läuft über zwei Funktionen, die Tabelle
-- selbst ist für Nutzer nur lesbar (eigene Meldungen) bzw. für Admins.
-- Der Freitext kann Angaben zu Kindern enthalten (Art. 9 DSGVO): nie loggen,
-- nur Melder und Admins lesen ihn.
-- Idempotent. Rückweg: supabase/rollbacks/20261218000400_rollback.sql

CREATE TABLE IF NOT EXISTS public.reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  reported_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  context text NOT NULL CHECK (context IN ('profil', 'chat')),
  conversation_id uuid,
  reason text NOT NULL CHECK (reason IN ('verhalten', 'falsche_angaben', 'sicherheit_kind', 'belaestigung', 'sonstiges')),
  details text NOT NULL DEFAULT '' CHECK (char_length(details) <= 2000),
  status text NOT NULL DEFAULT 'offen' CHECK (status IN ('offen', 'erledigt')),
  created_at timestamptz NOT NULL DEFAULT now(),
  handled_at timestamptz,
  handled_by uuid
);

CREATE INDEX IF NOT EXISTS reports_status_idx ON public.reports (status, created_at DESC);
CREATE INDEX IF NOT EXISTS reports_reporter_idx ON public.reports (reporter_id, created_at DESC);

ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.reports FROM PUBLIC;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    EXECUTE 'REVOKE ALL ON TABLE public.reports FROM anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    EXECUTE 'REVOKE ALL ON TABLE public.reports FROM authenticated';
    EXECUTE 'GRANT SELECT ON TABLE public.reports TO authenticated';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    EXECUTE 'GRANT SELECT, DELETE ON TABLE public.reports TO service_role';
  END IF;
END $$;

DROP POLICY IF EXISTS "Melder und Admin lesen Meldungen" ON public.reports;
CREATE POLICY "Melder und Admin lesen Meldungen"
  ON public.reports
  FOR SELECT
  TO authenticated
  USING (reporter_id = auth.uid() OR public.is_admin(auth.uid()));

-- Melden. Prüft Grund, Länge, nicht sich selbst, höchstens 10 Meldungen am Tag.
-- Im Chat nur, wenn der Melder an diesem Gespräch beteiligt ist.
CREATE OR REPLACE FUNCTION public.melden(
  _reported_user_id uuid,
  _context text,
  _reason text,
  _details text DEFAULT '',
  _conversation_id uuid DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  me uuid := auth.uid();
  new_id uuid;
BEGIN
  IF me IS NULL THEN
    RAISE EXCEPTION 'Bitte zuerst anmelden' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF _reported_user_id IS NULL OR _reported_user_id = me THEN
    RAISE EXCEPTION 'Diese Meldung ist nicht möglich' USING ERRCODE = 'check_violation';
  END IF;
  IF (
    SELECT count(*) FROM public.reports r
    WHERE r.reporter_id = me AND r.created_at > now() - interval '1 day'
  ) >= 10 THEN
    RAISE EXCEPTION 'Zu viele Meldungen heute. Schreibt uns bitte direkt.' USING ERRCODE = 'check_violation';
  END IF;
  IF _context = 'chat' THEN
    IF _conversation_id IS NULL OR NOT EXISTS (
      SELECT 1 FROM public.conversations c
      WHERE c.id = _conversation_id
        AND (c.parent_id = me OR c.sitter_user_id = me)
        AND (c.parent_id = _reported_user_id OR c.sitter_user_id = _reported_user_id)
    ) THEN
      RAISE EXCEPTION 'Gespräch nicht gefunden' USING ERRCODE = 'check_violation';
    END IF;
  ELSE
    _conversation_id := NULL;
  END IF;

  INSERT INTO public.reports (reporter_id, reported_user_id, context, conversation_id, reason, details)
  VALUES (me, _reported_user_id, _context, _conversation_id, _reason, left(btrim(coalesce(_details, '')), 2000))
  RETURNING id INTO new_id;
  RETURN new_id;
END;
$$;

-- Admin vermerkt eine Meldung als erledigt.
CREATE OR REPLACE FUNCTION public.meldung_erledigen(_report_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF NOT public.is_admin(auth.uid()) THEN
    RAISE EXCEPTION 'Nur für Admins' USING ERRCODE = 'insufficient_privilege';
  END IF;
  UPDATE public.reports
  SET status = 'erledigt', handled_at = now(), handled_by = auth.uid()
  WHERE id = _report_id AND status = 'offen';
END;
$$;

REVOKE ALL ON FUNCTION public.melden(uuid, text, text, text, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.meldung_erledigen(uuid) FROM PUBLIC;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    EXECUTE 'REVOKE ALL ON FUNCTION public.melden(uuid, text, text, text, uuid) FROM anon';
    EXECUTE 'REVOKE ALL ON FUNCTION public.meldung_erledigen(uuid) FROM anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    EXECUTE 'GRANT EXECUTE ON FUNCTION public.melden(uuid, text, text, text, uuid) TO authenticated';
    EXECUTE 'GRANT EXECUTE ON FUNCTION public.meldung_erledigen(uuid) TO authenticated';
  END IF;
END $$;
