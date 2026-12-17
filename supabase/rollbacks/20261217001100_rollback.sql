-- Rollback für 20261217001100_sightings_kein_truncate.sql (#90)
-- Gibt service_role das TRUNCATE-Recht zurück (Supabase-Standard). anon und
-- authenticated hatten es vorher schon nicht (REVOKE ALL in 20261216000600/001200).

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    EXECUTE 'GRANT TRUNCATE ON TABLE public.fuehrungszeugnis_sightings TO service_role';
    EXECUTE 'GRANT TRUNCATE ON TABLE public.sitter_nachweis_sightings TO service_role';
  END IF;
END
$$;
