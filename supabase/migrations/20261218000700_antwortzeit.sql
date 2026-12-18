-- Antwortzeit auf dem Sitter-Profil (Konkurrenz-Liste F4, Auftrag Alex 18.12.2026).
-- Grundlage: Gespräche der letzten 90 Tage, in denen die Gegenseite zuerst
-- geschrieben hat ("Erstnachricht"). Gezählt wird die Zeit bis zur ersten
-- Antwort des Sitters. Unbeantwortete zählen als unendlich lang, damit eine
-- schlechte Antwortquote den Mittelwert nicht schönt.
-- Ausgegeben wird nur der Median in Stunden, und nur ab 3 Erstnachrichten und
-- wenn mindestens die Hälfte beantwortet ist. Keine Inhalte, keine Namen.
-- Idempotent. Rückweg: supabase/rollbacks/20261218000700_rollback.sql

CREATE OR REPLACE FUNCTION public.sitter_antwortzeit(_sitter_profile_id uuid)
RETURNS TABLE (erstnachrichten integer, median_stunden numeric)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  WITH sitter AS (
    SELECT p.user_id AS uid
    FROM public.sitter_profiles sp
    JOIN public.profiles p ON p.id = sp.profile_id
    WHERE sp.id = _sitter_profile_id
  ),
  erste AS (
    SELECT DISTINCT ON (m.conversation_id)
      m.conversation_id, m.sender_id, m.created_at
    FROM public.messages m
    JOIN public.conversations c ON c.id = m.conversation_id
    JOIN sitter s ON c.sitter_user_id = s.uid
    ORDER BY m.conversation_id, m.created_at, m.id
  ),
  eingehend AS (
    SELECT e.*
    FROM erste e, sitter s
    WHERE e.sender_id <> s.uid
      AND e.created_at > now() - interval '90 days'
  ),
  dauer AS (
    SELECT
      coalesce(
        extract(epoch FROM (
          SELECT min(m.created_at) FROM public.messages m, sitter s
          WHERE m.conversation_id = e.conversation_id
            AND m.sender_id = s.uid
            AND m.created_at > e.created_at
        ) - e.created_at) / 3600.0,
        'infinity'::float8
      ) AS stunden
    FROM eingehend e
  ),
  werte AS (
    SELECT count(*)::integer AS n,
           percentile_cont(0.5) WITHIN GROUP (ORDER BY stunden) AS median
    FROM dauer
  )
  SELECT
    w.n,
    CASE
      WHEN auth.uid() IS NULL THEN NULL
      WHEN w.n < 3 OR w.median IS NULL OR w.median = 'infinity'::float8 THEN NULL
      ELSE round(w.median::numeric, 1)
    END
  FROM werte w
  WHERE auth.uid() IS NOT NULL;
$$;

REVOKE ALL ON FUNCTION public.sitter_antwortzeit(uuid) FROM PUBLIC;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    EXECUTE 'REVOKE ALL ON FUNCTION public.sitter_antwortzeit(uuid) FROM anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    EXECUTE 'GRANT EXECUTE ON FUNCTION public.sitter_antwortzeit(uuid) TO authenticated';
  END IF;
END $$;
