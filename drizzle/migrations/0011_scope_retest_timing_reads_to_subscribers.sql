CREATE OR REPLACE FUNCTION public.has_active_access(_user_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT _user_id IS NOT NULL AND (
    public.has_role(_user_id, 'admin')
    OR EXISTS (
      SELECT 1 FROM public.subscriptions s
      WHERE s.user_id = _user_id AND s.status = 'active'
        AND (s.ends_date IS NULL OR s.ends_date >= current_date)
    )
  )
$$;
REVOKE EXECUTE ON FUNCTION public.has_active_access(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_active_access(uuid) TO authenticated;

DROP POLICY IF EXISTS "Members read retest config" ON public.retest_config;
CREATE POLICY "Subscribed members read retest config" ON public.retest_config
  FOR SELECT TO authenticated USING (public.has_active_access(auth.uid()));

DROP POLICY IF EXISTS "Members read retest settings" ON public.retest_settings;
CREATE POLICY "Subscribed members read retest settings" ON public.retest_settings
  FOR SELECT TO authenticated USING (public.has_active_access(auth.uid()));