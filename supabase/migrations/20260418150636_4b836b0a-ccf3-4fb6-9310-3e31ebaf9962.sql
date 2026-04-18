ALTER TABLE public.profiles
  DROP COLUMN IF EXISTS uses_pflegedienst,
  DROP COLUMN IF EXISTS pflegedienst_sachleistung_monthly,
  DROP COLUMN IF EXISTS smart_trade_willing;