ALTER TYPE booking_status ADD VALUE 'cancelled';
ALTER TYPE booking_status ADD VALUE 'no_show';

CREATE POLICY "Parents can update own bookings"
ON public.bookings FOR UPDATE TO public
USING (auth.uid() = parent_id)
WITH CHECK (auth.uid() = parent_id);