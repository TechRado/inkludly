-- ---- Layer 1: Column-level UPDATE grants ----
REVOKE UPDATE ON public.messages FROM authenticated;
GRANT  UPDATE (read_at) ON public.messages TO authenticated;

REVOKE UPDATE ON public.messages FROM anon;

-- ---- Layer 2: BEFORE UPDATE trigger (defense-in-depth) ----
CREATE OR REPLACE FUNCTION public.messages_block_immutable_columns()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.content IS DISTINCT FROM OLD.content THEN
    RAISE EXCEPTION 'messages.content is immutable'
      USING ERRCODE = 'check_violation';
  END IF;

  IF NEW.sender_id IS DISTINCT FROM OLD.sender_id THEN
    RAISE EXCEPTION 'messages.sender_id is immutable'
      USING ERRCODE = 'check_violation';
  END IF;

  IF NEW.conversation_id IS DISTINCT FROM OLD.conversation_id THEN
    RAISE EXCEPTION 'messages.conversation_id is immutable'
      USING ERRCODE = 'check_violation';
  END IF;

  IF NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'messages.created_at is immutable'
      USING ERRCODE = 'check_violation';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS messages_block_immutable_columns ON public.messages;

CREATE TRIGGER messages_block_immutable_columns
  BEFORE UPDATE ON public.messages
  FOR EACH ROW
  EXECUTE FUNCTION public.messages_block_immutable_columns();