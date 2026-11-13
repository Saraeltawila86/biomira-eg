-- Retest timing is shared by signed-in members, not anonymous visitors.
-- Preserve all timing data and the existing administrator-only write policies.
REVOKE SELECT ON TABLE public.retest_config, public.retest_settings FROM anon;
GRANT SELECT ON TABLE public.retest_config, public.retest_settings TO authenticated;

ALTER POLICY "Anyone reads retest config" ON public.retest_config
  TO authenticated USING ((SELECT auth.uid()) IS NOT NULL);
ALTER POLICY "Anyone reads retest config" ON public.retest_config
  RENAME TO "Members read retest config";

ALTER POLICY "Anyone reads retest settings" ON public.retest_settings
  TO authenticated USING ((SELECT auth.uid()) IS NOT NULL);
ALTER POLICY "Anyone reads retest settings" ON public.retest_settings
  RENAME TO "Members read retest settings";
