-- NICHT am Go-live-Tag ausführen.
-- Frühestens 30 Tage nach dem erfolgreichen Klick-Test.
-- Wer löscht: Alex, im SQL-Editor. Vorher das Datum in
-- docs/deploy/loeschfrist-backup-20261216.md eintragen.
-- Lovable fragt vor DROP einmal nach.

DROP TABLE IF EXISTS public.verification_reset_backup_20261216;
