CREATE OR REPLACE FUNCTION public.delete_report_data(_attachment_url text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_deleted integer;
  v_remaining integer;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
  IF _attachment_url IS NULL OR NOT (_attachment_url LIKE 'lab-reports/' || v_uid::text || '/%' OR _attachment_url LIKE v_uid::text || '/%') THEN
    RAISE EXCEPTION 'Invalid report path';
  END IF;

  SELECT count(*) INTO v_deleted FROM public.test_results
   WHERE created_by_id = v_uid AND attachment_url = _attachment_url;
  IF v_deleted = 0 THEN RAISE EXCEPTION 'Report not found'; END IF;

  CREATE TEMP TABLE deleted_report_results ON COMMIT DROP AS
    SELECT id, marker_id FROM public.test_results
     WHERE created_by_id = v_uid AND attachment_url = _attachment_url;
  CREATE TEMP TABLE affected_retest_events ON COMMIT DROP AS
    SELECT DISTINCT i.event_id FROM public.retest_package_items i
     WHERE i.created_by_id = v_uid AND (
       i.done_result_id IN (SELECT id FROM deleted_report_results)
       OR i.marker_id IN (SELECT marker_id FROM deleted_report_results WHERE marker_id IS NOT NULL)
     );

  DELETE FROM public.test_results WHERE id IN (SELECT id FROM deleted_report_results);

  UPDATE public.retest_package_items i
     SET state = 'DONE', done_result_id = replacement.id, done_date = replacement.test_date
    FROM public.test_results replacement
   WHERE i.created_by_id = v_uid
     AND i.done_result_id IN (SELECT id FROM deleted_report_results)
     AND replacement.id = (
       SELECT r.id FROM public.test_results r
        WHERE r.created_by_id = v_uid AND r.marker_id = i.marker_id
        ORDER BY r.test_date DESC, r.created_date DESC, r.id DESC LIMIT 1
     );

  DELETE FROM public.retest_package_items i
   WHERE i.created_by_id = v_uid
     AND i.marker_id IN (SELECT marker_id FROM deleted_report_results WHERE marker_id IS NOT NULL)
     AND NOT EXISTS (
       SELECT 1 FROM public.test_results r
        WHERE r.created_by_id = v_uid AND r.marker_id = i.marker_id
     );

  DELETE FROM public.test_reminders e
   USING affected_retest_events a
   WHERE e.id = a.event_id
     AND NOT EXISTS (SELECT 1 FROM public.retest_package_items i WHERE i.event_id = e.id);

  SELECT count(*) INTO v_remaining FROM public.test_results WHERE created_by_id = v_uid;
  IF v_remaining = 0 THEN DELETE FROM public.insights WHERE created_by_id = v_uid; END IF;

  INSERT INTO public.audit_log(user_id, action, detail)
  VALUES (v_uid, 'report_deleted', 'One uploaded report and its dependent rows deleted');

  RETURN jsonb_build_object('deletedResults', v_deleted, 'remainingResults', v_remaining);
END;
$$;

CREATE OR REPLACE FUNCTION public.resolve_duplicate_result(_keep_id text, _delete_id text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_keep public.test_results%rowtype;
  v_delete public.test_results%rowtype;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
  SELECT * INTO v_keep FROM public.test_results WHERE id = _keep_id AND created_by_id = v_uid;
  SELECT * INTO v_delete FROM public.test_results WHERE id = _delete_id AND created_by_id = v_uid;
  IF v_keep.id IS NULL OR v_delete.id IS NULL OR v_keep.id = v_delete.id
     OR v_keep.marker_id IS NULL OR v_keep.marker_id IS DISTINCT FROM v_delete.marker_id
     OR v_keep.test_date IS DISTINCT FROM v_delete.test_date THEN
    RAISE EXCEPTION 'These results are not a duplicate pair';
  END IF;

  UPDATE public.retest_package_items
     SET done_result_id = v_keep.id, done_date = v_keep.test_date, state = 'DONE'
   WHERE created_by_id = v_uid AND done_result_id = v_delete.id;
  DELETE FROM public.test_results WHERE id = v_delete.id AND created_by_id = v_uid;
END;
$$;

CREATE OR REPLACE FUNCTION public.prevent_same_day_result_duplicate()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.marker_id IS NOT NULL AND NEW.created_by_id IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.test_results r
     WHERE r.created_by_id = NEW.created_by_id AND r.marker_id = NEW.marker_id
       AND r.test_date = NEW.test_date AND r.id <> NEW.id
  ) THEN
    RAISE EXCEPTION 'A result for this marker already exists on this test date';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER test_results_prevent_same_day_duplicate
BEFORE INSERT OR UPDATE OF marker_id, test_date ON public.test_results
FOR EACH ROW EXECUTE FUNCTION public.prevent_same_day_result_duplicate();

REVOKE EXECUTE ON FUNCTION public.delete_report_data(text) FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.resolve_duplicate_result(text, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.delete_report_data(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.resolve_duplicate_result(text, text) TO authenticated;