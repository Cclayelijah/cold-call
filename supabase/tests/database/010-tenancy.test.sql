-- Organization creation, cross-tenant isolation and composite tenant foreign keys.
begin;
\ir _helpers.psql
select * from no_plan();

select tests.create_user('ada');
select tests.create_user('ben');
select tests.create_user('cal');
select tests.create_org('ada', 'org-a', '{"cal": "sales_rep"}');
select tests.create_org('ben', 'org-b', '{"cal": "member"}');

-- Organization creation ---------------------------------------------------------------------

select is((select count(*)::int from public.roles where organization_id = tests.org_id('org-a')), 9,
  'create_organization seeds the nine system roles');
select ok(authz.user_has_role_key(tests.org_id('org-a'), tests.user_id('ada'), array['owner']),
  'the creator becomes the owner');
select ok((select grants_all_permissions and is_locked from public.roles where id = tests.role_id('org-a', 'owner')),
  'owner role grants every permission and is locked');
select is((select count(*)::int from public.audit_logs where organization_id = tests.org_id('org-a') and action = 'organization.created'), 1,
  'organization creation is audited');

select tests.authenticate_as('ada');
select throws_ok($$ select public.create_organization('Taken', 'org-b') $$, '23505', 'CCC_CONFLICT', 'duplicate slugs are rejected');
select throws_ok($$ select public.create_organization('Reserved', 'admin') $$, '23505', 'CCC_CONFLICT', 'reserved slugs are rejected');
select throws_ok($$ select public.create_organization('Bad', 'Bad Slug!') $$, '22023', 'CCC_INVALID', 'malformed slugs are rejected');
select throws_ok($$ select public.create_organization('', 'empty-name') $$, '22023', 'CCC_INVALID', 'empty names are rejected');

-- Reads are scoped to active memberships ----------------------------------------------------

select results_eq($$ select slug from public.organizations $$, array['org-a'], 'ada only sees her own organization');
select is_empty($$ select 1 from public.roles where organization_id = tests.org_id('org-b') $$, 'roles of other tenants are invisible');
select is_empty($$ select 1 from public.organization_members where organization_id = tests.org_id('org-b') $$, 'members of other tenants are invisible');
select is_empty($$ select 1 from public.profiles where id = tests.user_id('ben') $$, 'profiles of users in other tenants are invisible');
select is(public.my_org_context(tests.org_id('org-b')), null, 'my_org_context is null for foreign organizations');
select is_empty($$ select * from public.search_org(tests.org_id('org-b'), '', 25) $$, 'search returns nothing for foreign organizations');

-- Writes into another tenant behave as if the target does not exist -------------------------

select throws_ok($$ select public.create_project(tests.org_id('org-b'), 'Intrusion', 'intrusion', null, 'UTC') $$,
  'P0002', 'CCC_NOT_FOUND', 'cannot create projects in a foreign organization');
select throws_ok($$ select public.create_role(tests.org_id('org-b'), 'Spy', null, array['members.view']) $$,
  'P0002', 'CCC_NOT_FOUND', 'cannot create roles in a foreign organization');
select throws_ok($$ select public.create_invitation(tests.org_id('org-b'), 'x@pgtap.test', '{}') $$,
  'P0002', 'CCC_NOT_FOUND', 'cannot invite into a foreign organization');
select throws_ok($$ select public.set_member_roles(tests.member_id('org-b', 'ben'), array[tests.role_id('org-b', 'member')]) $$,
  'P0002', 'CCC_NOT_FOUND', 'cannot change roles of a foreign member');
select throws_ok($$ select public.update_organization(tests.org_id('org-b'), 'Hijacked', false) $$,
  'P0002', 'CCC_NOT_FOUND', 'cannot update a foreign organization');
select throws_ok($$ select public.set_member_roles(tests.member_id('org-a', 'cal'), array[tests.role_id('org-b', 'owner')]) $$,
  '22023', 'CCC_INVALID', 'roles from another organization cannot be assigned');

select public.create_project(tests.org_id('org-a'), 'Alpha', 'alpha', null, 'UTC');
select throws_ok($$ select public.set_project_gates(tests.project_id('org-a', 'alpha'), 'any', array[tests.role_id('org-b', 'member')]) $$,
  '22023', 'CCC_INVALID', 'projects cannot be gated by roles from another organization');

-- Composite foreign keys reject cross-tenant rows even for privileged writers ---------------

reset role;
select throws_ok(
  $$ insert into public.member_roles (organization_id, member_id, role_id)
     values (tests.org_id('org-a'), tests.member_id('org-a', 'cal'), tests.role_id('org-b', 'member')) $$,
  '23503', null, 'member_roles rejects a role from another organization');
select throws_ok(
  $$ insert into public.project_role_gates (organization_id, project_id, role_id)
     values (tests.org_id('org-a'), tests.project_id('org-a', 'alpha'), tests.role_id('org-b', 'member')) $$,
  '23503', null, 'project_role_gates rejects a role from another organization');
insert into public.teams (organization_id, name) values (tests.org_id('org-a'), 'A team');
select throws_ok(
  $$ insert into public.team_members (organization_id, team_id, member_id)
     values (tests.org_id('org-a'), tests.team_id('org-a', 'A team'), tests.member_id('org-b', 'cal')) $$,
  '23503', null, 'team_members rejects a member from another organization');

-- Users in several organizations see each one only while active ----------------------------

select tests.authenticate_as('cal');
select results_eq($$ select slug from public.organizations order by slug $$, array['org-a', 'org-b'],
  'a member of two organizations sees both');

select tests.authenticate_as('ben');
select public.set_member_status(tests.member_id('org-b', 'cal'), 'suspended');

select tests.authenticate_as('cal');
select results_eq($$ select slug from public.organizations $$, array['org-a'], 'suspension hides the organization immediately');
select is(public.my_org_context(tests.org_id('org-b')), null, 'suspended members have no organization context');
select ok(not authz.has_permission(tests.org_id('org-b'), 'members.view'), 'suspended members hold no permissions');

-- Archived organizations are read-only ------------------------------------------------------

select tests.authenticate_as('ada');
select public.set_organization_status(tests.org_id('org-a'), 'archived');
select throws_ok($$ select public.create_project(tests.org_id('org-a'), 'Late', 'late', null, 'UTC') $$,
  '22023', 'CCC_INVALID', 'archived organizations reject new projects');
select public.set_organization_status(tests.org_id('org-a'), 'active');
select lives_ok($$ select public.create_project(tests.org_id('org-a'), 'Late', 'late', null, 'UTC') $$,
  'restored organizations accept changes again');

select tests.authenticate_as('cal');
select throws_ok($$ select public.set_organization_status(tests.org_id('org-a'), 'archived') $$,
  '42501', 'CCC_FORBIDDEN', 'members without organization.manage cannot archive');

-- Anonymous callers -------------------------------------------------------------------------

select tests.authenticate_as_anon();
select throws_ok($$ select 1 from public.organizations $$, '42501', null, 'anon cannot read tenant tables');
select throws_ok($$ select public.create_organization('Anon', 'anon-org') $$, '42501', null, 'anon cannot call RPCs');

select * from finish();
rollback;
