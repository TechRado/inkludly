-- Support care shifts that cross midnight (e.g. 22:00–02:00).
--
-- start_time/end_time are time-of-day without a date, so "ends the next
-- day" could not be expressed and the client computed such shifts as 0
-- hours. The flag is explicit rather than inferred from end < start, so a
-- typo like 17:00–09:00 stays detectable instead of billing 16 hours.
--
-- Additive and backwards compatible: existing rows default to false and
-- keep their current meaning. Existing rows with end_time <= start_time are
-- deliberately NOT backfilled to true — they may be typos, not overnight
-- shifts, and should be reviewed by hand.

ALTER TABLE public.availability_slots
  ADD COLUMN IF NOT EXISTS ends_next_day boolean NOT NULL DEFAULT false;

ALTER TABLE public.bookings
  ADD COLUMN IF NOT EXISTS ends_next_day boolean NOT NULL DEFAULT false;

ALTER TABLE public.manual_trackings
  ADD COLUMN IF NOT EXISTS ends_next_day boolean NOT NULL DEFAULT false;

-- New availability block for night care (23:00–07:00). A separate block
-- rather than a longer "abends", so sitters who ticked "abends" are not
-- silently signed up for night shifts.
ALTER TYPE public.time_slot_type ADD VALUE IF NOT EXISTS 'nachts';
