-- Migration: Multi-tenant SaaS CRM schema + RLS
-- Notes:
-- 1) Uses Supabase Auth users from auth.users (UUID).

create extension if not exists pgcrypto;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create or replace function public.current_org_id()
returns uuid
language plpgsql
stable
as $$
declare
  claims jsonb;
  claim_value text;
begin
  claims := nullif(current_setting('request.jwt.claims', true), '')::jsonb;
  claim_value := coalesce(claims ->> 'org_id', nullif(current_setting('request.jwt.claim.org_id', true), ''));

  if claim_value is null then
    return null;
  end if;

  return claim_value::uuid;
exception
  when others then
    return null;
end;
$$;

create table if not exists public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.organization_members (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('admin', 'sales')),
  created_at timestamptz not null default now(),
  unique (organization_id, user_id)
);

create table if not exists public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.companies (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null,
  industry text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.contacts (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  company_id uuid not null references public.companies(id) on delete restrict,
  name text not null,
  email text,
  phone text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.pipeline_stages (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null,
  sort_order int not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, name)
);

create table if not exists public.deals (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  company_id uuid not null references public.companies(id) on delete restrict,
  contact_id uuid not null references public.contacts(id) on delete restrict,
  title text not null,
  deal_type text not null,
  description text,
  amount numeric(12,2) not null default 0,
  stage_id uuid not null references public.pipeline_stages(id) on delete restrict,
  status text not null default 'open' check (status in ('open', 'won', 'lost')),
  expected_close_date date,
  owner_user_id uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  deal_id uuid not null references public.deals(id) on delete cascade,
  title text not null,
  description text,
  due_date timestamptz not null,
  status text not null default 'pending' check (status in ('pending', 'completed')),
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high')),
  owner_user_id uuid not null references auth.users(id) on delete restrict,
  outcome_comment text,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint tasks_status_completion_chk check (
    (status = 'completed' and outcome_comment is not null and completed_at is not null)
    or
    (status = 'pending' and outcome_comment is null and completed_at is null)
  )
);

-- updated_at triggers
drop trigger if exists trg_profiles_set_updated_at on public.profiles;
create trigger trg_profiles_set_updated_at
before update on public.profiles
for each row
execute function public.set_updated_at();

drop trigger if exists trg_companies_set_updated_at on public.companies;
create trigger trg_companies_set_updated_at
before update on public.companies
for each row
execute function public.set_updated_at();

drop trigger if exists trg_contacts_set_updated_at on public.contacts;
create trigger trg_contacts_set_updated_at
before update on public.contacts
for each row
execute function public.set_updated_at();

drop trigger if exists trg_pipeline_stages_set_updated_at on public.pipeline_stages;
create trigger trg_pipeline_stages_set_updated_at
before update on public.pipeline_stages
for each row
execute function public.set_updated_at();

drop trigger if exists trg_deals_set_updated_at on public.deals;
create trigger trg_deals_set_updated_at
before update on public.deals
for each row
execute function public.set_updated_at();

drop trigger if exists trg_tasks_set_updated_at on public.tasks;
create trigger trg_tasks_set_updated_at
before update on public.tasks
for each row
execute function public.set_updated_at();

-- indexes
create index if not exists idx_organization_members_organization_id on public.organization_members (organization_id);
create index if not exists idx_organization_members_user_id on public.organization_members (user_id);

create index if not exists idx_companies_organization_id on public.companies (organization_id);

create index if not exists idx_contacts_organization_id on public.contacts (organization_id);
create index if not exists idx_contacts_org_company on public.contacts (organization_id, company_id);

create index if not exists idx_pipeline_stages_organization_id on public.pipeline_stages (organization_id);
create index if not exists idx_pipeline_stages_org_sort on public.pipeline_stages (organization_id, sort_order);

create index if not exists idx_deals_organization_id on public.deals (organization_id);
create index if not exists idx_deals_org_status on public.deals (organization_id, status);
create index if not exists idx_deals_org_stage on public.deals (organization_id, stage_id);
create index if not exists idx_deals_org_owner on public.deals (organization_id, owner_user_id);

create index if not exists idx_tasks_organization_id on public.tasks (organization_id);
create index if not exists idx_tasks_org_owner on public.tasks (organization_id, owner_user_id);
create index if not exists idx_tasks_org_status on public.tasks (organization_id, status);
create index if not exists idx_tasks_org_due_date on public.tasks (organization_id, due_date);
create index if not exists idx_tasks_org_deal on public.tasks (organization_id, deal_id);

-- RLS helpers
create or replace function public.is_org_member(org_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.organization_members m
    where m.organization_id = org_id
      and m.user_id = auth.uid()
  );
$$;

create or replace function public.is_org_admin(org_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.organization_members m
    where m.organization_id = org_id
      and m.user_id = auth.uid()
      and m.role = 'admin'
  );
$$;

revoke all on function public.is_org_member(uuid) from public;
revoke all on function public.is_org_admin(uuid) from public;
revoke all on function public.current_org_id() from public;
grant execute on function public.is_org_member(uuid) to authenticated;
grant execute on function public.is_org_admin(uuid) to authenticated;
grant execute on function public.current_org_id() to authenticated;

-- Enable RLS
alter table public.organizations enable row level security;
alter table public.organization_members enable row level security;
alter table public.profiles enable row level security;
alter table public.companies enable row level security;
alter table public.contacts enable row level security;
alter table public.pipeline_stages enable row level security;
alter table public.deals enable row level security;
alter table public.tasks enable row level security;

-- organizations policies
drop policy if exists organizations_select_member on public.organizations;
create policy organizations_select_member
on public.organizations
for select
using (public.is_org_member(id));

drop policy if exists organizations_insert_authenticated on public.organizations;
create policy organizations_insert_authenticated
on public.organizations
for insert
to authenticated
with check (auth.uid() is not null);

drop policy if exists organizations_update_admin on public.organizations;
create policy organizations_update_admin
on public.organizations
for update
using (public.is_org_admin(id))
with check (public.is_org_admin(id));

drop policy if exists organizations_delete_admin on public.organizations;
create policy organizations_delete_admin
on public.organizations
for delete
using (public.is_org_admin(id));

-- organization_members policies
drop policy if exists organization_members_select_self_or_admin on public.organization_members;
create policy organization_members_select_self_or_admin
on public.organization_members
for select
using (
  user_id = auth.uid()
  or public.is_org_admin(organization_id)
);

drop policy if exists organization_members_insert_admin_or_first_admin on public.organization_members;
create policy organization_members_insert_admin_or_first_admin
on public.organization_members
for insert
to authenticated
with check (
  public.is_org_admin(organization_id)
  or (
    user_id = auth.uid()
    and role = 'admin'
    and not exists (
      select 1
      from public.organization_members existing
      where existing.organization_id = organization_members.organization_id
    )
  )
);

drop policy if exists organization_members_update_admin on public.organization_members;
create policy organization_members_update_admin
on public.organization_members
for update
using (public.is_org_admin(organization_id))
with check (public.is_org_admin(organization_id));

drop policy if exists organization_members_delete_admin on public.organization_members;
create policy organization_members_delete_admin
on public.organization_members
for delete
using (public.is_org_admin(organization_id));

-- profiles policies
drop policy if exists profiles_select_own on public.profiles;
create policy profiles_select_own
on public.profiles
for select
using (user_id = auth.uid());

drop policy if exists profiles_insert_own on public.profiles;
create policy profiles_insert_own
on public.profiles
for insert
to authenticated
with check (user_id = auth.uid());

drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own
on public.profiles
for update
using (user_id = auth.uid())
with check (user_id = auth.uid());

-- companies policies
drop policy if exists companies_select_member on public.companies;
create policy companies_select_member
on public.companies
for select
using (public.is_org_member(organization_id));

drop policy if exists companies_insert_member on public.companies;
create policy companies_insert_member
on public.companies
for insert
to authenticated
with check (public.is_org_member(organization_id));

drop policy if exists companies_update_member on public.companies;
create policy companies_update_member
on public.companies
for update
using (public.is_org_member(organization_id))
with check (public.is_org_member(organization_id));

drop policy if exists companies_delete_member on public.companies;
create policy companies_delete_member
on public.companies
for delete
using (public.is_org_member(organization_id));

-- contacts policies
drop policy if exists contacts_select_member on public.contacts;
create policy contacts_select_member
on public.contacts
for select
using (public.is_org_member(organization_id));

drop policy if exists contacts_insert_member on public.contacts;
create policy contacts_insert_member
on public.contacts
for insert
to authenticated
with check (public.is_org_member(organization_id));

drop policy if exists contacts_update_member on public.contacts;
create policy contacts_update_member
on public.contacts
for update
using (public.is_org_member(organization_id))
with check (public.is_org_member(organization_id));

drop policy if exists contacts_delete_member on public.contacts;
create policy contacts_delete_member
on public.contacts
for delete
using (public.is_org_member(organization_id));

-- pipeline_stages policies
drop policy if exists pipeline_stages_select_member on public.pipeline_stages;
create policy pipeline_stages_select_member
on public.pipeline_stages
for select
using (public.is_org_member(organization_id));

drop policy if exists pipeline_stages_insert_member on public.pipeline_stages;
create policy pipeline_stages_insert_member
on public.pipeline_stages
for insert
to authenticated
with check (public.is_org_member(organization_id));

drop policy if exists pipeline_stages_update_member on public.pipeline_stages;
create policy pipeline_stages_update_member
on public.pipeline_stages
for update
using (public.is_org_member(organization_id))
with check (public.is_org_member(organization_id));

drop policy if exists pipeline_stages_delete_member on public.pipeline_stages;
create policy pipeline_stages_delete_member
on public.pipeline_stages
for delete
using (public.is_org_member(organization_id));

-- deals policies (admin can update all in org; sales limited to own rows)
drop policy if exists deals_select_member on public.deals;
create policy deals_select_member
on public.deals
for select
using (public.is_org_member(organization_id));

drop policy if exists deals_insert_member on public.deals;
create policy deals_insert_member
on public.deals
for insert
to authenticated
with check (public.is_org_member(organization_id));

drop policy if exists deals_update_admin_or_owner on public.deals;
create policy deals_update_admin_or_owner
on public.deals
for update
using (
  public.is_org_admin(organization_id)
  or (public.is_org_member(organization_id) and owner_user_id = auth.uid())
)
with check (
  public.is_org_admin(organization_id)
  or (public.is_org_member(organization_id) and owner_user_id = auth.uid())
);

drop policy if exists deals_delete_admin_or_owner on public.deals;
create policy deals_delete_admin_or_owner
on public.deals
for delete
using (
  public.is_org_admin(organization_id)
  or (public.is_org_member(organization_id) and owner_user_id = auth.uid())
);

-- tasks policies (admin can update all in org; sales limited to own rows)
drop policy if exists tasks_select_member on public.tasks;
create policy tasks_select_member
on public.tasks
for select
using (public.is_org_member(organization_id));

drop policy if exists tasks_insert_member on public.tasks;
create policy tasks_insert_member
on public.tasks
for insert
to authenticated
with check (public.is_org_member(organization_id));

drop policy if exists tasks_update_admin_or_owner on public.tasks;
create policy tasks_update_admin_or_owner
on public.tasks
for update
using (
  public.is_org_admin(organization_id)
  or (public.is_org_member(organization_id) and owner_user_id = auth.uid())
)
with check (
  public.is_org_admin(organization_id)
  or (public.is_org_member(organization_id) and owner_user_id = auth.uid())
);

drop policy if exists tasks_delete_admin_or_owner on public.tasks;
create policy tasks_delete_admin_or_owner
on public.tasks
for delete
using (
  public.is_org_admin(organization_id)
  or (public.is_org_member(organization_id) and owner_user_id = auth.uid())
);

-- ============================================================
-- Seed data intentionally omitted.
-- ============================================================
-- Create real tenant data via app workflows or a dedicated seed script.
