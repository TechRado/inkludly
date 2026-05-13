
DROP POLICY IF EXISTS "Anyone can view profiles" ON public.profiles;

CREATE POLICY "Owner can view own profile"
  ON public.profiles FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Admins can view all profiles"
  ON public.profiles FOR SELECT TO authenticated
  USING (public.is_admin(auth.uid()));

CREATE POLICY "Authenticated users can view sitter profiles"
  ON public.profiles FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.sitter_profiles sp WHERE sp.profile_id = profiles.id
  ));

DROP POLICY IF EXISTS "Users can insert own role" ON public.user_roles;

CREATE POLICY "Users can self-assign only non-admin roles"
  ON public.user_roles FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id AND role <> 'admin'::app_role);

CREATE OR REPLACE FUNCTION public.can_notify_user(_target_user uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    auth.uid() = _target_user
    OR EXISTS (
      SELECT 1 FROM public.conversations c
      WHERE (c.parent_id = auth.uid() AND c.sitter_user_id = _target_user)
         OR (c.sitter_user_id = auth.uid() AND c.parent_id = _target_user)
    )
    OR EXISTS (
      SELECT 1 FROM public.bookings b
      JOIN public.sitter_profiles sp ON sp.id = b.sitter_profile_id
      JOIN public.profiles p ON p.id = sp.profile_id
      WHERE (b.parent_id = auth.uid() AND p.user_id = _target_user)
         OR (p.user_id = auth.uid() AND b.parent_id = _target_user)
    );
$$;

REVOKE EXECUTE ON FUNCTION public.can_notify_user(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_notify_user(uuid) TO authenticated;

DROP POLICY IF EXISTS "Authenticated users can insert notifications" ON public.notifications;

CREATE POLICY "Users can insert notifications for themselves or partners"
  ON public.notifications FOR INSERT TO authenticated
  WITH CHECK (public.can_notify_user(user_id));

DROP POLICY IF EXISTS "Avatar images are publicly accessible" ON storage.objects;

CREATE POLICY "Users can view own avatar metadata"
  ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'avatars' AND (auth.uid())::text = (storage.foldername(name))[1]);

REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.update_updated_at_column() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.messages_block_immutable_columns() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.update_conversation_on_message() FROM PUBLIC, anon, authenticated;

REVOKE EXECUTE ON FUNCTION public.get_profile_view_stats(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_profile_view_stats(uuid) TO authenticated;
