CREATE OR REPLACE FUNCTION public.remove_result_for_replacement(_delete_id text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_row public.test_results%rowtype;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
  SELECT * INTO v_row FROM public.test_results WHERE id = _delete_id AND created_by_id = v_uid;
  IF v_row.id IS NULL THEN RAISE EXCEPTION 'Result not found'; END IF;
  UPDATE public.retest_package_items
     SET state = 'ACTIVE', done_result_id = NULL, done_date = NULL
   WHERE created_by_id = v_uid AND done_result_id = v_row.id;
  DELETE FROM public.test_results WHERE id = v_row.id AND created_by_id = v_uid;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.remove_result_for_replacement(text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.remove_result_for_replacement(text) TO authenticated;