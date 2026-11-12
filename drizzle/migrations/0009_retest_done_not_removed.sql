-- A planned marker that gets a new result is Done, whatever the new value says.
-- 'Removed' is only for a marker the member takes out of the package by hand.
CREATE OR REPLACE FUNCTION public.sync_retest_packages_for_result()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_event record;
  v_active integer;
BEGIN
  IF NEW.marker_id IS NULL OR NEW.created_by_id IS NULL THEN
    RETURN NEW;
  END IF;

  UPDATE public.retest_package_items
     SET state = 'DONE',
         done_result_id = NEW.id,
         done_date = NEW.test_date
   WHERE marker_id = NEW.marker_id
     AND created_by_id = NEW.created_by_id
     AND state = 'ACTIVE';

  FOR v_event IN
    SELECT DISTINCT event_id FROM public.retest_package_items
     WHERE marker_id = NEW.marker_id AND created_by_id = NEW.created_by_id
  LOOP
    SELECT count(*) INTO v_active
      FROM public.retest_package_items
     WHERE event_id = v_event.event_id AND state = 'ACTIVE';

    IF v_active = 0 THEN
      UPDATE public.test_reminders
         SET status = 'COMPLETED', status_label = 'Completed'
       WHERE id = v_event.event_id AND status <> 'COMPLETED';
      DELETE FROM public.test_reminders WHERE parent_event_id = v_event.event_id;
    END IF;
  END LOOP;

  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  RETURN NEW;
END;
$$;