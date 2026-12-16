-- Rollback fuer 20261216000100_protect_verification_profiles_bookings.sql
-- Nicht unter supabase/migrations legen. Stellt Policies wieder her und entfernt
-- die Trigger und Funktionen dieser Migration. Bestehende Zeilen bleiben unveraendert.
-- Idempotent: DROP IF EXISTS, danach die urspruenglichen Policies.

-- Trigger zuerst, dann Funktionen.
DROP TRIGGER IF EXISTS trg_protect_sitter_profile_columns ON public.sitter_profiles;
DROP TRIGGER IF EXISTS trg_protect_sitter_competency_ai_flag ON public.sitter_care_competencies;
DROP TRIGGER IF EXISTS trg_protect_sitter_verification_write ON public.sitter_verifications;
DROP TRIGGER IF EXISTS trg_protect_sitter_document_status ON public.sitter_documents;
DROP TRIGGER IF EXISTS trg_protect_profile_admin_columns ON public.profiles;
DROP TRIGGER IF EXISTS trg_enforce_booking_write ON public.bookings;
DROP TRIGGER IF EXISTS trg_enforce_review_integrity ON public.reviews;
DROP TRIGGER IF EXISTS trg_reject_message_when_blocked ON public.messages;
DROP TRIGGER IF EXISTS trg_reject_conversation_when_blocked ON public.conversations;

-- Policies dieser Migration entfernen und den Stand davor wiederherstellen.
DROP POLICY IF EXISTS "Admins can insert verifications" ON public.sitter_verifications;
DROP POLICY IF EXISTS "Authenticated users can insert verifications" ON public.sitter_verifications;
CREATE POLICY "Authenticated users can insert verifications"
  ON public.sitter_verifications
  FOR INSERT
  WITH CHECK (
    sitter_profile_id = public.get_own_sitter_profile_id(auth.uid())
    OR public.is_admin(auth.uid())
  );

DROP POLICY IF EXISTS "Parents can create reviews for own bookings" ON public.reviews;
CREATE POLICY "Parents can create reviews for own bookings"
  ON public.reviews
  FOR INSERT
  WITH CHECK (
    auth.uid() = parent_id
    AND EXISTS (
      SELECT 1
      FROM public.bookings
      WHERE bookings.id = booking_id
        AND bookings.parent_id = auth.uid()
        AND bookings.status = 'completed'
    )
  );

DROP POLICY IF EXISTS "Parents can update own reviews" ON public.reviews;
CREATE POLICY "Parents can update own reviews"
  ON public.reviews
  FOR UPDATE
  USING (auth.uid() = parent_id);

DROP POLICY IF EXISTS "Sitters can upload docs" ON public.sitter_documents;
CREATE POLICY "Sitters can upload docs"
  ON public.sitter_documents
  FOR INSERT
  WITH CHECK (sitter_profile_id = public.get_own_sitter_profile_id(auth.uid()));

DROP POLICY IF EXISTS "Sitters can insert own competencies" ON public.sitter_care_competencies;
CREATE POLICY "Sitters can insert own competencies"
  ON public.sitter_care_competencies
  FOR INSERT
  WITH CHECK (sitter_profile_id = public.get_own_sitter_profile_id(auth.uid()));

DROP POLICY IF EXISTS "Competencies can be updated by own sitter" ON public.sitter_care_competencies;
CREATE POLICY "Competencies can be updated by own sitter"
  ON public.sitter_care_competencies
  FOR UPDATE
  USING (sitter_profile_id = public.get_own_sitter_profile_id(auth.uid()));

DROP FUNCTION IF EXISTS public.reject_message_when_blocked();
DROP FUNCTION IF EXISTS public.actor_is_blocked();
DROP FUNCTION IF EXISTS public.protect_sitter_document_status();
DROP FUNCTION IF EXISTS public.enforce_review_integrity();
DROP FUNCTION IF EXISTS public.enforce_booking_write();
DROP FUNCTION IF EXISTS public.protect_profile_admin_columns();
DROP FUNCTION IF EXISTS public.protect_sitter_verification_write();
DROP FUNCTION IF EXISTS public.protect_sitter_competency_ai_flag();
DROP FUNCTION IF EXISTS public.protect_sitter_profile_columns();
DROP FUNCTION IF EXISTS public.is_trusted_db_actor();
