
-- ============ Roles ============
create type public.app_role as enum ('admin', 'user');

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  role public.app_role not null,
  unique (user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.user_roles where user_id = _user_id and role = _role) $$;

create policy "Users read own roles" on public.user_roles for select to authenticated
  using (user_id = auth.uid() or public.has_role(auth.uid(), 'admin'));

-- ============ Shared updated_date trigger ============
create or replace function public.touch_updated_date()
returns trigger language plpgsql set search_path = public
as $$ begin new.updated_date = now(); return new; end $$;

-- ============ Profiles ============
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text,
  language text check (language in ('en','ar')),
  currency text,
  date_of_birth date,
  gender text check (gender in ('male','female')),
  legacy_id text unique,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now()
);
grant select on public.profiles to authenticated;
grant update (full_name, language, currency, date_of_birth, gender) on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;
create policy "Users read own profile" on public.profiles for select to authenticated using (id = auth.uid());
create policy "Users update own profile" on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
create trigger profiles_touch before update on public.profiles for each row execute function public.touch_updated_date();

-- ============ Legacy (Base44) users, server-only ============
create table public.legacy_users (
  legacy_id text primary key,
  email text not null,
  full_name text,
  role text,
  language text,
  currency text,
  date_of_birth date,
  gender text,
  created_date timestamptz,
  claimed_by uuid,
  claimed_at timestamptz
);
create index legacy_users_email_idx on public.legacy_users (lower(email));
grant all on public.legacy_users to service_role;
alter table public.legacy_users enable row level security;

-- ============ Markers (public catalogue) ============
create table public.markers (
  id text primary key default gen_random_uuid()::text,
  name text not null,
  subtitle text,
  category text not null check (category in ('Core','Lipids','Nutrients')),
  subcategory text,
  unit text not null,
  optimal_lower numeric,
  optimal_upper numeric,
  suboptimal_lower numeric,
  suboptimal_upper numeric,
  icon text,
  icon_bg text,
  icon_color text,
  display_order numeric default 0,
  good_direction text default 'neutral' check (good_direction in ('increase_good','increase_bad','neutral')),
  created_by_id uuid,
  created_by text,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now()
);
grant select on public.markers to anon, authenticated;
grant insert, update, delete on public.markers to authenticated;
grant all on public.markers to service_role;
alter table public.markers enable row level security;
create policy "Anyone reads markers" on public.markers for select to anon, authenticated using (true);
create policy "Admins insert markers" on public.markers for insert to authenticated with check (public.has_role(auth.uid(),'admin'));
create policy "Admins update markers" on public.markers for update to authenticated using (public.has_role(auth.uid(),'admin'));
create policy "Admins delete markers" on public.markers for delete to authenticated using (public.has_role(auth.uid(),'admin'));
create trigger markers_touch before update on public.markers for each row execute function public.touch_updated_date();

-- ============ Test results ============
create table public.test_results (
  id text primary key default gen_random_uuid()::text,
  marker_id text,
  marker_name text not null,
  subtitle text,
  category text,
  value numeric not null,
  unit text not null,
  test_date date not null,
  status text check (status in ('OPTIMAL','SLIGHTLY_OUTSIDE','NEEDS_ATTENTION')),
  source text default 'MANUAL' check (source in ('MANUAL','OCR_CAMERA','OCR_UPLOAD','LAB_INTEGRATION')),
  laboratory_name text,
  notes text,
  lower_limit numeric,
  upper_limit numeric,
  reference_type text check (reference_type in ('max','min','range','categorized')),
  reference_label text,
  category_used text,
  full_reference_text text,
  reference_uncertain boolean default false,
  reference_range text,
  reference_categories jsonb,
  uncertain boolean default false,
  range_source text default 'report' check (range_source in ('report','standard','manual')),
  attachment_url text,
  reference_lower numeric,
  reference_upper numeric,
  reference_tiers jsonb,
  tier_label text,
  created_by_id uuid default auth.uid(),
  created_by text,
  legacy_created_by_id text,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now()
);
create index test_results_owner_idx on public.test_results (created_by_id, test_date desc);
create index test_results_legacy_idx on public.test_results (legacy_created_by_id);
grant select, insert, update, delete on public.test_results to authenticated;
grant all on public.test_results to service_role;
alter table public.test_results enable row level security;
create policy "Owner or admin reads results" on public.test_results for select to authenticated
  using (created_by_id = auth.uid() or public.has_role(auth.uid(),'admin'));
create policy "Owner creates results" on public.test_results for insert to authenticated
  with check (created_by_id = auth.uid());
create policy "Owner or admin updates results" on public.test_results for update to authenticated
  using (created_by_id = auth.uid() or public.has_role(auth.uid(),'admin'));
create policy "Owner or admin deletes results" on public.test_results for delete to authenticated
  using (created_by_id = auth.uid() or public.has_role(auth.uid(),'admin'));
create trigger test_results_touch before update on public.test_results for each row execute function public.touch_updated_date();

-- ============ Test reminders ============
create table public.test_reminders (
  id text primary key default gen_random_uuid()::text,
  marker_name text not null,
  test_date date not null,
  test_time text,
  status text default 'UPCOMING' check (status in ('UPCOMING','DUE','OVERDUE','COMPLETED','DISMISSED')),
  status_label text,
  created_by_id uuid default auth.uid(),
  created_by text,
  legacy_created_by_id text,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now()
);
create index test_reminders_owner_idx on public.test_reminders (created_by_id, test_date);
grant select, insert, update, delete on public.test_reminders to authenticated;
grant all on public.test_reminders to service_role;
alter table public.test_reminders enable row level security;
create policy "Owner or admin reads reminders" on public.test_reminders for select to authenticated
  using (created_by_id = auth.uid() or public.has_role(auth.uid(),'admin'));
create policy "Owner creates reminders" on public.test_reminders for insert to authenticated
  with check (created_by_id = auth.uid());
create policy "Owner or admin updates reminders" on public.test_reminders for update to authenticated
  using (created_by_id = auth.uid() or public.has_role(auth.uid(),'admin'));
create policy "Owner or admin deletes reminders" on public.test_reminders for delete to authenticated
  using (created_by_id = auth.uid() or public.has_role(auth.uid(),'admin'));
create trigger test_reminders_touch before update on public.test_reminders for each row execute function public.touch_updated_date();

-- ============ Insights (AI cache) ============
create table public.insights (
  id text primary key default gen_random_uuid()::text,
  scope text not null check (scope in ('marker','collective')),
  marker_id text,
  input_fingerprint text not null,
  payload jsonb,
  generated_at text,
  language text check (language in ('en','ar')),
  created_by_id uuid default auth.uid(),
  created_by text,
  legacy_created_by_id text,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now()
);
create index insights_owner_idx on public.insights (created_by_id, scope, marker_id);
grant select, insert, update, delete on public.insights to authenticated;
grant all on public.insights to service_role;
alter table public.insights enable row level security;
create policy "Owner reads insights" on public.insights for select to authenticated using (created_by_id = auth.uid());
create policy "Owner creates insights" on public.insights for insert to authenticated with check (created_by_id = auth.uid());
create policy "Owner updates insights" on public.insights for update to authenticated using (created_by_id = auth.uid());
create policy "Owner deletes insights" on public.insights for delete to authenticated using (created_by_id = auth.uid());
create trigger insights_touch before update on public.insights for each row execute function public.touch_updated_date();

-- ============ Terms acceptances ============
create table public.terms_acceptances (
  id text primary key default gen_random_uuid()::text,
  user_id uuid,
  user_email text,
  version text not null,
  accepted_at text not null,
  language text check (language in ('en','ar')),
  created_by_id uuid default auth.uid(),
  created_by text,
  legacy_created_by_id text,
  legacy_user_id text,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now()
);
create index terms_owner_idx on public.terms_acceptances (created_by_id, version);
grant select, insert, update, delete on public.terms_acceptances to authenticated;
grant all on public.terms_acceptances to service_role;
alter table public.terms_acceptances enable row level security;
create policy "Owner or admin reads terms" on public.terms_acceptances for select to authenticated
  using (created_by_id = auth.uid() or public.has_role(auth.uid(),'admin'));
create policy "Owner records terms" on public.terms_acceptances for insert to authenticated
  with check (created_by_id = auth.uid() and (user_id is null or user_id = auth.uid()));
create policy "Admins update terms" on public.terms_acceptances for update to authenticated using (public.has_role(auth.uid(),'admin'));
create policy "Admins delete terms" on public.terms_acceptances for delete to authenticated using (public.has_role(auth.uid(),'admin'));
create trigger terms_touch before update on public.terms_acceptances for each row execute function public.touch_updated_date();

-- ============ Subscriptions ============
create table public.subscriptions (
  id text primary key default gen_random_uuid()::text,
  user_id uuid,
  legacy_user_id text,
  plan text not null check (plan in ('trial','plan_2y','plan_5y')),
  status text not null default 'pending' check (status in ('pending','active','expired','canceled')),
  payment_status text default 'none' check (payment_status in ('none','pending','paid','failed')),
  started_date date,
  ends_date date,
  amount_usd numeric,
  billed_currency text,
  provider text default 'xpay',
  transaction_uuid text,
  transaction_id text,
  created_by_id uuid,
  created_by text,
  legacy_created_by_id text,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now()
);
create index subscriptions_user_idx on public.subscriptions (user_id, created_date desc);
create index subscriptions_tx_idx on public.subscriptions (transaction_uuid);
grant select on public.subscriptions to authenticated;
grant all on public.subscriptions to service_role;
alter table public.subscriptions enable row level security;
create policy "Owner or admin reads subscriptions" on public.subscriptions for select to authenticated
  using (user_id = auth.uid() or public.has_role(auth.uid(),'admin'));
create trigger subscriptions_touch before update on public.subscriptions for each row execute function public.touch_updated_date();

-- ============ Admin portal accounts ============
create table public.admin_accounts (
  id text primary key default gen_random_uuid()::text,
  email text not null,
  role text not null default 'admin' check (role in ('owner','admin')),
  status text not null default 'active' check (status in ('active','disabled')),
  note text,
  created_by_id uuid,
  created_by text,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now()
);
create unique index admin_accounts_email_idx on public.admin_accounts (lower(email));
grant select on public.admin_accounts to authenticated;
grant all on public.admin_accounts to service_role;
alter table public.admin_accounts enable row level security;
create policy "Admins read admin accounts" on public.admin_accounts for select to authenticated using (public.has_role(auth.uid(),'admin'));
create trigger admin_accounts_touch before update on public.admin_accounts for each row execute function public.touch_updated_date();

-- ============ Published + draft app configuration ============
create table public.app_config (
  id text primary key default gen_random_uuid()::text,
  config jsonb,
  published_at text,
  published_by text,
  created_by_id uuid,
  created_by text,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now()
);
grant select on public.app_config to anon, authenticated;
grant all on public.app_config to service_role;
alter table public.app_config enable row level security;
create policy "Anyone reads published config" on public.app_config for select to anon, authenticated using (true);
create trigger app_config_touch before update on public.app_config for each row execute function public.touch_updated_date();

create table public.app_config_draft (
  id text primary key default gen_random_uuid()::text,
  config jsonb,
  updated_by text,
  created_by_id uuid,
  created_by text,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now()
);
grant all on public.app_config_draft to service_role;
alter table public.app_config_draft enable row level security;
create trigger app_config_draft_touch before update on public.app_config_draft for each row execute function public.touch_updated_date();

-- ============ Exchange-rate cache (server only) ============
create table public.exchange_rates (
  id text primary key default gen_random_uuid()::text,
  base text not null default 'USD',
  rates jsonb not null,
  fetched_at text,
  created_date timestamptz not null default now(),
  updated_date timestamptz not null default now()
);
grant all on public.exchange_rates to service_role;
alter table public.exchange_rates enable row level security;
create trigger exchange_rates_touch before update on public.exchange_rates for each row execute function public.touch_updated_date();

-- ============ Legacy account claim ============
-- Links a verified Lovable account to its imported Base44 identity (matched by verified email)
-- and hands over ownership of that user's imported records.
create or replace function public.claim_legacy_for_user(_uid uuid)
returns text language plpgsql security definer set search_path = public
as $$
declare
  _email text;
  _confirmed timestamptz;
  _legacy public.legacy_users%rowtype;
  _count int;
begin
  select email, email_confirmed_at into _email, _confirmed from auth.users where id = _uid;
  if _email is null or _confirmed is null then return null; end if;

  select count(*) into _count from public.legacy_users where lower(email) = lower(_email) and claimed_by is null;
  if _count <> 1 then return null; end if;
  select * into _legacy from public.legacy_users where lower(email) = lower(_email) and claimed_by is null;

  update public.legacy_users set claimed_by = _uid, claimed_at = now() where legacy_id = _legacy.legacy_id;

  update public.profiles set
    legacy_id = _legacy.legacy_id,
    full_name = coalesce(full_name, _legacy.full_name),
    language = coalesce(language, case when _legacy.language in ('en','ar') then _legacy.language end),
    currency = coalesce(currency, _legacy.currency),
    date_of_birth = coalesce(date_of_birth, _legacy.date_of_birth),
    gender = coalesce(gender, case when _legacy.gender in ('male','female') then _legacy.gender end)
  where id = _uid;

  update public.test_results set created_by_id = _uid where legacy_created_by_id = _legacy.legacy_id and created_by_id is null;
  update public.test_reminders set created_by_id = _uid where legacy_created_by_id = _legacy.legacy_id and created_by_id is null;
  update public.insights set created_by_id = _uid where legacy_created_by_id = _legacy.legacy_id and created_by_id is null;
  update public.terms_acceptances set created_by_id = _uid, user_id = _uid
    where (legacy_created_by_id = _legacy.legacy_id or legacy_user_id = _legacy.legacy_id) and created_by_id is null;
  update public.subscriptions set user_id = _uid, created_by_id = _uid
    where (legacy_user_id = _legacy.legacy_id or legacy_created_by_id = _legacy.legacy_id) and user_id is null;

  if _legacy.role = 'admin' then
    insert into public.user_roles (user_id, role) values (_uid, 'admin') on conflict do nothing;
  end if;
  return _legacy.legacy_id;
end $$;
revoke all on function public.claim_legacy_for_user(uuid) from public, anon, authenticated;

create or replace function public.claim_my_legacy_account()
returns text language sql security definer set search_path = public
as $$ select public.claim_legacy_for_user(auth.uid()) $$;
revoke all on function public.claim_my_legacy_account() from public, anon;
grant execute on function public.claim_my_legacy_account() to authenticated;

-- ============ New-user + email-confirmation hooks ============
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public
as $$
declare
  _meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
begin
  insert into public.profiles (id, email, full_name, language, date_of_birth, gender)
  values (
    new.id,
    new.email,
    coalesce(_meta->>'full_name', _meta->>'name'),
    case when _meta->>'language' in ('en','ar') then _meta->>'language' end,
    case when coalesce(_meta->>'date_of_birth','') ~ '^\d{4}-\d{2}-\d{2}$' then (_meta->>'date_of_birth')::date end,
    case when _meta->>'gender' in ('male','female') then _meta->>'gender' end
  )
  on conflict (id) do nothing;

  insert into public.user_roles (user_id, role) values (new.id, 'user') on conflict do nothing;

  if coalesce(_meta->>'terms_version','') <> '' then
    insert into public.terms_acceptances (user_id, user_email, version, accepted_at, language, created_by_id, created_by)
    values (new.id, new.email, _meta->>'terms_version', coalesce(_meta->>'terms_accepted_at', now()::text),
      case when _meta->>'language' in ('en','ar') then _meta->>'language' end, new.id, new.email);
  end if;

  if new.email_confirmed_at is not null then
    perform public.claim_legacy_for_user(new.id);
  end if;
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.handle_user_confirmed()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  if new.email_confirmed_at is not null and old.email_confirmed_at is null then
    perform public.claim_legacy_for_user(new.id);
  end if;
  return new;
end $$;

create trigger on_auth_user_confirmed after update of email_confirmed_at on auth.users
  for each row execute function public.handle_user_confirmed();

-- ============ Realtime ============
alter publication supabase_realtime add table public.test_results;
alter publication supabase_realtime add table public.app_config;
