-- Cross-cutting security controls: grants, RLS coverage, audit immutability, MFA policy,
-- recovery codes, notifications/profile isolation and ignoring user-editable JWT metadata.
begin;
\ir _helpers.psql
select * from no_plan();

select tests.create_user('ada');   -- owner
select tests.create_user('sam');   -- sales representative
select tests.create_user('eve');   -- stranger
select tests.create_org('ada', 'sec-org', '{"sam": "sales_rep"}');
select tests.create_org('eve', 'eve-org');

-- Schema-level guarantees -------------------------------------------------------------------

select is_empty($$
  select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity $$,
  'every public table has row level security enabled');

select is_empty($$
  select p.oid::regprocedure::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname in ('public', 'private', 'authz') and p.prosecdef
    and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) c where c like 'search_path=%') $$,
  'every SECURITY DEFINER function pins its search_path');

select is_empty($$
  select p.oid::regprocedure::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.proname <> 'health_check'
    and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')
    and has_function_privilege('anon', p.oid, 'execute') $$,
  'anon can execute no public function except health_check');

select is_empty($$
  select p.oid::regprocedure::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'private' and has_function_privilege('authenticated', p.oid, 'execute') $$,
  'authenticated cannot execute private functions');

select ok(not has_schema_privilege('authenticated', 'private', 'usage'), 'authenticated has no access to the private schema');

select is_empty($$
  select table_name || '.' || privilege_type from information_schema.role_table_grants
  where grantee = 'authenticated' and table_schema = 'public' and privilege_type in ('INSERT', 'DELETE', 'TRUNCATE') $$,
  'authenticated holds no INSERT, DELETE or TRUNCATE grants on public tables');

-- Direct DML is rejected; writes go through RPCs --------------------------------------------

select tests.authenticate_as('ada');
select throws_ok($$ insert into public.organizations (name, slug) values ('Direct', 'direct-org') $$, '42501', null,
  'direct inserts into organizations are denied');
select throws_ok($$ update public.organizations set name = 'Renamed' $$, '42501', null, 'direct updates of organizations are denied');
select throws_ok($$ delete from public.member_roles $$, '42501', null, 'direct deletes of role assignments are denied');
select throws_ok($$ insert into public.member_roles (organization_id, member_id, role_id)
  values (tests.org_id('sec-org'), tests.member_id('sec-org', 'sam'), tests.role_id('sec-org', 'owner')) $$, '42501', null,
  'direct role assignment is denied');
select throws_ok($$ insert into public.audit_logs (action) values ('fake.event') $$, '42501', null, 'clients cannot write audit logs');
select throws_ok($$ select * from public.mfa_recovery_codes $$, '42501', null, 'clients cannot read recovery code hashes');
select throws_ok($$ select * from public.account_deletion_requests $$, '42501', null, 'clients cannot read deletion requests');
select throws_ok($$ update public.profiles set onboarding_completed_at = now() where id = auth.uid() $$, '42501', null,
  'profile columns outside the allow-list cannot be updated');
select lives_ok($$ update public.profiles set display_name = 'Ada L.' where id = auth.uid() $$, 'users can edit their own profile');

select tests.authenticate_as('sam');
update public.profiles set display_name = 'Hijacked' where id = tests.user_id('ada');
reset role;
select is((select display_name from public.profiles where id = tests.user_id('ada')), 'Ada L.', 'users cannot edit other profiles');

-- Audit log is append-only even for the table owner -----------------------------------------

select throws_ok($$ update public.audit_logs set action = 'tampered.event' $$, '42501', 'audit_logs is append-only', 'audit rows cannot be updated');
select throws_ok($$ delete from public.audit_logs $$, '42501', 'audit_logs is append-only', 'audit rows cannot be deleted');
select throws_ok($$ truncate public.audit_logs $$, '42501', 'audit_logs is append-only', 'the audit table cannot be truncated');

select tests.authenticate_as('sam');
select is_empty($$ select 1 from public.audit_logs where organization_id is not null $$,
  'members without audit.view cannot read organization audit logs');

-- Profiles, legal acceptances and notifications are isolated --------------------------------

select tests.authenticate_as('sam');
select ok(exists (select 1 from public.profiles where id = tests.user_id('ada')), 'colleagues can see each other''s profiles');
select tests.authenticate_as('eve');
select is_empty($$ select 1 from public.profiles where id in (tests.user_id('ada'), tests.user_id('sam')) $$,
  'strangers cannot see profiles');

select tests.authenticate_as('ada');
select public.accept_legal_documents('2026-11-01', '2026-11-01');
select tests.authenticate_as('eve');
select is_empty($$ select 1 from public.legal_acceptances where user_id = tests.user_id('ada') $$,
  'legal acceptances are private');

reset role;
select private.notify(tests.user_id('ada'), tests.org_id('sec-org'), 'test.notice', 'For Ada');
select private.notify(tests.user_id('sam'), tests.org_id('sec-org'), 'test.notice', 'For Sam');
select tests.authenticate_as('ada');
select results_eq($$ select title from public.notifications where type = 'test.notice' $$, array['For Ada'],
  'users only see their own notifications');
select lives_ok($$ update public.notifications set read_at = now() where type = 'test.notice' $$, 'users can mark notifications read');
select throws_ok($$ update public.notifications set title = 'Edited' $$, '42501', null, 'notification content is read-only');
select throws_ok($$ update public.notifications set user_id = tests.user_id('eve') $$, '42501', null,
  'notifications cannot be reassigned');

select tests.authenticate_as('ada');
select public.remove_member(tests.member_id('sec-org', 'sam'));
select tests.authenticate_as('sam');
select is_empty($$ select 1 from public.notifications where organization_id = tests.org_id('sec-org') $$,
  'organization notifications disappear once the membership ends');
reset role;
insert into public.organization_members (organization_id, user_id) values (tests.org_id('sec-org'), tests.user_id('sam'))
  on conflict (organization_id, user_id) do update set status = 'active';
select tests.grant_role('sec-org', 'sam', 'sales_rep');

-- Authorization ignores user-editable and unexpected JWT claims -----------------------------

set local role authenticated;
select set_config('request.jwt.claims', jsonb_build_object(
  'sub', tests.user_id('eve'), 'role', 'authenticated', 'aal', 'aal1',
  'user_metadata', jsonb_build_object('role', 'owner', 'organization_id', tests.org_id('sec-org')),
  'app_metadata', jsonb_build_object('roles', jsonb_build_array('owner')),
  'org_role', 'owner')::text, true);
select is_empty($$ select 1 from public.organizations where slug = 'sec-org' $$,
  'role claims in user or app metadata grant nothing');
select ok(not authz.has_permission(tests.org_id('sec-org'), 'organization.manage'), 'permission checks ignore JWT role claims');

-- Organization MFA policy for privileged permissions ----------------------------------------

select tests.authenticate_as('ada', 'aal1');
select throws_ok($$ select public.update_organization(tests.org_id('sec-org'), 'Sec Org', true) $$,
  '42501', 'CCC_MFA_REQUIRED', 'enabling the MFA policy requires an MFA-verified session');
select tests.authenticate_as('ada', 'aal2');
select lives_ok($$ select public.update_organization(tests.org_id('sec-org'), 'Sec Org', true) $$,
  'an MFA-verified owner can enable the policy');

select tests.authenticate_as('ada', 'aal1');
select ok(not authz.has_permission(tests.org_id('sec-org'), 'audit.view'), 'privileged permissions need aal2 under the policy');
select ok(authz.has_permission(tests.org_id('sec-org'), 'projects.view'), 'non-privileged permissions still work at aal1');
select ok((public.my_org_context(tests.org_id('sec-org')) -> 'mfa_blocked_permissions') ? 'members.invite',
  'my_org_context lists permissions blocked by the policy');
select throws_ok($$ select public.create_invitation(tests.org_id('sec-org'), 'x@pgtap.test', '{}') $$,
  '42501', 'CCC_MFA_REQUIRED', 'privileged RPCs reject aal1 sessions under the policy');
select is_empty($$ select 1 from public.audit_logs where organization_id = tests.org_id('sec-org') $$,
  'privileged reads are filtered at aal1 under the policy');

select tests.authenticate_as('ada', 'aal2');
select lives_ok($$ select public.create_invitation(tests.org_id('sec-org'), 'x@pgtap.test', '{}') $$,
  'privileged RPCs work at aal2');
select isnt_empty($$ select 1 from public.audit_logs where organization_id = tests.org_id('sec-org') $$,
  'privileged reads work at aal2');

-- MFA recovery codes ------------------------------------------------------------------------

select tests.authenticate_as('ada', 'aal1');
select throws_ok($$ select public.replace_recovery_codes(array(select encode(extensions.digest(g::text, 'sha256'), 'hex') from generate_series(1, 10) g)) $$,
  '42501', 'CCC_MFA_REQUIRED', 'recovery codes can only be generated at aal2');
select tests.authenticate_as('ada', 'aal2');
select throws_ok($$ select public.replace_recovery_codes(array['abc']) $$, '22023', 'CCC_INVALID', 'malformed code hashes are rejected');
select lives_ok($$ select public.replace_recovery_codes(array(select encode(extensions.digest(g::text, 'sha256'), 'hex') from generate_series(1, 10) g)) $$,
  'ten hashed recovery codes are stored');
select is(public.recovery_codes_remaining(), 10, 'remaining recovery codes are counted');
select tests.authenticate_as('sam');
select is(public.recovery_codes_remaining(), 0, 'recovery code counts are per user');

-- Personal audit events and account data ----------------------------------------------------

select tests.authenticate_as('ada');
select throws_ok($$ select public.record_user_event('organization.deleted') $$, '22023', 'CCC_INVALID',
  'only whitelisted personal events can be recorded');
select public.record_user_event('account.profile_updated', '{"field": "display_name", "password": "hunter2"}');
select is((select metadata ->> 'password' from public.audit_logs where action = 'account.profile_updated'), null,
  'secrets are stripped from personal event metadata');
select is(public.export_my_data() #>> '{user,id}', tests.user_id('ada')::text, 'data export contains the caller''s account');
select throws_ok($$ select public.revoke_my_session(gen_random_uuid()) $$, 'P0002', 'CCC_NOT_FOUND',
  'sessions of other users cannot be revoked');

-- Avatar storage is private to the owner and their colleagues -------------------------------

select tests.authenticate_as('ada');
select lives_ok(format($$ insert into storage.objects (bucket_id, name, owner_id) values ('avatars', '%s/avatar.png', %L) $$,
  tests.user_id('ada'), tests.user_id('ada')), 'users can upload into their own avatar folder');
select throws_ok(format($$ insert into storage.objects (bucket_id, name) values ('avatars', '%s/avatar.png') $$, tests.user_id('sam')),
  '42501', null, 'users cannot upload into another user''s avatar folder');
select tests.authenticate_as('sam');
select isnt_empty($$ select 1 from storage.objects where bucket_id = 'avatars' $$, 'colleagues can read the avatar');
select tests.authenticate_as('eve');
select is_empty($$ select 1 from storage.objects where bucket_id = 'avatars' $$, 'strangers cannot read the avatar');

select * from finish();
rollback;
