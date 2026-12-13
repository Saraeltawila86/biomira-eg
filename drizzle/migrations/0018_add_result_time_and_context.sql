ALTER TABLE public.test_results
  ADD COLUMN test_time text,
  ADD COLUMN time_of_day text NOT NULL DEFAULT 'not_specified',
  ADD COLUMN context_tag text;

ALTER TABLE public.test_results
  ADD CONSTRAINT test_results_test_time_format CHECK (test_time IS NULL OR test_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  ADD CONSTRAINT test_results_time_of_day_valid CHECK (time_of_day IN ('morning', 'afternoon', 'evening', 'night', 'not_specified')),
  ADD CONSTRAINT test_results_context_tag_valid CHECK (context_tag IS NULL OR context_tag IN ('fasting', 'after_meal', 'random', 'before_medication', 'after_medication'));

COMMENT ON COLUMN public.test_results.test_time IS 'Local sample collection time in HH:MM format; never timezone-converted.';
COMMENT ON COLUMN public.test_results.time_of_day IS 'Optional sample period: morning, afternoon, evening, night, or not_specified.';
COMMENT ON COLUMN public.test_results.context_tag IS 'Optional measurement context such as fasting or after meal.';

CREATE OR REPLACE FUNCTION public.prevent_same_day_result_duplicate()
RETURNS trigger
LANGUAGE plpgsql
AS $function$
BEGIN
  IF NEW.marker_id IS NULL THEN
    RETURN NEW;
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.test_results existing
    WHERE existing.created_by_id = NEW.created_by_id
      AND existing.marker_id = NEW.marker_id
      AND existing.test_date = NEW.test_date
      AND existing.id <> NEW.id
      AND NOT (
        (
          NEW.test_time IS NOT NULL
          AND existing.test_time IS NOT NULL
          AND NEW.test_time <> existing.test_time
        )
        OR (
          NOT (
            NEW.test_time IS NOT NULL
            AND existing.test_time IS NOT NULL
            AND NEW.test_time = existing.test_time
          )
          AND NEW.time_of_day IN ('morning', 'afternoon', 'evening', 'night')
          AND existing.time_of_day IN ('morning', 'afternoon', 'evening', 'night')
          AND NEW.time_of_day <> existing.time_of_day
        )
      )
  ) THEN
    RAISE EXCEPTION 'Two results for the same marker and date need different confirmed times or time-of-day choices.';
  END IF;

  RETURN NEW;
END;
$function$;