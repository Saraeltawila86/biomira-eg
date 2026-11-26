CREATE TABLE public.consent_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  consent_type text NOT NULL CHECK (consent_type IN ('terms','privacy','health_data','ai_processing','age_18','marketing','analytics','ai_image_notice')),
  status text NOT NULL CHECK (status IN ('granted','withdrawn')),
  version text NOT NULL,
  language text,
  app_version text,
  text_shown text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX consent_records_user_idx ON public.consent_records(user_id, consent_type, created_at DESC);
GRANT SELECT, INSERT ON public.consent_records TO authenticated;
GRANT ALL ON public.consent_records TO service_role;
ALTER TABLE public.consent_records ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owner reads consents" ON public.consent_records FOR SELECT TO authenticated USING (user_id = auth.uid() OR public.has_role(auth.uid(),'admin'));
CREATE POLICY "Owner adds consents" ON public.consent_records FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());

CREATE TABLE public.privacy_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  user_email text,
  request_type text NOT NULL CHECK (request_type IN ('access','correction','restriction','objection','complaint','problem','other')),
  message text NOT NULL CHECK (char_length(message) BETWEEN 1 AND 2000),
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open','in_progress','closed')),
  due_date date NOT NULL DEFAULT (current_date + 30),
  admin_note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.privacy_requests TO authenticated;
GRANT ALL ON public.privacy_requests TO service_role;
ALTER TABLE public.privacy_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owner or admin reads requests" ON public.privacy_requests FOR SELECT TO authenticated USING (user_id = auth.uid() OR public.has_role(auth.uid(),'admin'));
CREATE POLICY "Owner files requests" ON public.privacy_requests FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid() AND status = 'open');
CREATE POLICY "Admin updates requests" ON public.privacy_requests FOR UPDATE TO authenticated USING (public.has_role(auth.uid(),'admin'));

CREATE TABLE public.account_deletions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  user_hash text,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','cancelled','completed')),
  requested_at timestamptz NOT NULL DEFAULT now(),
  purge_after timestamptz NOT NULL DEFAULT (now() + interval '14 days'),
  completed_at timestamptz
);
GRANT SELECT ON public.account_deletions TO authenticated;
GRANT ALL ON public.account_deletions TO service_role;
ALTER TABLE public.account_deletions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owner or admin reads deletions" ON public.account_deletions FOR SELECT TO authenticated USING (user_id = auth.uid() OR public.has_role(auth.uid(),'admin'));

CREATE TABLE public.audit_log (
  id bigserial PRIMARY KEY,
  user_id uuid,
  action text NOT NULL,
  detail text,
  country text,
  device text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX audit_log_created_idx ON public.audit_log(created_at DESC);
GRANT SELECT ON public.audit_log TO authenticated;
GRANT ALL ON public.audit_log TO service_role;
ALTER TABLE public.audit_log ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins read audit log" ON public.audit_log FOR SELECT TO authenticated USING (public.has_role(auth.uid(),'admin'));

CREATE OR REPLACE FUNCTION public.log_audit(_action text, _detail text DEFAULT NULL, _device text DEFAULT NULL)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF _action NOT IN ('sign_in','sign_in_failed','consent_change','data_export','deletion_requested','deletion_cancelled','report_deleted','permission_denied','sign_out_all') THEN
    RAISE EXCEPTION 'Unknown audit action';
  END IF;
  INSERT INTO public.audit_log(user_id, action, detail, device)
  VALUES (auth.uid(), _action, left(_detail, 200), left(_device, 20));
END $$;
REVOKE ALL ON FUNCTION public.log_audit(text,text,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.log_audit(text,text,text) TO authenticated;

CREATE TABLE public.ai_processing_log (
  id bigserial PRIMARY KEY,
  user_id uuid NOT NULL,
  feature text NOT NULL,
  provider text NOT NULL,
  model text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.ai_processing_log TO authenticated;
GRANT ALL ON public.ai_processing_log TO service_role;
ALTER TABLE public.ai_processing_log ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owner or admin reads ai log" ON public.ai_processing_log FOR SELECT TO authenticated USING (user_id = auth.uid() OR public.has_role(auth.uid(),'admin'));

CREATE TABLE public.incidents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  discovered_at date NOT NULL,
  affected_data text NOT NULL,
  actions_taken text,
  regulator_notified boolean NOT NULL DEFAULT false,
  users_notified boolean NOT NULL DEFAULT false,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.incidents TO authenticated;
GRANT ALL ON public.incidents TO service_role;
ALTER TABLE public.incidents ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins manage incidents" ON public.incidents FOR ALL TO authenticated USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));

-- Admins no longer see members' health data.
DROP POLICY "Owner or admin reads results" ON public.test_results;
DROP POLICY "Owner or admin deletes results" ON public.test_results;
DROP POLICY "Owner or admin updates results" ON public.test_results;
CREATE POLICY "Owner reads results" ON public.test_results FOR SELECT TO authenticated USING (created_by_id = auth.uid());
CREATE POLICY "Owner deletes results" ON public.test_results FOR DELETE TO authenticated USING (created_by_id = auth.uid());
CREATE POLICY "Owner updates results" ON public.test_results FOR UPDATE TO authenticated USING (created_by_id = auth.uid());
DROP POLICY "Owner or admin reads reminders" ON public.test_reminders;
DROP POLICY "Owner or admin deletes reminders" ON public.test_reminders;
DROP POLICY "Owner or admin updates reminders" ON public.test_reminders;
CREATE POLICY "Owner reads reminders" ON public.test_reminders FOR SELECT TO authenticated USING (created_by_id = auth.uid());
CREATE POLICY "Owner deletes reminders" ON public.test_reminders FOR DELETE TO authenticated USING (created_by_id = auth.uid());
CREATE POLICY "Owner updates reminders" ON public.test_reminders FOR UPDATE TO authenticated USING (created_by_id = auth.uid());
DROP POLICY "Owner reads retest package items" ON public.retest_package_items;
DROP POLICY "Owner updates retest package items" ON public.retest_package_items;
DROP POLICY "Owner deletes retest package items" ON public.retest_package_items;
CREATE POLICY "Owner reads retest package items" ON public.retest_package_items FOR SELECT TO authenticated USING (created_by_id = auth.uid());
CREATE POLICY "Owner updates retest package items" ON public.retest_package_items FOR UPDATE TO authenticated USING (created_by_id = auth.uid());
CREATE POLICY "Owner deletes retest package items" ON public.retest_package_items FOR DELETE TO authenticated USING (created_by_id = auth.uid());