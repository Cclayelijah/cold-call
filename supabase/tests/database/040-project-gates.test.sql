-- Project role gates: ANY/ALL evaluation, admin bypass, permission requirement, lockout protection,
-- non-discoverability and immediate effect of role and gate changes.
begin;
\ir _helpers.psql
select * from no_plan();

select tests.create_user('ada');   -- owner
select tests.create_user('alan');  -- administrator (bypasses gates)
select tests.create_user('cara');  -- manager, holds no gate roles
select tests.create_user('sam');   -- sales rep + closers
select tests.create_user('sue');   -- sales rep + closers + seniors
select tests.create_user('nora');  -- only a gate role without projects.view
select tests.create_user('aud');   -- auditor with audit.view
select tests.create_org('ada', 'gate-org', '{"alan": "administrator", "cara": "manager", "sam": "sales_rep", "sue": "sales_rep"}');

select tests.authenticate_as('ada');
select public.create_role(tests.org_id('gate-org'), 'Closers', null, array['projects.view']);
select public.create_role(tests.org_id('gate-org'), 'Seniors', null, array['projects.view']);
select public.create_role(tests.org_id('gate-org'), 'Badge', null, array['members.view']);
select public.create_role(tests.org_id('gate-org'), 'Auditors', null, array['audit.view', 'projects.view']);
select public.create_role(tests.org_id('gate-org'), 'Gate Managers', null, array['projects.view', 'projects.gates.manage']);

select public.create_project(tests.org_id('gate-org'), 'Open Project', 'open', null, 'UTC');
select public.create_project(tests.org_id('gate-org'), 'Any Project', 'any-proj', null, 'UTC');
select public.create_project(tests.org_id('gate-org'), 'All Project', 'all-proj', null, 'UTC');
select public.create_project(tests.org_id('gate-org'), 'Badge Project', 'badge-proj', null, 'UTC');
select public.set_project_gates(tests.project_id('gate-org', 'any-proj'), 'any',
  array[tests.role_id('gate-org', 'Closers'), tests.role_id('gate-org', 'Seniors')]);
select public.set_project_gates(tests.project_id('gate-org', 'all-proj'), 'all',
  array[tests.role_id('gate-org', 'Closers'), tests.role_id('gate-org', 'Seniors')]);
select public.set_project_gates(tests.project_id('gate-org', 'badge-proj'), 'any', array[tests.role_id('gate-org', 'Badge')]);

reset role;
select tests.grant_role('gate-org', 'sam', 'Closers');
select tests.grant_role('gate-org', 'sue', 'Closers');
select tests.grant_role('gate-org', 'sue', 'Seniors');
insert into public.organization_members (organization_id, user_id) values (tests.org_id('gate-org'), tests.user_id('nora'));
select tests.grant_role('gate-org', 'nora', 'Badge');
insert into public.organization_members (organization_id, user_id) values (tests.org_id('gate-org'), tests.user_id('aud'));
select tests.grant_role('gate-org', 'aud', 'Auditors');

-- Visibility matrix -------------------------------------------------------------------------

select tests.authenticate_as('ada');
select results_eq($$ select slug from public.projects order by slug $$,
  array['all-proj', 'any-proj', 'badge-proj', 'open'], 'owners see every project');
select tests.authenticate_as('alan');
select results_eq($$ select slug from public.projects order by slug $$,
  array['all-proj', 'any-proj', 'badge-proj', 'open'], 'administrators bypass gates');
select tests.authenticate_as('cara');
select results_eq($$ select slug from public.projects order by slug $$, array['open'],
  'members without gate roles only see ungated projects');
select tests.authenticate_as('sam');
select results_eq($$ select slug from public.projects order by slug $$, array['any-proj', 'open'],
  'ANY gates admit holders of one listed role; ALL gates do not');
select tests.authenticate_as('sue');
select results_eq($$ select slug from public.projects order by slug $$, array['all-proj', 'any-proj', 'open'],
  'ALL gates admit holders of every listed role');
select tests.authenticate_as('nora');
select is_empty($$ select 1 from public.projects $$, 'gates never grant permissions: a gate role without projects.view sees nothing');
select ok(authz.project_gates_satisfied(tests.project_id('gate-org', 'badge-proj'), tests.user_id('nora')),
  'nora satisfies the badge gate but still lacks projects.view');

-- Hidden projects are not discoverable ------------------------------------------------------

select tests.authenticate_as('cara');
select is_empty($$ select 1 from public.project_settings where project_id = tests.project_id('gate-org', 'any-proj') $$,
  'settings of hidden projects are invisible');
select is_empty($$ select 1 from public.project_role_gates where project_id = tests.project_id('gate-org', 'any-proj') $$,
  'gates of hidden projects are invisible');
select results_eq($$ select title from public.search_org(tests.org_id('gate-org'), 'project', 25) where kind = 'project' $$,
  array['Open Project'], 'search only returns accessible projects');
select throws_ok($$ select public.update_project(tests.project_id('gate-org', 'any-proj'), 'Renamed', 'any-proj', null, 'UTC') $$,
  'P0002', 'CCC_NOT_FOUND', 'writes to hidden projects report not found rather than forbidden');
select throws_ok($$ select public.project_access_preview(tests.project_id('gate-org', 'any-proj')) $$,
  'P0002', 'CCC_NOT_FOUND', 'hidden projects cannot be probed through the preview');

select tests.authenticate_as('aud');
select ok(exists (select 1 from public.audit_logs where project_id = tests.project_id('gate-org', 'open')),
  'auditors see audit events of accessible projects');
select ok(not exists (select 1 from public.audit_logs where project_id = tests.project_id('gate-org', 'any-proj')),
  'auditors do not see audit events of hidden projects');
select ok(exists (select 1 from public.audit_logs where action = 'role.created'), 'auditors see organization-level events');

-- Role and gate changes apply immediately ---------------------------------------------------

select tests.authenticate_as('ada');
select public.set_member_roles(tests.member_id('gate-org', 'cara'),
  array[tests.role_id('gate-org', 'manager'), tests.role_id('gate-org', 'Closers')]);
select tests.authenticate_as('cara');
select ok(exists (select 1 from public.projects where slug = 'any-proj'), 'gaining a gate role reveals the project immediately');

select tests.authenticate_as('ada');
select public.set_project_gates(tests.project_id('gate-org', 'any-proj'), 'any', array[tests.role_id('gate-org', 'Seniors')]);
select tests.authenticate_as('sam');
select ok(not exists (select 1 from public.projects where slug = 'any-proj'), 'tightening gates hides the project immediately');
select tests.authenticate_as('cara');
select ok(not exists (select 1 from public.projects where slug = 'any-proj'), 'tightening gates applies to every affected member');

select tests.authenticate_as('ada');
select public.set_project_gates(tests.project_id('gate-org', 'all-proj'), 'all', '{}');
select tests.authenticate_as('sam');
select ok(exists (select 1 from public.projects where slug = 'all-proj'), 'an ALL gate with no roles is ungated');

-- Lockout protection ------------------------------------------------------------------------

select tests.authenticate_as('ada');
select public.set_member_roles(tests.member_id('gate-org', 'cara'),
  array[tests.role_id('gate-org', 'manager'), tests.role_id('gate-org', 'Closers'), tests.role_id('gate-org', 'Gate Managers')]);

select tests.authenticate_as('cara');
select throws_ok($$ select public.set_project_gates(tests.project_id('gate-org', 'open'), 'any', array[tests.role_id('gate-org', 'Seniors')]) $$,
  '42501', 'CCC_FORBIDDEN', 'non-administrators cannot set gates that lock themselves out');
select ok(exists (select 1 from public.projects where slug = 'open'), 'a rejected gate change leaves access unchanged');
select lives_ok($$ select public.set_project_gates(tests.project_id('gate-org', 'open'), 'any', array[tests.role_id('gate-org', 'Closers')]) $$,
  'non-administrators can set gates they satisfy');
select throws_ok($$ select public.set_project_gates(tests.project_id('gate-org', 'open'), 'some', '{}') $$,
  '22023', 'CCC_INVALID', 'gate mode must be any or all');

select tests.authenticate_as('alan');
select lives_ok($$ select public.set_project_gates(tests.project_id('gate-org', 'open'), 'all', array[tests.role_id('gate-org', 'Seniors')]) $$,
  'administrators may set gates they do not satisfy');
select ok(exists (select 1 from public.projects where slug = 'open'), 'administrators keep access through the bypass');

-- Access preview explains each member's result ----------------------------------------------

select tests.authenticate_as('ada');
select results_eq(
  $$ select e ->> 'reason'
     from jsonb_array_elements(public.project_access_preview(tests.project_id('gate-org', 'badge-proj'))) e
     where (e ->> 'user_id')::uuid in (tests.user_id('alan'), tests.user_id('nora'), tests.user_id('sam'))
     order by e ->> 'display_name' $$,
  array['admin_bypass', 'missing_permission', 'gate_failed'],
  'the preview reports admin bypass, missing permission and failed gates');

-- Deletion requires archiving first ---------------------------------------------------------

select throws_ok($$ select public.delete_project(tests.project_id('gate-org', 'badge-proj')) $$,
  '22023', 'CCC_INVALID', 'active projects cannot be deleted');
select public.set_project_status(tests.project_id('gate-org', 'badge-proj'), 'archived');
select lives_ok($$ select public.delete_project(tests.project_id('gate-org', 'badge-proj')) $$, 'archived projects can be deleted');
select ok(exists (select 1 from public.audit_logs where action = 'project.deleted'), 'project deletion is audited');

select tests.authenticate_as('cara');
select throws_ok($$ select public.set_project_status(tests.project_id('gate-org', 'any-proj'), 'archived') $$,
  'P0002', 'CCC_NOT_FOUND', 'hidden projects cannot be archived');

select * from finish();
rollback;
