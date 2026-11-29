-- Authorization predicates (authz schema) and Row Level Security for Phase 1 tables.
-- Spec: docs/AUTHORIZATION.md. Permissions are evaluated live; JWT claims other than sub/aal are never used.

-- ---------------------------------------------------------------------------------------------
-- Predicates
-- ---------------------------------------------------------------------------------------------

create function authz.active_member_id(p_org uuid) returns uuid
language sql stable security definer set search_path = ''
as $$
  select m.id
  from public.organization_members m
  where m.organization_id = p_org and m.user_id = auth.uid() and m.status = 'active';
$$;

create function authz.is_active_member(p_org uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.organization_members m
    where m.organization_id = p_org and m.user_id = auth.uid() and m.status = 'active'
  );
$$;

-- Permission check for an arbitrary user, ignoring session assurance level.
create function authz.user_has_permission(p_org uuid, p_user uuid, p_key text) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.permissions p where p.key = p_key)
    and exists (
      select 1
      from public.organization_members m
      join public.member_roles mr on mr.member_id = m.id
      join public.roles r on r.id = mr.role_id
      left join public.role_permissions rp on rp.role_id = r.id and rp.permission_key = p_key
      where m.organization_id = p_org
        and m.user_id = p_user
        and m.status = 'active'
        and (r.grants_all_permissions or rp.permission_key is not null)
    );
$$;

-- True when the org MFA policy does not block this permission for the current session.
create function authz.mfa_satisfied(p_org uuid, p_key text) returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2'
    or not exists (
      select 1
      from public.organizations o
      join public.permissions p on p.key = p_key
      where o.id = p_org and o.require_mfa_for_privileged and p.is_privileged
    );
$$;

create function authz.has_permission(p_org uuid, p_key text) returns boolean
language sql stable security definer set search_path = ''
as $$
  select authz.user_has_permission(p_org, auth.uid(), p_key) and authz.mfa_satisfied(p_org, p_key);
$$;

create function authz.user_permission_set(p_org uuid, p_user uuid) returns text[]
language sql stable security definer set search_path = ''
as $$
  select coalesce(array_agg(distinct s.key order by s.key), '{}')
  from (
    select rp.permission_key as key
    from public.organization_members m
    join public.member_roles mr on mr.member_id = m.id
    join public.role_permissions rp on rp.role_id = mr.role_id
    where m.organization_id = p_org and m.user_id = p_user and m.status = 'active'
    union
    select p.key
    from public.permissions p
    where exists (
      select 1
      from public.organization_members m
      join public.member_roles mr on mr.member_id = m.id
      join public.roles r on r.id = mr.role_id
      where m.organization_id = p_org and m.user_id = p_user and m.status = 'active' and r.grants_all_permissions
    )
  ) s;
$$;

create function authz.role_permission_set(p_role uuid) returns text[]
language sql stable security definer set search_path = ''
as $$
  select case
    when r.grants_all_permissions then (select coalesce(array_agg(p.key order by p.key), '{}') from public.permissions p)
    else (select coalesce(array_agg(rp.permission_key order by rp.permission_key), '{}') from public.role_permissions rp where rp.role_id = r.id)
  end
  from public.roles r
  where r.id = p_role;
$$;

create function authz.user_has_role_key(p_org uuid, p_user uuid, p_keys text[]) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1
    from public.organization_members m
    join public.member_roles mr on mr.member_id = m.id
    join public.roles r on r.id = mr.role_id
    where m.organization_id = p_org and m.user_id = p_user and m.status = 'active' and r.key = any (p_keys)
  );
$$;

create function authz.is_org_admin(p_org uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select authz.user_has_role_key(p_org, auth.uid(), array['owner', 'administrator']);
$$;

create function authz.is_org_owner(p_org uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select authz.user_has_role_key(p_org, auth.uid(), array['owner']);
$$;

-- Role-gate evaluation only (ANY/ALL). Gates never grant permissions on their own.
create function authz.project_gates_satisfied(p_project uuid, p_user uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce((
    select case
      when not exists (select 1 from public.project_role_gates g where g.project_id = p.id) then true
      when p.gate_mode = 'any' then exists (
        select 1
        from public.project_role_gates g
        join public.member_roles mr on mr.role_id = g.role_id
        join public.organization_members m on m.id = mr.member_id
        where g.project_id = p.id and m.user_id = p_user and m.status = 'active'
      )
      else not exists (
        select 1
        from public.project_role_gates g
        where g.project_id = p.id
          and not exists (
            select 1
            from public.member_roles mr
            join public.organization_members m on m.id = mr.member_id
            where mr.role_id = g.role_id and m.user_id = p_user and m.status = 'active'
          )
      )
    end
    from public.projects p
    where p.id = p_project
  ), false);
$$;

create function authz.user_can_access_project(p_project uuid, p_user uuid, p_key text) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1
    from public.projects p
    where p.id = p_project
      and authz.user_has_permission(p.organization_id, p_user, p_key)
      and (
        authz.user_has_role_key(p.organization_id, p_user, array['owner', 'administrator'])
        or authz.project_gates_satisfied(p.id, p_user)
      )
  );
$$;

create function authz.can_access_project(p_project uuid, p_key text) returns boolean
language sql stable security definer set search_path = ''
as $$
  select authz.user_can_access_project(p_project, auth.uid(), p_key)
    and authz.mfa_satisfied((select p.organization_id from public.projects p where p.id = p_project), p_key);
$$;

create function authz.shares_active_org(p_user uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1
    from public.organization_members mine
    join public.organization_members theirs on theirs.organization_id = mine.organization_id
    where mine.user_id = auth.uid() and mine.status = 'active'
      and theirs.user_id = p_user and theirs.status = 'active'
  );
$$;

revoke all on all functions in schema authz from public, anon;
grant execute on all functions in schema authz to authenticated, service_role;

-- ---------------------------------------------------------------------------------------------
-- Table privileges: read-only for clients; writes go through RPCs (docs/DECISIONS.md ADR-004)
-- ---------------------------------------------------------------------------------------------

revoke all on all tables in schema public from anon, authenticated;
grant all on all tables in schema public to service_role;
revoke all on all tables in schema private from public, anon, authenticated;

grant select on
  public.profiles,
  public.legal_acceptances,
  public.permissions,
  public.organizations,
  public.organization_members,
  public.roles,
  public.role_permissions,
  public.member_roles,
  public.teams,
  public.team_members,
  public.organization_invitations,
  public.organization_invitation_roles,
  public.projects,
  public.project_settings,
  public.project_role_gates,
  public.audit_logs,
  public.notifications
to authenticated;

grant update (display_name, avatar_path, time_zone, locale, notification_preferences) on public.profiles to authenticated;
grant update (read_at) on public.notifications to authenticated;

-- ---------------------------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.legal_acceptances enable row level security;
alter table public.mfa_recovery_codes enable row level security;
alter table public.account_deletion_requests enable row level security;
alter table public.permissions enable row level security;
alter table public.organizations enable row level security;
alter table public.organization_members enable row level security;
alter table public.roles enable row level security;
alter table public.role_permissions enable row level security;
alter table public.member_roles enable row level security;
alter table public.teams enable row level security;
alter table public.team_members enable row level security;
alter table public.organization_invitations enable row level security;
alter table public.organization_invitation_roles enable row level security;
alter table public.projects enable row level security;
alter table public.project_settings enable row level security;
alter table public.project_role_gates enable row level security;
alter table public.audit_logs enable row level security;
alter table public.notifications enable row level security;

create policy profiles_select on public.profiles for select to authenticated
  using (id = (select auth.uid()) or authz.shares_active_org(id));

create policy profiles_update_self on public.profiles for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

create policy legal_acceptances_select_own on public.legal_acceptances for select to authenticated
  using (user_id = (select auth.uid()));

-- mfa_recovery_codes and account_deletion_requests: no client policies (service role only).

create policy permissions_select on public.permissions for select to authenticated
  using (true);

create policy organizations_select on public.organizations for select to authenticated
  using (authz.is_active_member(id));

create policy organization_members_select on public.organization_members for select to authenticated
  using (
    authz.is_active_member(organization_id)
    and (user_id = (select auth.uid()) or authz.has_permission(organization_id, 'members.view'))
  );

create policy roles_select on public.roles for select to authenticated
  using (authz.is_active_member(organization_id));

create policy role_permissions_select on public.role_permissions for select to authenticated
  using (authz.is_active_member(organization_id));

create policy member_roles_select on public.member_roles for select to authenticated
  using (authz.is_active_member(organization_id));

create policy teams_select on public.teams for select to authenticated
  using (authz.is_active_member(organization_id));

create policy team_members_select on public.team_members for select to authenticated
  using (authz.is_active_member(organization_id));

create policy organization_invitations_select on public.organization_invitations for select to authenticated
  using (authz.has_permission(organization_id, 'members.invite'));

create policy organization_invitation_roles_select on public.organization_invitation_roles for select to authenticated
  using (authz.has_permission(organization_id, 'members.invite'));

create policy projects_select on public.projects for select to authenticated
  using (authz.can_access_project(id, 'projects.view'));

create policy project_settings_select on public.project_settings for select to authenticated
  using (authz.can_access_project(project_id, 'projects.view'));

create policy project_role_gates_select on public.project_role_gates for select to authenticated
  using (authz.can_access_project(project_id, 'projects.view'));

create policy audit_logs_select on public.audit_logs for select to authenticated
  using (
    (organization_id is null and actor_user_id = (select auth.uid()))
    or (
      organization_id is not null
      and authz.has_permission(organization_id, 'audit.view')
      and (project_id is null or authz.can_access_project(project_id, 'projects.view'))
    )
  );

create policy notifications_select_own on public.notifications for select to authenticated
  using (
    user_id = (select auth.uid())
    and (organization_id is null or authz.is_active_member(organization_id))
  );

create policy notifications_update_own on public.notifications for update to authenticated
  using (user_id = (select auth.uid()) and (organization_id is null or authz.is_active_member(organization_id)))
  with check (user_id = (select auth.uid()));
