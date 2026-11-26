ALTER TABLE public.retest_config ADD COLUMN IF NOT EXISTS reminder_week_before_offset_days integer NOT NULL DEFAULT 7;
ALTER TABLE public.retest_config ADD COLUMN IF NOT EXISTS reminder_time text NOT NULL DEFAULT '09:00';

CREATE OR REPLACE FUNCTION public.log_audit(_action text, _detail text DEFAULT NULL, _device text DEFAULT NULL)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF _action NOT IN ('sign_in','sign_in_failed','consent_change','data_export','deletion_requested','deletion_cancelled','report_deleted','permission_denied','sign_out_all','schedule_deleted') THEN
    RAISE EXCEPTION 'Unknown audit action';
  END IF;
  IF auth.uid() IS NULL AND _action <> 'sign_in_failed' THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;
  INSERT INTO public.audit_log(user_id, action, detail, device)
  VALUES (auth.uid(), _action, CASE WHEN auth.uid() IS NULL THEN NULL ELSE left(_detail, 200) END, left(_device, 20));
END $$;