CREATE TABLE public.ai_usage_counters (scope text NOT NULL, window_start timestamptz NOT NULL, requests integer NOT NULL CHECK (requests >= 0), PRIMARY KEY (scope, window_start));
GRANT ALL ON public.ai_usage_counters TO service_role;
ALTER TABLE public.ai_usage_counters ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ai_usage_counters FROM anon, authenticated;
CREATE FUNCTION public.consume_ai_allowance() RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid uuid := auth.uid(); minute_start timestamptz := date_trunc('minute', now()); day_start timestamptz := date_trunc('day', now() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC'; item record; used integer;
BEGIN
IF uid IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
PERFORM pg_advisory_xact_lock(73021081);
FOR item IN SELECT * FROM (VALUES ('user-minute:' || uid::text, minute_start, 2, 'minute'), ('user-day:' || uid::text, day_start, 20, 'day'), ('global-minute', minute_start, 5, 'minute'), ('global-day', day_start, 200, 'day')) AS limits(scope, starts, cap, reason) LOOP
SELECT requests INTO used FROM public.ai_usage_counters WHERE scope = item.scope AND window_start = item.starts;
IF coalesce(used, 0) >= item.cap THEN RETURN item.reason; END IF;
END LOOP;
FOR item IN SELECT * FROM (VALUES ('user-minute:' || uid::text, minute_start), ('user-day:' || uid::text, day_start), ('global-minute', minute_start), ('global-day', day_start)) AS windows(scope, starts) LOOP
INSERT INTO public.ai_usage_counters(scope, window_start, requests) VALUES(item.scope, item.starts, 1) ON CONFLICT(scope, window_start) DO UPDATE SET requests = ai_usage_counters.requests + 1;
END LOOP;
DELETE FROM public.ai_usage_counters WHERE window_start < day_start - interval '2 days';
RETURN 'ok';
END $$;
REVOKE ALL ON FUNCTION public.consume_ai_allowance() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.consume_ai_allowance() TO authenticated;