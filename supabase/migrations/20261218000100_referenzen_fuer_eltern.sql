-- Eingesehene Referenzen für eingeloggte Nutzer sichtbar (Entscheidung Alex, 18.12.2026).
-- sitter_verifications bleibt gesperrt (nur eigener Sitter und Admin). Die Funktion gibt nur
-- eine kurze Bezeichnung und das Datum "eingesehen am" zurück, keine Namen, Notizen oder Dokument-IDs.

CREATE OR REPLACE FUNCTION public.get_sitter_referenzen(_sitter_profile_id uuid)
RETURNS TABLE (bezeichnung text, eingesehen_am timestamptz)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT
    coalesce(
      nullif(btrim(split_part(coalesce(v.skills_summary, ''), ',', 1)), ''),
      nullif(btrim(v.qualification_type), ''),
      'Praxiserfahrung'
    )::text AS bezeichnung,
    v.verified_at AS eingesehen_am
  FROM public.sitter_verifications v
  WHERE auth.uid() IS NOT NULL
    AND v.sitter_profile_id = _sitter_profile_id
    AND v.verification_source = 'referenz'
    AND v.status = 'admin_confirmed'
  ORDER BY v.verified_at DESC NULLS LAST
  LIMIT 20
$$;

REVOKE ALL ON FUNCTION public.get_sitter_referenzen(uuid) FROM PUBLIC;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    EXECUTE 'REVOKE ALL ON FUNCTION public.get_sitter_referenzen(uuid) FROM anon';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    EXECUTE 'GRANT EXECUTE ON FUNCTION public.get_sitter_referenzen(uuid) TO authenticated';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    EXECUTE 'GRANT EXECUTE ON FUNCTION public.get_sitter_referenzen(uuid) TO service_role';
  END IF;
END
$$;
