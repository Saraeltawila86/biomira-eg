
create policy "Users read own lab reports" on storage.objects for select to authenticated
  using (bucket_id = 'lab-reports' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "Users upload own lab reports" on storage.objects for insert to authenticated
  with check (bucket_id = 'lab-reports' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "Users delete own lab reports" on storage.objects for delete to authenticated
  using (bucket_id = 'lab-reports' and (storage.foldername(name))[1] = auth.uid()::text);
