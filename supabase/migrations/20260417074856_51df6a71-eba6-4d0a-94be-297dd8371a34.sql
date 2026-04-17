ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS wizard_completed boolean NOT NULL DEFAULT false;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS uses_entlastungsbetrag text NOT NULL DEFAULT 'no';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS plans_verhinderungspflege boolean NOT NULL DEFAULT false;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS knows_kurzzeitpflege_transfer boolean NOT NULL DEFAULT false;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS uses_pflegedienst boolean NOT NULL DEFAULT false;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS smart_trade_willing boolean NOT NULL DEFAULT false;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS works_under_30h boolean NOT NULL DEFAULT false;