-- Phase 1 foundation schema: identity, tenancy, authorization registry, projects, audit, notifications.
-- Authorization predicates, RLS policies and RPCs are defined in later migrations.

create extension if not exists pgcrypto with schema extensions;

create schema if not exists authz;
create schema if not exists private;

revoke all on schema authz from public;
revoke all on schema private from public;
grant usage on schema authz to authenticated, service_role;
grant usage on schema private to service_role;

-- Tables and functions created by postgres in public must be granted explicitly.
alter default privileges for role postgres in schema public revoke all on tables from anon, authenticated;
alter default privileges for role postgres in schema public revoke execute on functions from public, anon;

-- ---------------------------------------------------------------------------------------------
-- Internal helpers
-- ---------------------------------------------------------------------------------------------

create function private.set_updated_at() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- Raises a typed application error. Codes are mapped by src/lib/errors.ts.
create function private.fail(p_code text, p_hint text default null) returns void
language plpgsql
set search_path = ''
as $$
declare
  v_state text := case p_code
    when 'CCC_UNAUTHENTICATED' then '28000'
    when 'CCC_FORBIDDEN' then '42501'
    when 'CCC_MFA_REQUIRED' then '42501'
    when 'CCC_NOT_FOUND' then 'P0002'
    when 'CCC_CONFLICT' then '23505'
    when 'CCC_INVALID' then '22023'
    else 'P0001'
  end;
begin
  raise exception using message = p_code, errcode = v_state, hint = coalesce(p_hint, '');
end;
$$;

create function private.require_user() returns uuid
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    perform private.fail('CCC_UNAUTHENTICATED');
  end if;
  return v_uid;
end;
$$;

create function private.request_id() returns text
language sql
stable
set search_path = ''
as $$
  select nullif(current_setting('request.headers', true), '')::json ->> 'x-request-id';
$$;

-- ---------------------------------------------------------------------------------------------
-- Identity
-- ---------------------------------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  display_name text check (display_name is null or char_length(display_name) between 1 and 100),
  avatar_path text check (avatar_path is null or char_length(avatar_path) <= 300),
  time_zone text not null default 'UTC' check (char_length(time_zone) between 1 and 64),
  locale text not null default 'en' check (locale ~ '^[a-z]{2}(-[A-Z]{2})?$'),
  notification_preferences jsonb not null default '{"email": {"invitations": true, "membership": true, "security": true}, "in_app": {"invitations": true, "membership": true, "security": true}}'::jsonb
    check (jsonb_typeof(notification_preferences) = 'object'),
  onboarding_completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index profiles_email_idx on public.profiles (lower(email));

create trigger profiles_set_updated_at before update on public.profiles
  for each row execute function private.set_updated_at();

create table public.legal_acceptances (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  document text not null check (document in ('terms', 'privacy')),
  version text not null check (char_length(version) between 1 and 32),
  accepted_at timestamptz not null default now(),
  unique (user_id, document, version)
);

create table public.mfa_recovery_codes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  code_hash text not null check (code_hash ~ '^[0-9a-f]{64}$'),
  created_at timestamptz not null default now(),
  used_at timestamptz,
  unique (user_id, code_hash)
);

create index mfa_recovery_codes_user_idx on public.mfa_recovery_codes (user_id) where used_at is null;

-- Retained after the auth user is deleted, so no foreign key.
create table public.account_deletion_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  status text not null default 'pending' check (status in ('pending', 'completed', 'failed')),
  requested_at timestamptz not null default now(),
  completed_at timestamptz,
  failure_reason text
);

-- ---------------------------------------------------------------------------------------------
-- Authorization registry
-- ---------------------------------------------------------------------------------------------

create table public.permissions (
  key text primary key check (key ~ '^[a-z]+(\.[a-z_]+)+$'),
  category text not null,
  description text not null,
  is_privileged boolean not null default false,
  sort_order integer not null default 0
);

insert into public.permissions (key, category, description, is_privileged, sort_order) values
  ('organization.manage', 'organization', 'Edit organization settings and security policy, archive the organization', true, 10),
  ('members.view', 'members', 'View the member directory', false, 20),
  ('members.invite', 'members', 'Invite members and manage pending invitations', true, 21),
  ('members.remove', 'members', 'Suspend, reactivate and remove members', true, 22),
  ('roles.manage', 'roles', 'Create, edit and delete roles and assign roles to members', true, 30),
  ('teams.manage', 'teams', 'Create, edit and delete teams and manage team membership', false, 40),
  ('projects.create', 'projects', 'Create projects', false, 50),
  ('projects.view', 'projects', 'View projects (subject to role gates)', false, 51),
  ('projects.update', 'projects', 'Edit project details and settings', false, 52),
  ('projects.delete', 'projects', 'Archive and delete projects', true, 53),
  ('projects.gates.manage', 'projects', 'Configure project role gates', true, 54),
  ('contacts.view', 'crm', 'View contacts and companies', false, 60),
  ('contacts.create', 'crm', 'Create contacts and companies', false, 61),
  ('contacts.update', 'crm', 'Edit contacts and companies', false, 62),
  ('contacts.delete', 'crm', 'Delete or archive contacts and companies', false, 63),
  ('contacts.import', 'crm', 'Import contacts and companies', false, 64),
  ('contacts.export', 'crm', 'Export contacts and companies', true, 65),
  ('campaigns.manage', 'sales_engagement', 'Manage campaigns, offers and scripts', false, 70),
  ('calls.make', 'calling', 'Place and receive calls', false, 80),
  ('calls.view', 'calling', 'View call history', false, 81),
  ('calls.recordings.view', 'calling', 'Play call recordings', true, 82),
  ('calls.monitor', 'calling', 'Monitor live calls', true, 83),
  ('deals.view', 'sales', 'View opportunities and pipelines', false, 90),
  ('deals.manage', 'sales', 'Create and update opportunities', false, 91),
  ('finance.view', 'finance', 'View financial records', false, 100),
  ('finance.manage', 'finance', 'Manage financial records', true, 101),
  ('social.manage', 'marketing', 'Manage social media accounts and posts', false, 110),
  ('integrations.manage', 'administration', 'Manage integrations, API keys and webhooks', true, 120),
  ('analytics.view', 'analytics', 'View dashboards and reports', false, 130),
  ('automations.manage', 'automation', 'Manage automation workflows', false, 140),
  ('audit.view', 'administration', 'View audit logs', true, 150);

-- Templates used by create_organization to seed default roles.
create table private.system_role_templates (
  key text primary key,
  name text not null,
  description text not null,
  grants_all_permissions boolean not null default false,
  is_locked boolean not null default false,
  permissions text[] not null default '{}',
  sort_order integer not null
);

insert into private.system_role_templates (key, name, description, grants_all_permissions, is_locked, permissions, sort_order) values
  ('owner', 'Owner', 'Full control, including ownership transfer and owner management.', true, true, '{}', 1),
  ('administrator', 'Administrator', 'Full administrative access to the organization.', true, true, '{}', 2),
  ('manager', 'Manager', 'Manages teams, projects and sales activity.', false, false,
    array['members.view','members.invite','teams.manage','projects.create','projects.view','projects.update',
          'contacts.view','contacts.create','contacts.update','contacts.delete','contacts.import','contacts.export',
          'campaigns.manage','calls.make','calls.view','calls.recordings.view','calls.monitor',
          'deals.view','deals.manage','analytics.view','automations.manage'], 3),
  ('sales_rep', 'Sales representative', 'Works leads, makes calls and manages own deals.', false, false,
    array['members.view','projects.view','contacts.view','contacts.create','contacts.update',
          'calls.make','calls.view','deals.view','deals.manage'], 4),
  ('marketing', 'Marketing specialist', 'Runs campaigns, social media and automations.', false, false,
    array['members.view','projects.view','contacts.view','contacts.create','contacts.update','contacts.import',
          'campaigns.manage','social.manage','analytics.view','automations.manage'], 5),
  ('finance_manager', 'Finance manager', 'Manages financial records.', false, false,
    array['members.view','projects.view','deals.view','finance.view','finance.manage','analytics.view'], 6),
  ('support_rep', 'Customer support representative', 'Supports customers.', false, false,
    array['members.view','projects.view','contacts.view','contacts.update','calls.make','calls.view'], 7),
  ('analyst', 'Read-only analyst', 'Read-only access to records and analytics.', false, false,
    array['members.view','projects.view','contacts.view','calls.view','deals.view','finance.view','analytics.view'], 8),
  ('member', 'Member', 'Basic access to the organization.', false, false,
    array['members.view','projects.view'], 9);

-- ---------------------------------------------------------------------------------------------
-- Tenancy
-- ---------------------------------------------------------------------------------------------

create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 100),
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{1,46}[a-z0-9]$'),
  status text not null default 'active' check (status in ('active', 'archived')),
  require_mfa_for_privileged boolean not null default false,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz
);

create trigger organizations_set_updated_at before update on public.organizations
  for each row execute function private.set_updated_at();

create table public.organization_members (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  status text not null default 'active' check (status in ('active', 'suspended', 'removed')),
  invited_by uuid references auth.users (id) on delete set null,
  joined_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, user_id),
  unique (id, organization_id)
);

create index organization_members_user_idx on public.organization_members (user_id, organization_id) where status = 'active';

create trigger organization_members_set_updated_at before update on public.organization_members
  for each row execute function private.set_updated_at();

create table public.roles (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  key text check (key is null or key ~ '^[a-z_]+$'),
  name text not null check (char_length(btrim(name)) between 1 and 60),
  description text check (description is null or char_length(description) <= 300),
  is_system boolean not null default false,
  is_locked boolean not null default false,
  grants_all_permissions boolean not null default false,
  sort_order integer not null default 100,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, key),
  unique (id, organization_id),
  check (not grants_all_permissions or is_locked),
  check (key is null or is_system)
);

create unique index roles_org_name_idx on public.roles (organization_id, lower(name));

create trigger roles_set_updated_at before update on public.roles
  for each row execute function private.set_updated_at();

create table public.role_permissions (
  organization_id uuid not null,
  role_id uuid not null,
  permission_key text not null references public.permissions (key) on delete cascade,
  primary key (role_id, permission_key),
  foreign key (role_id, organization_id) references public.roles (id, organization_id) on delete cascade
);

create index role_permissions_org_idx on public.role_permissions (organization_id);

create table public.member_roles (
  organization_id uuid not null,
  member_id uuid not null,
  role_id uuid not null,
  assigned_by uuid references auth.users (id) on delete set null,
  assigned_at timestamptz not null default now(),
  primary key (member_id, role_id),
  foreign key (member_id, organization_id) references public.organization_members (id, organization_id) on delete cascade,
  foreign key (role_id, organization_id) references public.roles (id, organization_id) on delete cascade
);

create index member_roles_role_idx on public.member_roles (role_id);
create index member_roles_org_idx on public.member_roles (organization_id);

create table public.teams (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  description text check (description is null or char_length(description) <= 300),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, organization_id)
);

create unique index teams_org_name_idx on public.teams (organization_id, lower(name));

create trigger teams_set_updated_at before update on public.teams
  for each row execute function private.set_updated_at();

create table public.team_members (
  organization_id uuid not null,
  team_id uuid not null,
  member_id uuid not null,
  added_at timestamptz not null default now(),
  primary key (team_id, member_id),
  foreign key (team_id, organization_id) references public.teams (id, organization_id) on delete cascade,
  foreign key (member_id, organization_id) references public.organization_members (id, organization_id) on delete cascade
);

create index team_members_member_idx on public.team_members (member_id);

create table public.organization_invitations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  email text not null check (email = lower(email) and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  status text not null default 'pending' check (status in ('pending', 'accepted', 'revoked', 'expired')),
  invited_by uuid references auth.users (id) on delete set null,
  expires_at timestamptz not null,
  accepted_at timestamptz,
  accepted_by uuid references auth.users (id) on delete set null,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, organization_id)
);

create unique index organization_invitations_pending_idx
  on public.organization_invitations (organization_id, email) where status = 'pending';
create index organization_invitations_email_idx on public.organization_invitations (email) where status = 'pending';

create trigger organization_invitations_set_updated_at before update on public.organization_invitations
  for each row execute function private.set_updated_at();

create table public.organization_invitation_roles (
  organization_id uuid not null,
  invitation_id uuid not null,
  role_id uuid not null,
  primary key (invitation_id, role_id),
  foreign key (invitation_id, organization_id) references public.organization_invitations (id, organization_id) on delete cascade,
  foreign key (role_id, organization_id) references public.roles (id, organization_id) on delete cascade
);

-- ---------------------------------------------------------------------------------------------
-- Projects
-- ---------------------------------------------------------------------------------------------

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 100),
  slug text not null check (slug ~ '^[a-z0-9][a-z0-9-]{1,46}[a-z0-9]$'),
  description text check (description is null or char_length(description) <= 2000),
  status text not null default 'active' check (status in ('active', 'archived')),
  gate_mode text not null default 'any' check (gate_mode in ('any', 'all')),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz,
  unique (organization_id, slug),
  unique (id, organization_id)
);

create trigger projects_set_updated_at before update on public.projects
  for each row execute function private.set_updated_at();

create table public.project_settings (
  project_id uuid primary key,
  organization_id uuid not null,
  time_zone text not null default 'UTC' check (char_length(time_zone) between 1 and 64),
  default_currency char(3) not null default 'USD' check (default_currency ~ '^[A-Z]{3}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (project_id, organization_id) references public.projects (id, organization_id) on delete cascade
);

create trigger project_settings_set_updated_at before update on public.project_settings
  for each row execute function private.set_updated_at();

-- Deleting a role that gates a project would silently widen access, so gates restrict role deletion.
create table public.project_role_gates (
  organization_id uuid not null,
  project_id uuid not null,
  role_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (project_id, role_id),
  foreign key (project_id, organization_id) references public.projects (id, organization_id) on delete cascade,
  foreign key (role_id, organization_id) references public.roles (id, organization_id) on delete restrict
);

create index project_role_gates_role_idx on public.project_role_gates (role_id);

-- ---------------------------------------------------------------------------------------------
-- Audit and notifications
-- ---------------------------------------------------------------------------------------------

-- No foreign keys: audit rows must outlive the records they describe.
create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid,
  project_id uuid,
  actor_user_id uuid,
  action text not null check (action ~ '^[a-z_]+(\.[a-z_]+)+$'),
  target_type text,
  target_id uuid,
  metadata jsonb not null default '{}'::jsonb,
  request_id text,
  created_at timestamptz not null default now()
);

create index audit_logs_org_created_idx on public.audit_logs (organization_id, created_at desc) where organization_id is not null;
create index audit_logs_actor_created_idx on public.audit_logs (actor_user_id, created_at desc);

create function private.prevent_audit_mutation() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'audit_logs is append-only' using errcode = '42501';
end;
$$;

create trigger audit_logs_immutable before update or delete on public.audit_logs
  for each row execute function private.prevent_audit_mutation();

create trigger audit_logs_no_truncate before truncate on public.audit_logs
  for each statement execute function private.prevent_audit_mutation();

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  organization_id uuid references public.organizations (id) on delete cascade,
  type text not null check (char_length(type) between 1 and 64),
  title text not null check (char_length(title) between 1 and 200),
  body text check (body is null or char_length(body) <= 1000),
  link_path text check (link_path is null or (link_path ~ '^/[^/\\]' and char_length(link_path) <= 500)),
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index notifications_user_created_idx on public.notifications (user_id, created_at desc);
create index notifications_user_unread_idx on public.notifications (user_id) where read_at is null;

create function private.audit(
  p_organization_id uuid,
  p_project_id uuid,
  p_action text,
  p_target_type text,
  p_target_id uuid,
  p_metadata jsonb default '{}'::jsonb
) returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.audit_logs (organization_id, project_id, actor_user_id, action, target_type, target_id, metadata, request_id)
  values (p_organization_id, p_project_id, auth.uid(), p_action, p_target_type, p_target_id,
          coalesce(p_metadata, '{}'::jsonb), private.request_id());
$$;

create function private.notify(
  p_user_id uuid,
  p_organization_id uuid,
  p_type text,
  p_title text,
  p_body text default null,
  p_link_path text default null
) returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  -- Security notices (ownership, suspensions, removals, MFA) cannot be muted.
  v_category text := case
    when p_type like 'invitation.%' then 'invitations'
    when p_type in ('member.joined', 'member.roles_updated') then 'membership'
    else 'security'
  end;
begin
  if v_category <> 'security' and exists (
    select 1 from public.profiles p
    where p.id = p_user_id
      and (p.notification_preferences -> 'in_app' ->> v_category) = 'false'
  ) then
    return;
  end if;
  insert into public.notifications (user_id, organization_id, type, title, body, link_path)
  values (p_user_id, p_organization_id, p_type, left(p_title, 200), left(p_body, 1000), p_link_path);
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- Auth user lifecycle
-- ---------------------------------------------------------------------------------------------

create function private.handle_new_user() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_display_name text := nullif(left(btrim(coalesce(new.raw_user_meta_data ->> 'display_name', new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', '')), 100), '');
  v_time_zone text := coalesce(
    (select tz.name from pg_catalog.pg_timezone_names tz where tz.name = new.raw_user_meta_data ->> 'time_zone' limit 1),
    'UTC');
  v_terms text := left(new.raw_user_meta_data ->> 'terms_version', 32);
  v_privacy text := left(new.raw_user_meta_data ->> 'privacy_version', 32);
begin
  insert into public.profiles (id, email, display_name, time_zone)
  values (new.id, lower(new.email), v_display_name, v_time_zone);

  -- Records the acceptance captured on the signup form; never used for authorization.
  if v_terms is not null and v_terms <> '' then
    insert into public.legal_acceptances (user_id, document, version) values (new.id, 'terms', v_terms)
    on conflict do nothing;
  end if;
  if v_privacy is not null and v_privacy <> '' then
    insert into public.legal_acceptances (user_id, document, version) values (new.id, 'privacy', v_privacy)
    on conflict do nothing;
  end if;
  return new;
end;
$$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.handle_new_user();

create function private.handle_user_email_change() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.profiles set email = lower(new.email) where id = new.id;
  return new;
end;
$$;

create trigger on_auth_user_email_changed after update of email on auth.users
  for each row when (old.email is distinct from new.email)
  execute function private.handle_user_email_change();

-- ---------------------------------------------------------------------------------------------
-- Last-owner protection (deferred so multi-step transactions such as ownership transfer succeed)
-- ---------------------------------------------------------------------------------------------

create function private.enforce_owner_exists() returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_org uuid := coalesce(old.organization_id, new.organization_id);
begin
  if not exists (select 1 from public.organizations o where o.id = v_org) then
    return null;
  end if;
  if not exists (
    select 1
    from public.member_roles mr
    join public.roles r on r.id = mr.role_id and r.key = 'owner'
    join public.organization_members m on m.id = mr.member_id and m.status = 'active'
    where mr.organization_id = v_org
  ) then
    perform private.fail('CCC_LAST_OWNER', 'An organization must always have at least one active owner. Transfer ownership first.');
  end if;
  return null;
end;
$$;

create constraint trigger member_roles_owner_guard
  after update or delete on public.member_roles
  deferrable initially deferred
  for each row execute function private.enforce_owner_exists();

create constraint trigger organization_members_owner_guard
  after update or delete on public.organization_members
  deferrable initially deferred
  for each row execute function private.enforce_owner_exists();

-- ---------------------------------------------------------------------------------------------
-- Health check
-- ---------------------------------------------------------------------------------------------

create function public.health_check() returns boolean
language sql
stable
set search_path = ''
as $$
  select true;
$$;
