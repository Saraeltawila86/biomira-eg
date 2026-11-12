-- Plan retest: retest packages become real calendar events, with the
-- marker links and the editable timing rules behind them.

-- 1. Calendar events can now span several days and carry a package's own title,
--    description and parent/child reminder rows.
ALTER TABLE public.test_reminders
  ADD COLUMN IF NOT EXISTS kind text NOT NULL DEFAULT 'MANUAL',
  ADD COLUMN IF NOT EXISTS start_date date,
  ADD COLUMN IF NOT EXISTS end_date date,
  ADD COLUMN IF NOT EXISTS title text,
  ADD COLUMN IF NOT EXISTS description text,
  ADD COLUMN IF NOT EXISTS parent_event_id text;

ALTER TABLE public.test_reminders
  ADD CONSTRAINT test_reminders_parent_event_fk
  FOREIGN KEY (parent_event_id) REFERENCES public.test_reminders(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS test_reminders_kind_idx ON public.test_reminders (kind, status);
CREATE INDEX IF NOT EXISTS test_reminders_parent_idx ON public.test_reminders (parent_event_id);

-- 2. The global retest knobs (minimum interval, grouping gap, reminder offsets).
CREATE TABLE public.retest_config (
  id text PRIMARY KEY,
  default_interval_weeks_needs_attention integer NOT NULL DEFAULT 4,
  default_interval_weeks_slightly_outside integer NOT NULL DEFAULT 8,
  default_window_days integer NOT NULL DEFAULT 5,
  minimum_weeks integer NOT NULL DEFAULT 2,
  grouping_gap_days integer NOT NULL DEFAULT 7,
  reminder_first_day_offset_days integer NOT NULL DEFAULT 0,
  reminder_before_last_day_offset_days integer NOT NULL DEFAULT 1,
  created_date timestamp with time zone NOT NULL DEFAULT now(),
  updated_date timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT retest_config_intervals CHECK (
    default_interval_weeks_needs_attention >= 1
    AND default_interval_weeks_slightly_outside >= 1
    AND default_window_days >= 1
    AND minimum_weeks >= 1
    AND grouping_gap_days >= 0
    AND reminder_first_day_offset_days >= 0
    AND reminder_before_last_day_offset_days >= 0
  )
);

GRANT SELECT ON public.retest_config TO anon, authenticated;
GRANT ALL ON public.retest_config TO service_role;

ALTER TABLE public.retest_config ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone reads retest config" ON public.retest_config
  FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Admins change retest config" ON public.retest_config
  FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins create retest config" ON public.retest_config
  FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER retest_config_touch BEFORE UPDATE ON public.retest_config
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_date();

-- 3. Per-marker retest intervals, keyed by catalogue marker, with the catalogue
--    default kept beside the editable value so every row can be reset.
CREATE TABLE public.retest_settings (
  id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  marker_id text NOT NULL UNIQUE REFERENCES public.markers(id) ON DELETE CASCADE,
  interval_weeks_needs_attention integer NOT NULL,
  interval_weeks_slightly_outside integer NOT NULL,
  window_days integer NOT NULL DEFAULT 5,
  default_interval_weeks_needs_attention integer NOT NULL,
  default_interval_weeks_slightly_outside integer NOT NULL,
  default_window_days integer NOT NULL DEFAULT 5,
  created_date timestamp with time zone NOT NULL DEFAULT now(),
  updated_date timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT retest_settings_intervals CHECK (
    interval_weeks_needs_attention >= 1
    AND interval_weeks_slightly_outside >= 1
    AND window_days >= 1
    AND default_interval_weeks_needs_attention >= 1
    AND default_interval_weeks_slightly_outside >= 1
    AND default_window_days >= 1
  )
);

GRANT SELECT ON public.retest_settings TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.retest_settings TO authenticated;
GRANT ALL ON public.retest_settings TO service_role;

ALTER TABLE public.retest_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone reads retest settings" ON public.retest_settings
  FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Admins insert retest settings" ON public.retest_settings
  FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins update retest settings" ON public.retest_settings
  FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins delete retest settings" ON public.retest_settings
  FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER retest_settings_touch BEFORE UPDATE ON public.retest_settings
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_date();

-- 4. Which markers belong to which retest package, with the status and value
--    the member saw when the package was planned.
CREATE TABLE public.retest_package_items (
  id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  event_id text NOT NULL REFERENCES public.test_reminders(id) ON DELETE CASCADE,
  marker_id text NOT NULL,
  marker_name text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT '',
  value numeric,
  unit text,
  state text NOT NULL DEFAULT 'ACTIVE',
  done_result_id text,
  done_date date,
  created_by_id uuid NOT NULL DEFAULT auth.uid(),
  created_by text,
  created_date timestamp with time zone NOT NULL DEFAULT now(),
  updated_date timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT retest_package_items_state CHECK (state IN ('ACTIVE', 'DONE', 'REMOVED'))
);

CREATE INDEX retest_package_items_event_idx ON public.retest_package_items (event_id);
CREATE INDEX retest_package_items_marker_idx ON public.retest_package_items (marker_id, state);
CREATE INDEX retest_package_items_owner_idx ON public.retest_package_items (created_by_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.retest_package_items TO authenticated;
GRANT ALL ON public.retest_package_items TO service_role;

ALTER TABLE public.retest_package_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owner reads retest package items" ON public.retest_package_items
  FOR SELECT TO authenticated USING (created_by_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Owner creates retest package items" ON public.retest_package_items
  FOR INSERT TO authenticated WITH CHECK (created_by_id = auth.uid());
CREATE POLICY "Owner updates retest package items" ON public.retest_package_items
  FOR UPDATE TO authenticated USING (created_by_id = auth.uid() OR public.has_role(auth.uid(), 'admin')) WITH CHECK (created_by_id = auth.uid());
CREATE POLICY "Owner deletes retest package items" ON public.retest_package_items
  FOR DELETE TO authenticated USING (created_by_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER retest_package_items_touch BEFORE UPDATE ON public.retest_package_items
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_date();

-- 5. A saved result settles its package: the marker is done, or dropped when it
--    came back inside the range, and a package with nothing left to do is closed
--    and its remaining reminders cancelled. Never blocks saving a result.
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
     SET state = CASE WHEN NEW.status = 'OPTIMAL' THEN 'REMOVED' ELSE 'DONE' END,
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

CREATE TRIGGER test_results_sync_retest AFTER INSERT ON public.test_results
  FOR EACH ROW EXECUTE FUNCTION public.sync_retest_packages_for_result();