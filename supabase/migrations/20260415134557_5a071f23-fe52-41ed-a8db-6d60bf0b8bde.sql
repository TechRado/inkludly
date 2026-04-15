ALTER TABLE public.bookings
  ADD COLUMN parent_started_at TIMESTAMPTZ,
  ADD COLUMN sitter_started_at TIMESTAMPTZ,
  ADD COLUMN parent_ended_at TIMESTAMPTZ,
  ADD COLUMN sitter_ended_at TIMESTAMPTZ;