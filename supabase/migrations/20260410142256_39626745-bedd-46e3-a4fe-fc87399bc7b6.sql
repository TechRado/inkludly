
ALTER TABLE public.profiles ADD COLUMN signature_data text;

ALTER TABLE public.bookings ADD COLUMN sitter_signature_confirmed_at timestamptz;
