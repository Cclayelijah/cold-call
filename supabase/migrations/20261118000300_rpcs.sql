-- Transactional RPCs for Phase 1. Every function is SECURITY DEFINER with an empty search_path and
-- performs explicit authorization through authz.* before touching data. Anti-escalation rules:
-- docs/AUTHORIZATION.md section 7.

-- ---------------------------------------------------------------------------------------------
-- Internal assertion helpers
-- ---------------------------------------------------------------------------------------------

create function private.assert_org_permission(p_org uuid, p_key text) returns void
language plpgsql volatile security definer set search_path = ''
as $$
begin
  if p_org is null or not authz.is_active_member(p_org) then
    perform private.fail('CCC_NOT_FOUND');
  end if;
  if not authz.user_has_permission(p_org, auth.uid(), p_key) then
    perform private.fail('CCC_FORBIDDEN');
  end if;
  if not authz.mfa_satisfied(p_org, p_key) then
    perform private.fail('CCC_MFA_REQUIRED');
  end if;
end;
$$;

-- Returns the project's organization after verifying access. Invisible projects raise NOT_FOUND.
create function private.assert_project_permission(p_project uuid, p_key text) returns uuid
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_org uuid;
begin
  select p.organization_id into v_org from public.projects p where p.id = p_project;
  if v_org is null or not authz.user_can_access_project(p_project, auth.uid(), 'projects.view') then
    perform private.fail('CCC_NOT_FOUND');
  end if;
  if not authz.user_can_access_project(p_project, auth.uid(), p_key) then
    perform private.fail('CCC_FORBIDDEN');
  end if;
  if not authz.mfa_satisfied(v_org, 'projects.view') or not authz.mfa_satisfied(v_org, p_key) then
    perform private.fail('CCC_MFA_REQUIRED');
  end if;
  return v_org;
end;
$$;

create function private.assert_org_active(p_org uuid) returns void
language plpgsql volatile security definer set search_path = ''
as $$
begin
  if not exists (select 1 from public.organizations o where o.id = p_org and o.status = 'active') then
    perform private.fail('CCC_INVALID', 'This organization is archived. Restore it before making changes.');
  end if;
end;
$$;

create function private.is_reserved_slug(p_slug text) returns boolean
language sql immutable set search_path = ''
as $$
  select p_slug = any (array['app', 'api', 'new', 'admin', 'settings', 'auth', 'login', 'signup', 'www',
    'help', 'support', 'billing', 'system', 'root', 'ccc', 'onboarding', 'account', 'invite', 'invitations']);
$$;

create function private.validate_slug(p_slug text) returns text
language plpgsql volatile set search_path = ''
as $$
declare
  v_slug text := lower(btrim(coalesce(p_slug, '')));
begin
  if v_slug !~ '^[a-z0-9][a-z0-9-]{1,46}[a-z0-9]$' then
    perform private.fail('CCC_INVALID', 'URL slugs must be 3-48 characters: lowercase letters, numbers and hyphens.');
  end if;
  return v_slug;
end;
$$;

create function private.validate_time_zone(p_time_zone text) returns text
language plpgsql volatile set search_path = ''
as $$
begin
  if p_time_zone is null or not exists (select 1 from pg_catalog.pg_timezone_names tz where tz.name = p_time_zone) then
    perform private.fail('CCC_INVALID', 'Unknown time zone.');
  end if;
  return p_time_zone;
end;
$$;

create function private.validate_permission_keys(p_keys text[]) returns text[]
language plpgsql volatile set search_path = ''
as $$
declare
  v_keys text[] := array(select distinct k from unnest(coalesce(p_keys, '{}')) k order by k);
begin
  if exists (select 1 from unnest(v_keys) k where not exists (select 1 from public.permissions p where p.key = k)) then
    perform private.fail('CCC_INVALID', 'Unknown permission.');
  end if;
  return v_keys;
end;
$$;

-- True when p_actor may grant every role in p_roles (anti-escalation).
create function private.can_grant_roles(p_org uuid, p_actor uuid, p_roles uuid[]) returns boolean
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_actor_permissions text[] := authz.user_permission_set(p_org, p_actor);
  v_actor_is_owner boolean := authz.user_has_role_key(p_org, p_actor, array['owner']);
  v_role record;
begin
  for v_role in select r.id, r.key from public.roles r where r.id = any (p_roles) loop
    if v_role.key = 'owner' and not v_actor_is_owner then
      return false;
    end if;
    if not (authz.role_permission_set(v_role.id) <@ v_actor_permissions) then
      return false;
    end if;
  end loop;
  return true;
end;
$$;

create function private.assert_roles_in_org(p_org uuid, p_roles uuid[]) returns void
language plpgsql volatile set search_path = ''
as $$
begin
  if exists (
    select 1 from unnest(coalesce(p_roles, '{}')) rid
    where not exists (select 1 from public.roles r where r.id = rid and r.organization_id = p_org)
  ) then
    perform private.fail('CCC_INVALID', 'One or more roles do not belong to this organization.');
  end if;
end;
$$;

-- Actor may act on the target member only if the target's authority is within the actor's.
create function private.assert_can_manage_member(p_org uuid, p_target_user uuid) returns void
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_actor_is_owner boolean := authz.is_org_owner(p_org);
begin
  if p_target_user = v_uid then
    perform private.fail('CCC_FORBIDDEN', 'You cannot perform this action on your own membership.');
  end if;
  if authz.user_has_role_key(p_org, p_target_user, array['owner']) and not v_actor_is_owner then
    perform private.fail('CCC_FORBIDDEN', 'Only owners can manage other owners.');
  end if;
  if not v_actor_is_owner
     and not (authz.user_permission_set(p_org, p_target_user) <@ authz.user_permission_set(p_org, v_uid)) then
    perform private.fail('CCC_FORBIDDEN', 'You cannot manage a member who has permissions you do not have.');
  end if;
end;
$$;

create function private.hash_token(p_token text) returns text
language sql immutable set search_path = ''
as $$
  select encode(extensions.digest(convert_to(p_token, 'UTF8'), 'sha256'), 'hex');
$$;

create function private.display_name(p_user uuid) returns text
language sql stable security definer set search_path = ''
as $$
  select coalesce(p.display_name, p.email, 'A user') from public.profiles p where p.id = p_user;
$$;

create function private.seed_system_roles(p_org uuid) returns void
language sql security definer set search_path = ''
as $$
  insert into public.roles (organization_id, key, name, description, is_system, is_locked, grants_all_permissions, sort_order)
  select p_org, t.key, t.name, t.description, true, t.is_locked, t.grants_all_permissions, t.sort_order
  from private.system_role_templates t;

  insert into public.role_permissions (organization_id, role_id, permission_key)
  select p_org, r.id, k
  from private.system_role_templates t
  join public.roles r on r.organization_id = p_org and r.key = t.key
  cross join lateral unnest(t.permissions) k;
$$;

-- ---------------------------------------------------------------------------------------------
-- Organizations
-- ---------------------------------------------------------------------------------------------

create function public.create_organization(p_name text, p_slug text) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := private.require_user();
  v_name text := btrim(coalesce(p_name, ''));
  v_slug text := private.validate_slug(p_slug);
  v_org uuid;
  v_member uuid;
begin
  if char_length(v_name) not between 1 and 100 then
    perform private.fail('CCC_INVALID', 'Organization name must be 1-100 characters.');
  end if;
  if private.is_reserved_slug(v_slug) then
    perform private.fail('CCC_CONFLICT', 'That URL is reserved. Choose another.');
  end if;

  begin
    insert into public.organizations (name, slug, created_by) values (v_name, v_slug, v_uid) returning id into v_org;
  exception when unique_violation then
    perform private.fail('CCC_CONFLICT', 'That organization URL is already taken.');
  end;

  perform private.seed_system_roles(v_org);

  insert into public.organization_members (organization_id, user_id, status)
  values (v_org, v_uid, 'active') returning id into v_member;

  insert into public.member_roles (organization_id, member_id, role_id, assigned_by)
  select v_org, v_member, r.id, v_uid from public.roles r where r.organization_id = v_org and r.key = 'owner';

  perform private.audit(v_org, null, 'organization.created', 'organization', v_org,
    jsonb_build_object('name', v_name, 'slug', v_slug));
  return v_org;
end;
$$;

create function public.update_organization(p_org uuid, p_name text, p_require_mfa_for_privileged boolean) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_name text := btrim(coalesce(p_name, ''));
  v_before public.organizations;
begin
  perform private.require_user();
  perform private.assert_org_permission(p_org, 'organization.manage');
  select * into v_before from public.organizations where id = p_org for update;
  if char_length(v_name) not between 1 and 100 then
    perform private.fail('CCC_INVALID', 'Organization name must be 1-100 characters.');
  end if;
  if p_require_mfa_for_privileged and not v_before.require_mfa_for_privileged
     and coalesce(auth.jwt() ->> 'aal', 'aal1') <> 'aal2' then
    perform private.fail('CCC_MFA_REQUIRED', 'Set up and verify multi-factor authentication on your own account before requiring it.');
  end if;

  update public.organizations
  set name = v_name, require_mfa_for_privileged = coalesce(p_require_mfa_for_privileged, false)
  where id = p_org;

  perform private.audit(p_org, null, 'organization.updated', 'organization', p_org,
    jsonb_build_object(
      'name', jsonb_build_object('from', v_before.name, 'to', v_name),
      'require_mfa_for_privileged', jsonb_build_object('from', v_before.require_mfa_for_privileged, 'to', coalesce(p_require_mfa_for_privileged, false))
    ));
end;
$$;

create function public.set_organization_status(p_org uuid, p_status text) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform private.require_user();
  perform private.assert_org_permission(p_org, 'organization.manage');
  if not authz.is_org_owner(p_org) then
    perform private.fail('CCC_FORBIDDEN', 'Only owners can archive or restore an organization.');
  end if;
  if p_status not in ('active', 'archived') then
    perform private.fail('CCC_INVALID', 'Invalid status.');
  end if;
  update public.organizations
  set status = p_status, archived_at = case when p_status = 'archived' then now() else null end
  where id = p_org;
  perform private.audit(p_org, null, 'organization.status_changed', 'organization', p_org, jsonb_build_object('status', p_status));
end;
$$;

-- The caller's effective context in an organization; null when not an active member.
create function public.my_org_context(p_org uuid) returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_uid uuid := private.require_user();
  v_member uuid := authz.active_member_id(p_org);
  v_permissions text[];
begin
  if v_member is null then
    return null;
  end if;
  v_permissions := authz.user_permission_set(p_org, v_uid);
  return jsonb_build_object(
    'organization_id', p_org,
    'member_id', v_member,
    'permissions', coalesce((select jsonb_agg(k order by k) from unnest(v_permissions) k where authz.mfa_satisfied(p_org, k)), '[]'::jsonb),
    'mfa_blocked_permissions', coalesce((select jsonb_agg(k order by k) from unnest(v_permissions) k where not authz.mfa_satisfied(p_org, k)), '[]'::jsonb),
    'role_ids', coalesce((select jsonb_agg(mr.role_id) from public.member_roles mr where mr.member_id = v_member), '[]'::jsonb),
    'is_owner', authz.is_org_owner(p_org),
    'is_admin', authz.is_org_admin(p_org)
  );
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- Invitations
-- ---------------------------------------------------------------------------------------------

create function public.create_invitation(p_org uuid, p_email text, p_role_ids uuid[]) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := private.require_user();
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_roles uuid[] := array(select distinct r from unnest(coalesce(p_role_ids, '{}')) r);
  v_token text := encode(extensions.gen_random_bytes(32), 'hex');
  v_expires timestamptz := now() + interval '7 days';
  v_invitation uuid;
  v_invitee uuid;
  v_org_name text;
begin
  perform private.assert_org_permission(p_org, 'members.invite');
  perform private.assert_org_active(p_org);
  if char_length(v_email) > 254 or v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    perform private.fail('CCC_INVALID', 'Enter a valid email address.');
  end if;
  if exists (
    select 1 from public.organization_members m join auth.users u on u.id = m.user_id
    where m.organization_id = p_org and lower(u.email) = v_email and m.status in ('active', 'suspended')
  ) then
    perform private.fail('CCC_CONFLICT', 'That person is already a member of this organization.');
  end if;
  if cardinality(v_roles) = 0 then
    v_roles := array(select r.id from public.roles r where r.organization_id = p_org and r.key = 'member');
  end if;
  perform private.assert_roles_in_org(p_org, v_roles);
  if not private.can_grant_roles(p_org, v_uid, v_roles) then
    perform private.fail('CCC_FORBIDDEN', 'You cannot invite someone with permissions you do not have.');
  end if;

  update public.organization_invitations
  set status = 'expired'
  where organization_id = p_org and email = v_email and status = 'pending' and expires_at <= now();

  begin
    insert into public.organization_invitations (organization_id, email, token_hash, invited_by, expires_at)
    values (p_org, v_email, private.hash_token(v_token), v_uid, v_expires)
    returning id into v_invitation;
  exception when unique_violation then
    perform private.fail('CCC_CONFLICT', 'A pending invitation already exists for this email. Resend it instead.');
  end;

  insert into public.organization_invitation_roles (organization_id, invitation_id, role_id)
  select p_org, v_invitation, r from unnest(v_roles) r;

  perform private.audit(p_org, null, 'invitation.created', 'invitation', v_invitation,
    jsonb_build_object('email', v_email, 'role_ids', to_jsonb(v_roles)));

  select u.id into v_invitee from auth.users u where lower(u.email) = v_email limit 1;
  if v_invitee is not null then
    select o.name into v_org_name from public.organizations o where o.id = p_org;
    perform private.notify(v_invitee, null, 'invitation.received',
      format('You have been invited to join %s', v_org_name), 'Review your pending invitations to accept.', '/invitations');
  end if;

  return jsonb_build_object('invitation_id', v_invitation, 'token', v_token, 'expires_at', v_expires);
end;
$$;

create function public.regenerate_invitation(p_invitation uuid) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := private.require_user();
  v_invitation public.organization_invitations;
  v_token text := encode(extensions.gen_random_bytes(32), 'hex');
  v_expires timestamptz := now() + interval '7 days';
  v_roles uuid[];
begin
  select * into v_invitation from public.organization_invitations where id = p_invitation for update;
  if v_invitation.id is null then
    perform private.fail('CCC_NOT_FOUND');
  end if;
  perform private.assert_org_permission(v_invitation.organization_id, 'members.invite');
  perform private.assert_org_active(v_invitation.organization_id);
  if v_invitation.status not in ('pending', 'expired') then
    perform private.fail('CCC_INVALID', 'Only pending or expired invitations can be resent.');
  end if;
  v_roles := array(select ir.role_id from public.organization_invitation_roles ir where ir.invitation_id = p_invitation);
  if not private.can_grant_roles(v_invitation.organization_id, v_uid, v_roles) then
    perform private.fail('CCC_FORBIDDEN', 'You cannot resend an invitation with permissions you do not have.');
  end if;

  begin
    update public.organization_invitations
    set token_hash = private.hash_token(v_token), status = 'pending', expires_at = v_expires, invited_by = v_uid
    where id = p_invitation;
  exception when unique_violation then
    perform private.fail('CCC_CONFLICT', 'Another pending invitation exists for this email.');
  end;

  perform private.audit(v_invitation.organization_id, null, 'invitation.regenerated', 'invitation', p_invitation,
    jsonb_build_object('email', v_invitation.email));
  return jsonb_build_object('invitation_id', p_invitation, 'token', v_token, 'expires_at', v_expires, 'email', v_invitation.email);
end;
$$;

create function public.revoke_invitation(p_invitation uuid) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_invitation public.organization_invitations;
begin
  perform private.require_user();
  select * into v_invitation from public.organization_invitations where id = p_invitation for update;
  if v_invitation.id is null then
    perform private.fail('CCC_NOT_FOUND');
  end if;
  perform private.assert_org_permission(v_invitation.organization_id, 'members.invite');
  if v_invitation.status <> 'pending' then
    perform private.fail('CCC_INVALID', 'Only pending invitations can be revoked.');
  end if;
  update public.organization_invitations set status = 'revoked', revoked_at = now() where id = p_invitation;
  perform private.audit(v_invitation.organization_id, null, 'invitation.revoked', 'invitation', p_invitation,
    jsonb_build_object('email', v_invitation.email));
end;
$$;

create function public.get_invitation_by_token(p_token text) returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_uid uuid := private.require_user();
  v_invitation public.organization_invitations;
  v_user_email text;
  v_confirmed timestamptz;
begin
  select * into v_invitation from public.organization_invitations where token_hash = private.hash_token(coalesce(p_token, ''));
  if v_invitation.id is null then
    return null;
  end if;
  select lower(u.email), u.email_confirmed_at into v_user_email, v_confirmed from auth.users u where u.id = v_uid;
  return jsonb_build_object(
    'invitation_id', v_invitation.id,
    'organization_name', (select o.name from public.organizations o where o.id = v_invitation.organization_id),
    'inviter_name', private.display_name(v_invitation.invited_by),
    'status', case when v_invitation.status = 'pending' and v_invitation.expires_at <= now() then 'expired' else v_invitation.status end,
    'expires_at', v_invitation.expires_at,
    'email_hint', regexp_replace(v_invitation.email, '^(.)[^@]*', '\1***'),
    'email_matches', v_confirmed is not null and v_user_email = v_invitation.email
  );
end;
$$;

create function public.list_my_invitations() returns jsonb
language sql stable security definer set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
      'invitation_id', i.id,
      'organization_name', o.name,
      'inviter_name', private.display_name(i.invited_by),
      'expires_at', i.expires_at,
      'created_at', i.created_at
    ) order by i.created_at desc), '[]'::jsonb)
  from public.organization_invitations i
  join public.organizations o on o.id = i.organization_id and o.status = 'active'
  join auth.users u on u.id = auth.uid() and u.email_confirmed_at is not null and lower(u.email) = i.email
  where i.status = 'pending' and i.expires_at > now();
$$;

create function private.accept_invitation_row(p_invitation_id uuid) returns text
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := private.require_user();
  v_invitation public.organization_invitations;
  v_user_email text;
  v_confirmed timestamptz;
  v_roles uuid[];
  v_member public.organization_members;
  v_member_id uuid;
  v_org public.organizations;
begin
  select * into v_invitation from public.organization_invitations where id = p_invitation_id for update;
  select lower(u.email), u.email_confirmed_at into v_user_email, v_confirmed from auth.users u where u.id = v_uid;

  if v_invitation.id is null
     or v_invitation.status <> 'pending'
     or v_invitation.expires_at <= now()
     or v_confirmed is null
     or v_user_email is distinct from v_invitation.email then
    perform private.fail('CCC_INVITATION_INVALID');
  end if;

  select * into v_org from public.organizations where id = v_invitation.organization_id;
  if v_org.status <> 'active' then
    perform private.fail('CCC_INVITATION_INVALID', 'This organization is not accepting new members.');
  end if;

  v_roles := array(select ir.role_id from public.organization_invitation_roles ir where ir.invitation_id = v_invitation.id);
  if v_invitation.invited_by is null
     or not authz.user_has_permission(v_org.id, v_invitation.invited_by, 'members.invite')
     or not private.can_grant_roles(v_org.id, v_invitation.invited_by, v_roles) then
    perform private.fail('CCC_INVITATION_INVALID', 'This invitation is no longer valid. Ask for a new invitation.');
  end if;

  select * into v_member from public.organization_members where organization_id = v_org.id and user_id = v_uid for update;
  if v_member.id is not null and v_member.status = 'suspended' then
    perform private.fail('CCC_INVITATION_INVALID', 'Your membership in this organization is suspended.');
  end if;

  if v_member.id is null then
    insert into public.organization_members (organization_id, user_id, status, invited_by)
    values (v_org.id, v_uid, 'active', v_invitation.invited_by)
    returning id into v_member_id;
  else
    v_member_id := v_member.id;
    if v_member.status = 'removed' then
      update public.organization_members
      set status = 'active', joined_at = now(), invited_by = v_invitation.invited_by
      where id = v_member_id;
    end if;
  end if;

  insert into public.member_roles (organization_id, member_id, role_id, assigned_by)
  select v_org.id, v_member_id, r, v_invitation.invited_by from unnest(v_roles) r
  on conflict do nothing;

  update public.organization_invitations
  set status = 'accepted', accepted_at = now(), accepted_by = v_uid
  where id = v_invitation.id;

  perform private.audit(v_org.id, null, 'invitation.accepted', 'invitation', v_invitation.id,
    jsonb_build_object('email', v_invitation.email, 'member_id', v_member_id));
  perform private.notify(v_invitation.invited_by, v_org.id, 'member.joined',
    format('%s joined %s', private.display_name(v_uid), v_org.name), null, format('/o/%s/settings/members', v_org.slug));
  return v_org.slug;
end;
$$;

create function public.accept_invitation(p_token text) returns text
language plpgsql security definer set search_path = ''
as $$
declare
  v_invitation_id uuid;
begin
  perform private.require_user();
  select i.id into v_invitation_id from public.organization_invitations i
  where i.token_hash = private.hash_token(coalesce(p_token, ''));
  if v_invitation_id is null then
    perform private.fail('CCC_INVITATION_INVALID');
  end if;
  return private.accept_invitation_row(v_invitation_id);
end;
$$;

create function public.accept_invitation_by_id(p_invitation uuid) returns text
language plpgsql security definer set search_path = ''
as $$
begin
  perform private.require_user();
  return private.accept_invitation_row(p_invitation);
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- Members
-- ---------------------------------------------------------------------------------------------

create function public.set_member_roles(p_member uuid, p_role_ids uuid[]) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := private.require_user();
  v_member public.organization_members;
  v_new uuid[] := array(select distinct r from unnest(coalesce(p_role_ids, '{}')) r);
  v_current uuid[];
  v_added uuid[];
  v_removed uuid[];
  v_org_name text;
  v_org_slug text;
begin
  select * into v_member from public.organization_members where id = p_member;
  if v_member.id is null or not authz.is_active_member(v_member.organization_id) then
    perform private.fail('CCC_NOT_FOUND');
  end if;
  perform private.assert_org_permission(v_member.organization_id, 'roles.manage');
  if v_member.status <> 'active' then
    perform private.fail('CCC_INVALID', 'Only active members can be assigned roles.');
  end if;
  if cardinality(v_new) = 0 then
    perform private.fail('CCC_INVALID', 'A member must have at least one role.');
  end if;
  perform private.assert_roles_in_org(v_member.organization_id, v_new);

  v_current := array(select mr.role_id from public.member_roles mr where mr.member_id = p_member);
  v_added := array(select unnest(v_new) except select unnest(v_current));
  v_removed := array(select unnest(v_current) except select unnest(v_new));

  if cardinality(v_added) = 0 and cardinality(v_removed) = 0 then
    return;
  end if;

  if v_member.user_id <> v_uid
     and not authz.is_org_owner(v_member.organization_id)
     and not (authz.user_permission_set(v_member.organization_id, v_member.user_id)
              <@ authz.user_permission_set(v_member.organization_id, v_uid)) then
    perform private.fail('CCC_FORBIDDEN', 'You cannot change roles for a member who has permissions you do not have.');
  end if;
  if not private.can_grant_roles(v_member.organization_id, v_uid, v_added || v_removed) then
    perform private.fail('CCC_FORBIDDEN', 'You cannot assign or remove a role with permissions you do not have.');
  end if;

  delete from public.member_roles where member_id = p_member and role_id = any (v_removed);
  insert into public.member_roles (organization_id, member_id, role_id, assigned_by)
  select v_member.organization_id, p_member, r, v_uid from unnest(v_added) r;

  perform private.audit(v_member.organization_id, null, 'member.roles_updated', 'member', p_member,
    jsonb_build_object('user_id', v_member.user_id, 'added', to_jsonb(v_added), 'removed', to_jsonb(v_removed)));

  if v_member.user_id <> v_uid then
    select o.name, o.slug into v_org_name, v_org_slug from public.organizations o where o.id = v_member.organization_id;
    perform private.notify(v_member.user_id, v_member.organization_id, 'member.roles_updated',
      format('Your roles in %s were updated', v_org_name), null, format('/o/%s', v_org_slug));
  end if;
end;
$$;

create function public.set_member_status(p_member uuid, p_status text) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_member public.organization_members;
  v_org_name text;
begin
  perform private.require_user();
  select * into v_member from public.organization_members where id = p_member for update;
  if v_member.id is null or not authz.is_active_member(v_member.organization_id) then
    perform private.fail('CCC_NOT_FOUND');
  end if;
  perform private.assert_org_permission(v_member.organization_id, 'members.remove');
  if p_status not in ('active', 'suspended') or v_member.status = 'removed' then
    perform private.fail('CCC_INVALID', 'Invalid member status change.');
  end if;
  perform private.assert_can_manage_member(v_member.organization_id, v_member.user_id);
  if v_member.status = p_status then
    return;
  end if;

  update public.organization_members set status = p_status where id = p_member;

  perform private.audit(v_member.organization_id, null,
    case when p_status = 'suspended' then 'member.suspended' else 'member.reactivated' end,
    'member', p_member, jsonb_build_object('user_id', v_member.user_id));
  select o.name into v_org_name from public.organizations o where o.id = v_member.organization_id;
  perform private.notify(v_member.user_id, null, 'member.status_changed',
    case when p_status = 'suspended'
      then format('Your access to %s was suspended', v_org_name)
      else format('Your access to %s was restored', v_org_name) end);
end;
$$;

create function private.deactivate_membership(p_member uuid) returns void
language sql security definer set search_path = ''
as $$
  delete from public.team_members where member_id = p_member;
  delete from public.member_roles where member_id = p_member;
  update public.organization_members set status = 'removed' where id = p_member;
$$;

create function public.remove_member(p_member uuid) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_member public.organization_members;
  v_org_name text;
begin
  perform private.require_user();
  select * into v_member from public.organization_members where id = p_member for update;
  if v_member.id is null or not authz.is_active_member(v_member.organization_id) or v_member.status = 'removed' then
    perform private.fail('CCC_NOT_FOUND');
  end if;
  perform private.assert_org_permission(v_member.organization_id, 'members.remove');
  perform private.assert_can_manage_member(v_member.organization_id, v_member.user_id);

  perform private.deactivate_membership(p_member);

  perform private.audit(v_member.organization_id, null, 'member.removed', 'member', p_member,
    jsonb_build_object('user_id', v_member.user_id));
  select o.name into v_org_name from public.organizations o where o.id = v_member.organization_id;
  perform private.notify(v_member.user_id, null, 'member.removed', format('You were removed from %s', v_org_name));
end;
$$;

create function public.leave_organization(p_org uuid) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := private.require_user();
  v_member uuid := authz.active_member_id(p_org);
begin
  if v_member is null then
    perform private.fail('CCC_NOT_FOUND');
  end if;
  perform private.deactivate_membership(v_member);
  perform private.audit(p_org, null, 'member.left', 'member', v_member, jsonb_build_object('user_id', v_uid));
end;
$$;

create function public.transfer_ownership(p_org uuid, p_member uuid) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := private.require_user();
  v_actor_member uuid := authz.active_member_id(p_org);
  v_target public.organization_members;
  v_owner_role uuid;
  v_admin_role uuid;
  v_org_name text;
begin
  if v_actor_member is null then
    perform private.fail('CCC_NOT_FOUND');
  end if;
  if not authz.is_org_owner(p_org) then
    perform private.fail('CCC_FORBIDDEN', 'Only owners can transfer ownership.');
  end if;
  if not authz.mfa_satisfied(p_org, 'roles.manage') then
    perform private.fail('CCC_MFA_REQUIRED');
  end if;
  select * into v_target from public.organization_members where id = p_member and organization_id = p_org;
  if v_target.id is null or v_target.status <> 'active' then
    perform private.fail('CCC_INVALID', 'Ownership can only be transferred to an active member.');
  end if;
  if v_target.id = v_actor_member then
    perform private.fail('CCC_INVALID', 'You already own this organization.');
  end if;

  select r.id into v_owner_role from public.roles r where r.organization_id = p_org and r.key = 'owner';
  select r.id into v_admin_role from public.roles r where r.organization_id = p_org and r.key = 'administrator';

  insert into public.member_roles (organization_id, member_id, role_id, assigned_by)
  values (p_org, p_member, v_owner_role, v_uid) on conflict do nothing;
  insert into public.member_roles (organization_id, member_id, role_id, assigned_by)
  values (p_org, v_actor_member, v_admin_role, v_uid) on conflict do nothing;
  delete from public.member_roles where member_id = v_actor_member and role_id = v_owner_role;

  perform private.audit(p_org, null, 'organization.ownership_transferred', 'member', p_member,
    jsonb_build_object('from_user_id', v_uid, 'to_user_id', v_target.user_id));
  select o.name into v_org_name from public.organizations o where o.id = p_org;
  perform private.notify(v_target.user_id, p_org, 'organization.ownership_transferred',
    format('You are now an owner of %s', v_org_name));
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- Roles
-- ---------------------------------------------------------------------------------------------

create function public.create_role(p_org uuid, p_name text, p_description text, p_permissions text[]) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := private.require_user();
  v_permissions text[] := private.validate_permission_keys(p_permissions);
  v_name text := btrim(coalesce(p_name, ''));
  v_role uuid;
begin
  perform private.assert_org_permission(p_org, 'roles.manage');
  perform private.assert_org_active(p_org);
  if char_length(v_name) not between 1 and 60 then
    perform private.fail('CCC_INVALID', 'Role name must be 1-60 characters.');
  end if;
  if not (v_permissions <@ authz.user_permission_set(p_org, v_uid)) then
    perform private.fail('CCC_FORBIDDEN', 'You cannot grant permissions you do not have.');
  end if;

  begin
    insert into public.roles (organization_id, name, description)
    values (p_org, v_name, nullif(btrim(coalesce(p_description, '')), ''))
    returning id into v_role;
  exception when unique_violation then
    perform private.fail('CCC_CONFLICT', 'A role with this name already exists.');
  end;

  insert into public.role_permissions (organization_id, role_id, permission_key)
  select p_org, v_role, k from unnest(v_permissions) k;

  perform private.audit(p_org, null, 'role.created', 'role', v_role,
    jsonb_build_object('name', v_name, 'permissions', to_jsonb(v_permissions)));
  return v_role;
end;
$$;

create function public.update_role(p_role uuid, p_name text, p_description text, p_permissions text[]) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := private.require_user();
  v_role public.roles;
  v_permissions text[] := private.validate_permission_keys(p_permissions);
  v_old text[];
  v_name text := btrim(coalesce(p_name, ''));
begin
  select * into v_role from public.roles where id = p_role for update;
  if v_role.id is null or not authz.is_active_member(v_role.organization_id) then
    perform private.fail('CCC_NOT_FOUND');
  end if;
  perform private.assert_org_permission(v_role.organization_id, 'roles.manage');
  perform private.assert_org_active(v_role.organization_id);
  if v_role.is_locked then
    perform private.fail('CCC_FORBIDDEN', 'This role is locked and cannot be edited.');
  end if;
  if char_length(v_name) not between 1 and 60 then
    perform private.fail('CCC_INVALID', 'Role name must be 1-60 characters.');
  end if;
  if v_role.is_system and v_name <> v_role.name then
    perform private.fail('CCC_INVALID', 'System roles cannot be renamed.');
  end if;
  v_old := authz.role_permission_set(p_role);
  if not ((v_old || v_permissions) <@ authz.user_permission_set(v_role.organization_id, v_uid)) then
    perform private.fail('CCC_FORBIDDEN', 'You cannot edit a role with permissions you do not have.');
  end if;

  begin
    update public.roles set name = v_name, description = nullif(btrim(coalesce(p_description, '')), '') where id = p_role;
  exception when unique_violation then
    perform private.fail('CCC_CONFLICT', 'A role with this name already exists.');
  end;

  delete from public.role_permissions where role_id = p_role and not (permission_key = any (v_permissions));
  insert into public.role_permissions (organization_id, role_id, permission_key)
  select v_role.organization_id, p_role, k from unnest(v_permissions) k
  on conflict do nothing;

  perform private.audit(v_role.organization_id, null, 'role.updated', 'role', p_role,
    jsonb_build_object(
      'name', v_name,
      'added', to_jsonb(array(select unnest(v_permissions) except select unnest(v_old))),
      'removed', to_jsonb(array(select unnest(v_old) except select unnest(v_permissions)))
    ));
end;
$$;

create function public.delete_role(p_role uuid) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := private.require_user();
  v_role public.roles;
begin
  select * into v_role from public.roles where id = p_role for update;
  if v_role.id is null or not authz.is_active_member(v_role.organization_id) then
    perform private.fail('CCC_NOT_FOUND');
  end if;
  perform private.assert_org_permission(v_role.organization_id, 'roles.manage');
  if v_role.is_system then
    perform private.fail('CCC_FORBIDDEN', 'System roles cannot be deleted.');
  end if;
  if not (authz.role_permission_set(p_role) <@ authz.user_permission_set(v_role.organization_id, v_uid)) then
    perform private.fail('CCC_FORBIDDEN', 'You cannot delete a role with permissions you do not have.');
  end if;
  if exists (select 1 from public.project_role_gates g where g.role_id = p_role) then
    perform private.fail('CCC_CONFLICT', 'This role gates one or more projects. Remove it from those project gates first.');
  end if;

  delete from public.roles where id = p_role;
  perform private.audit(v_role.organization_id, null, 'role.deleted', 'role', p_role, jsonb_build_object('name', v_role.name));
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- Teams
-- ---------------------------------------------------------------------------------------------

create function public.create_team(p_org uuid, p_name text, p_description text) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_name text := btrim(coalesce(p_name, ''));
  v_team uuid;
begin
  perform private.require_user();
  perform private.assert_org_permission(p_org, 'teams.manage');
  perform private.assert_org_active(p_org);
  if char_length(v_name) not between 1 and 80 then
    perform private.fail('CCC_INVALID', 'Team name must be 1-80 characters.');
  end if;
  begin
    insert into public.teams (organization_id, name, description)
    values (p_org, v_name, nullif(btrim(coalesce(p_description, '')), ''))
    returning id into v_team;
  exception when unique_violation then
    perform private.fail('CCC_CONFLICT', 'A team with this name already exists.');
  end;
  perform private.audit(p_org, null, 'team.created', 'team', v_team, jsonb_build_object('name', v_name));
  return v_team;
end;
$$;

create function public.update_team(p_team uuid, p_name text, p_description text) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_team public.teams;
  v_name text := btrim(coalesce(p_name, ''));
begin
  perform private.require_user();
  select * into v_team from public.teams where id = p_team for update;
  if v_team.id is null or not authz.is_active_member(v_team.organization_id) then
    perform private.fail('CCC_NOT_FOUND');
  end if;
  perform private.assert_org_permission(v_team.organization_id, 'teams.manage');
  if char_length(v_name) not between 1 and 80 then
    perform private.fail('CCC_INVALID', 'Team name must be 1-80 characters.');
  end if;
  begin
    update public.teams set name = v_name, description = nullif(btrim(coalesce(p_description, '')), '') where id = p_team;
  exception when unique_violation then
    perform private.fail('CCC_CONFLICT', 'A team with this name already exists.');
  end;
  perform private.audit(v_team.organization_id, null, 'team.updated', 'team', p_team, jsonb_build_object('name', v_name));
end;
$$;

create function public.delete_team(p_team uuid) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_team public.teams;
begin
  perform private.require_user();
  select * into v_team from public.teams where id = p_team;
  if v_team.id is null or not authz.is_active_member(v_team.organization_id) then
    perform private.fail('CCC_NOT_FOUND');
  end if;
  perform private.assert_org_permission(v_team.organization_id, 'teams.manage');
  delete from public.teams where id = p_team;
  perform private.audit(v_team.organization_id, null, 'team.deleted', 'team', p_team, jsonb_build_object('name', v_team.name));
end;
$$;

create function public.set_team_members(p_team uuid, p_member_ids uuid[]) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_team public.teams;
  v_members uuid[] := array(select distinct m from unnest(coalesce(p_member_ids, '{}')) m);
begin
  perform private.require_user();
  select * into v_team from public.teams where id = p_team;
  if v_team.id is null or not authz.is_active_member(v_team.organization_id) then
    perform private.fail('CCC_NOT_FOUND');
  end if;
  perform private.assert_org_permission(v_team.organization_id, 'teams.manage');
  if exists (
    select 1 from unnest(v_members) mid
    where not exists (
      select 1 from public.organization_members m
      where m.id = mid and m.organization_id = v_team.organization_id and m.status = 'active'
    )
  ) then
    perform private.fail('CCC_INVALID', 'Team members must be active members of this organization.');
  end if;

  delete from public.team_members where team_id = p_team and not (member_id = any (v_members));
  insert into public.team_members (organization_id, team_id, member_id)
  select v_team.organization_id, p_team, m from unnest(v_members) m
  on conflict do nothing;

  perform private.audit(v_team.organization_id, null, 'team.members_updated', 'team', p_team,
    jsonb_build_object('member_ids', to_jsonb(v_members)));
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- Projects and role gates
-- ---------------------------------------------------------------------------------------------

create function public.create_project(p_org uuid, p_name text, p_slug text, p_description text, p_time_zone text) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := private.require_user();
  v_name text := btrim(coalesce(p_name, ''));
  v_slug text := private.validate_slug(p_slug);
  v_time_zone text := private.validate_time_zone(coalesce(p_time_zone, 'UTC'));
  v_project uuid;
begin
  perform private.assert_org_permission(p_org, 'projects.create');
  perform private.assert_org_active(p_org);
  if char_length(v_name) not between 1 and 100 then
    perform private.fail('CCC_INVALID', 'Project name must be 1-100 characters.');
  end if;
  begin
    insert into public.projects (organization_id, name, slug, description, created_by)
    values (p_org, v_name, v_slug, nullif(btrim(coalesce(p_description, '')), ''), v_uid)
    returning id into v_project;
  exception when unique_violation then
    perform private.fail('CCC_CONFLICT', 'A project with this URL already exists in this organization.');
  end;
  insert into public.project_settings (project_id, organization_id, time_zone) values (v_project, p_org, v_time_zone);
  perform private.audit(p_org, v_project, 'project.created', 'project', v_project,
    jsonb_build_object('name', v_name, 'slug', v_slug));
  return v_project;
end;
$$;

create function public.update_project(p_project uuid, p_name text, p_slug text, p_description text, p_time_zone text) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_org uuid := private.assert_project_permission(p_project, 'projects.update');
  v_name text := btrim(coalesce(p_name, ''));
  v_slug text := private.validate_slug(p_slug);
  v_time_zone text := private.validate_time_zone(coalesce(p_time_zone, 'UTC'));
begin
  perform private.require_user();
  perform private.assert_org_active(v_org);
  if char_length(v_name) not between 1 and 100 then
    perform private.fail('CCC_INVALID', 'Project name must be 1-100 characters.');
  end if;
  begin
    update public.projects
    set name = v_name, slug = v_slug, description = nullif(btrim(coalesce(p_description, '')), '')
    where id = p_project;
  exception when unique_violation then
    perform private.fail('CCC_CONFLICT', 'A project with this URL already exists in this organization.');
  end;
  update public.project_settings set time_zone = v_time_zone where project_id = p_project;
  perform private.audit(v_org, p_project, 'project.updated', 'project', p_project,
    jsonb_build_object('name', v_name, 'slug', v_slug, 'time_zone', v_time_zone));
end;
$$;

create function public.set_project_status(p_project uuid, p_status text) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_org uuid := private.assert_project_permission(p_project, 'projects.delete');
begin
  perform private.require_user();
  if p_status not in ('active', 'archived') then
    perform private.fail('CCC_INVALID', 'Invalid status.');
  end if;
  update public.projects
  set status = p_status, archived_at = case when p_status = 'archived' then now() else null end
  where id = p_project;
  perform private.audit(v_org, p_project, 'project.status_changed', 'project', p_project, jsonb_build_object('status', p_status));
end;
$$;

create function public.delete_project(p_project uuid) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_org uuid := private.assert_project_permission(p_project, 'projects.delete');
  v_project public.projects;
begin
  perform private.require_user();
  select * into v_project from public.projects where id = p_project for update;
  if v_project.status <> 'archived' then
    perform private.fail('CCC_INVALID', 'Archive the project before deleting it.');
  end if;
  delete from public.projects where id = p_project;
  -- Organization-level: project-scoped audit rows are only visible while the project exists.
  perform private.audit(v_org, null, 'project.deleted', 'project', p_project,
    jsonb_build_object('name', v_project.name, 'slug', v_project.slug));
end;
$$;

create function public.set_project_gates(p_project uuid, p_mode text, p_role_ids uuid[]) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := private.require_user();
  v_org uuid := private.assert_project_permission(p_project, 'projects.gates.manage');
  v_roles uuid[] := array(select distinct r from unnest(coalesce(p_role_ids, '{}')) r);
  v_old_mode text;
  v_old_roles uuid[];
begin
  if p_mode not in ('any', 'all') then
    perform private.fail('CCC_INVALID', 'Gate mode must be ANY or ALL.');
  end if;
  perform private.assert_roles_in_org(v_org, v_roles);

  select p.gate_mode into v_old_mode from public.projects p where p.id = p_project for update;
  v_old_roles := array(select g.role_id from public.project_role_gates g where g.project_id = p_project);

  update public.projects set gate_mode = p_mode where id = p_project;
  delete from public.project_role_gates where project_id = p_project and not (role_id = any (v_roles));
  insert into public.project_role_gates (organization_id, project_id, role_id)
  select v_org, p_project, r from unnest(v_roles) r
  on conflict do nothing;

  if not authz.is_org_admin(v_org) and not authz.project_gates_satisfied(p_project, v_uid) then
    perform private.fail('CCC_FORBIDDEN', 'These gates would remove your own access to the project.');
  end if;

  perform private.audit(v_org, p_project, 'project.gates_updated', 'project', p_project,
    jsonb_build_object('mode', jsonb_build_object('from', v_old_mode, 'to', p_mode),
                       'role_ids', jsonb_build_object('from', to_jsonb(v_old_roles), 'to', to_jsonb(v_roles))));
end;
$$;

create function public.project_access_preview(p_project uuid) returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_org uuid := private.assert_project_permission(p_project, 'projects.gates.manage');
begin
  perform private.require_user();
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'member_id', m.id,
      'user_id', m.user_id,
      'display_name', pr.display_name,
      'email', pr.email,
      'can_view', authz.user_can_access_project(p_project, m.user_id, 'projects.view'),
      'reason', case
        when not authz.user_has_permission(v_org, m.user_id, 'projects.view') then 'missing_permission'
        when authz.user_has_role_key(v_org, m.user_id, array['owner', 'administrator']) then 'admin_bypass'
        when not exists (select 1 from public.project_role_gates g where g.project_id = p_project) then 'ungated'
        when authz.project_gates_satisfied(p_project, m.user_id) then 'gate_satisfied'
        else 'gate_failed'
      end
    ) order by coalesce(pr.display_name, pr.email))
    from public.organization_members m
    left join public.profiles pr on pr.id = m.user_id
    where m.organization_id = v_org and m.status = 'active'
  ), '[]'::jsonb);
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- Search (SECURITY INVOKER: Row Level Security filters every result)
-- ---------------------------------------------------------------------------------------------

create function public.search_org(p_org uuid, p_query text, p_limit integer default 8)
returns table (kind text, id uuid, title text, subtitle text, slug text)
language sql stable security invoker set search_path = ''
as $$
  with params as (
    select
      '%' || replace(replace(replace(btrim(coalesce(p_query, '')), '\', '\\'), '%', '\%'), '_', '\_') || '%' as pattern,
      least(greatest(coalesce(p_limit, 8), 1), 25) as lim
  )
  (select 'project'::text, p.id, p.name, p.description, p.slug
   from public.projects p, params
   where p.organization_id = p_org and (p.name ilike params.pattern or p.slug ilike params.pattern)
   order by p.status, p.name
   limit (select lim from params))
  union all
  (select 'member'::text, m.id, coalesce(pr.display_name, pr.email), pr.email, null
   from public.organization_members m
   join public.profiles pr on pr.id = m.user_id, params
   where m.organization_id = p_org and m.status = 'active'
     and (pr.display_name ilike params.pattern or pr.email ilike params.pattern)
   order by coalesce(pr.display_name, pr.email)
   limit (select lim from params))
  union all
  (select 'team'::text, t.id, t.name, t.description, null
   from public.teams t, params
   where t.organization_id = p_org and t.name ilike params.pattern
   order by t.name
   limit (select lim from params));
$$;

-- ---------------------------------------------------------------------------------------------
-- Account: sessions, legal, onboarding, recovery codes, personal audit, export, deletion
-- ---------------------------------------------------------------------------------------------

create function public.list_my_sessions() returns jsonb
language sql stable security definer set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
      'id', s.id,
      'created_at', s.created_at,
      'updated_at', s.updated_at,
      'refreshed_at', s.refreshed_at,
      'user_agent', s.user_agent,
      'ip', host(s.ip),
      'aal', s.aal,
      'not_after', s.not_after,
      'is_current', s.id::text = (auth.jwt() ->> 'session_id')
    ) order by coalesce(s.refreshed_at, s.updated_at, s.created_at) desc), '[]'::jsonb)
  from auth.sessions s
  where s.user_id = auth.uid();
$$;

create function public.revoke_my_session(p_session uuid) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := private.require_user();
begin
  if p_session::text = (auth.jwt() ->> 'session_id') then
    perform private.fail('CCC_INVALID', 'Use sign out to end your current session.');
  end if;
  delete from auth.sessions s where s.id = p_session and s.user_id = v_uid;
  if not found then
    perform private.fail('CCC_NOT_FOUND');
  end if;
  perform private.audit(null, null, 'auth.session_revoked', 'session', p_session, '{}'::jsonb);
end;
$$;

create function public.accept_legal_documents(p_terms_version text, p_privacy_version text) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := private.require_user();
begin
  if coalesce(p_terms_version, '') = '' or coalesce(p_privacy_version, '') = '' then
    perform private.fail('CCC_INVALID', 'Document versions are required.');
  end if;
  insert into public.legal_acceptances (user_id, document, version)
  values (v_uid, 'terms', left(p_terms_version, 32)), (v_uid, 'privacy', left(p_privacy_version, 32))
  on conflict do nothing;
  perform private.audit(null, null, 'account.legal_accepted', 'user', v_uid,
    jsonb_build_object('terms', p_terms_version, 'privacy', p_privacy_version));
end;
$$;

create function public.complete_onboarding() returns void
language sql security definer set search_path = ''
as $$
  update public.profiles set onboarding_completed_at = coalesce(onboarding_completed_at, now()) where id = auth.uid();
$$;

create function public.replace_recovery_codes(p_code_hashes text[]) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := private.require_user();
begin
  if coalesce(auth.jwt() ->> 'aal', 'aal1') <> 'aal2' then
    perform private.fail('CCC_MFA_REQUIRED', 'Verify your authenticator before generating recovery codes.');
  end if;
  if cardinality(p_code_hashes) <> 10
     or exists (select 1 from unnest(p_code_hashes) h where h !~ '^[0-9a-f]{64}$') then
    perform private.fail('CCC_INVALID', 'Invalid recovery codes.');
  end if;
  delete from public.mfa_recovery_codes where user_id = v_uid;
  insert into public.mfa_recovery_codes (user_id, code_hash) select v_uid, h from unnest(p_code_hashes) h;
  perform private.audit(null, null, 'auth.recovery_codes_generated', 'user', v_uid, '{}'::jsonb);
end;
$$;

create function public.recovery_codes_remaining() returns integer
language sql stable security definer set search_path = ''
as $$
  select count(*)::integer from public.mfa_recovery_codes c where c.user_id = auth.uid() and c.used_at is null;
$$;

create function public.record_user_event(p_action text, p_metadata jsonb default '{}'::jsonb) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := private.require_user();
begin
  if p_action not in (
    'auth.signed_in', 'auth.signed_out', 'auth.mfa_enrolled', 'auth.mfa_unenrolled', 'auth.mfa_verified',
    'auth.password_changed', 'auth.email_change_requested', 'auth.other_sessions_revoked',
    'account.profile_updated', 'account.preferences_updated', 'account.data_exported'
  ) then
    perform private.fail('CCC_INVALID', 'Unknown event.');
  end if;
  perform private.audit(null, null, p_action, 'user', v_uid, coalesce(p_metadata, '{}'::jsonb) - 'password' - 'token');
end;
$$;

create function public.account_deletion_blockers() returns jsonb
language sql stable security definer set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object('organization_id', o.id, 'name', o.name, 'slug', o.slug) order by o.name), '[]'::jsonb)
  from public.organizations o
  where authz.user_has_role_key(o.id, auth.uid(), array['owner'])
    and not exists (
      select 1
      from public.member_roles mr
      join public.roles r on r.id = mr.role_id and r.key = 'owner'
      join public.organization_members m on m.id = mr.member_id and m.status = 'active'
      where mr.organization_id = o.id and m.user_id <> auth.uid()
    );
$$;

create function public.export_my_data() returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_uid uuid := private.require_user();
begin
  return jsonb_build_object(
    'generated_at', now(),
    'user', (select jsonb_build_object('id', u.id, 'email', u.email, 'created_at', u.created_at,
                                       'last_sign_in_at', u.last_sign_in_at, 'email_confirmed_at', u.email_confirmed_at)
             from auth.users u where u.id = v_uid),
    'profile', (select to_jsonb(p) from public.profiles p where p.id = v_uid),
    'legal_acceptances', coalesce((select jsonb_agg(to_jsonb(l) order by l.accepted_at) from public.legal_acceptances l where l.user_id = v_uid), '[]'::jsonb),
    'memberships', coalesce((
      select jsonb_agg(jsonb_build_object(
        'organization', o.name, 'organization_slug', o.slug, 'status', m.status, 'joined_at', m.joined_at,
        'roles', (select coalesce(jsonb_agg(r.name order by r.name), '[]'::jsonb) from public.member_roles mr join public.roles r on r.id = mr.role_id where mr.member_id = m.id)
      ) order by o.name)
      from public.organization_members m join public.organizations o on o.id = m.organization_id
      where m.user_id = v_uid), '[]'::jsonb),
    'sessions', public.list_my_sessions(),
    'notifications', coalesce((select jsonb_agg(jsonb_build_object('type', n.type, 'title', n.title, 'created_at', n.created_at, 'read_at', n.read_at) order by n.created_at desc)
                               from public.notifications n where n.user_id = v_uid), '[]'::jsonb),
    'security_events', coalesce((select jsonb_agg(jsonb_build_object('action', a.action, 'created_at', a.created_at, 'metadata', a.metadata) order by a.created_at desc)
                                 from (select * from public.audit_logs a where a.actor_user_id = v_uid and a.organization_id is null order by a.created_at desc limit 1000) a), '[]'::jsonb)
  );
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- Function privileges
-- ---------------------------------------------------------------------------------------------

revoke all on all functions in schema private from public, anon, authenticated;
revoke execute on all functions in schema public from public, anon;
grant execute on all functions in schema public to authenticated, service_role;
grant execute on function public.health_check() to anon;
