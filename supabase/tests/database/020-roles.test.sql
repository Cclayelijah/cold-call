-- Custom roles, multi-role assignment, anti-escalation, locked roles and immediate effect.
begin;
\ir _helpers.psql
select * from no_plan();

select tests.create_user('ada');   -- owner
select tests.create_user('alan');  -- administrator
select tests.create_user('mia');   -- manager, later also a custom role manager
select tests.create_user('sam');   -- sales representative
select tests.create_org('ada', 'roles-org', '{"alan": "administrator", "mia": "manager", "sam": "sales_rep"}');

-- Only roles.manage holders can manage roles ------------------------------------------------

select tests.authenticate_as('mia');
select throws_ok($$ select public.create_role(tests.org_id('roles-org'), 'Nope', null, array['members.view']) $$,
  '42501', 'CCC_FORBIDDEN', 'members without roles.manage cannot create roles');

select tests.authenticate_as('ada');
select tests.set('role_managers', public.create_role(tests.org_id('roles-org'), 'Role Managers', 'Delegated role admin',
  array['members.view', 'roles.manage'])::text);
select tests.set('finance_viewers', public.create_role(tests.org_id('roles-org'), 'Finance Viewers', null,
  array['finance.view'])::text);
select throws_ok($$ select public.create_role(tests.org_id('roles-org'), 'role managers', null, '{}') $$,
  '23505', 'CCC_CONFLICT', 'role names are unique per organization (case-insensitive)');
select throws_ok($$ select public.create_role(tests.org_id('roles-org'), 'Typo', null, array['contacts.veiw']) $$,
  '22023', 'CCC_INVALID', 'unknown permission keys are rejected');
select public.set_member_roles(tests.member_id('roles-org', 'mia'),
  array[tests.role_id('roles-org', 'manager'), tests.get('role_managers')::uuid]);

-- Multi-role users hold the union of their roles' permissions -------------------------------

select tests.authenticate_as('mia');
select ok(authz.has_permission(tests.org_id('roles-org'), 'roles.manage'), 'permission from the custom role applies');
select ok(authz.has_permission(tests.org_id('roles-org'), 'calls.monitor'), 'permission from the system role still applies');
select ok(not authz.has_permission(tests.org_id('roles-org'), 'finance.manage'), 'permissions outside every role are absent');

-- Anti-escalation ---------------------------------------------------------------------------

select throws_ok($$ select public.create_role(tests.org_id('roles-org'), 'Treasury', null, array['finance.manage']) $$,
  '42501', 'CCC_FORBIDDEN', 'cannot create a role with permissions the actor lacks');
select lives_ok($$ select public.create_role(tests.org_id('roles-org'), 'Prospectors', null, array['contacts.view', 'calls.make']) $$,
  'can create a role within the actor''s permissions');
select throws_ok($$ select public.update_role(tests.role_id('roles-org', 'Prospectors'), 'Prospectors', null, array['contacts.view', 'finance.manage']) $$,
  '42501', 'CCC_FORBIDDEN', 'cannot add permissions the actor lacks to a role');
select throws_ok($$ select public.update_role(tests.get('finance_viewers')::uuid, 'Finance Viewers', null, '{}') $$,
  '42501', 'CCC_FORBIDDEN', 'cannot edit a role that holds permissions the actor lacks');
select throws_ok($$ select public.delete_role(tests.get('finance_viewers')::uuid) $$,
  '42501', 'CCC_FORBIDDEN', 'cannot delete a role that holds permissions the actor lacks');
select throws_ok($$ select public.set_member_roles(tests.member_id('roles-org', 'sam'),
    array[tests.role_id('roles-org', 'sales_rep'), tests.role_id('roles-org', 'administrator')]) $$,
  '42501', 'CCC_FORBIDDEN', 'cannot assign a role with permissions the actor lacks');
select throws_ok($$ select public.set_member_roles(tests.member_id('roles-org', 'mia'),
    array[tests.role_id('roles-org', 'manager'), tests.role_id('roles-org', 'Role Managers'), tests.get('finance_viewers')::uuid]) $$,
  '42501', 'CCC_FORBIDDEN', 'cannot escalate one''s own roles');
select throws_ok($$ select public.set_member_roles(tests.member_id('roles-org', 'alan'), array[tests.role_id('roles-org', 'member')]) $$,
  '42501', 'CCC_FORBIDDEN', 'cannot change roles of a member with broader permissions');
select lives_ok($$ select public.set_member_roles(tests.member_id('roles-org', 'sam'),
    array[tests.role_id('roles-org', 'sales_rep'), tests.role_id('roles-org', 'Prospectors')]) $$,
  'can assign roles within the actor''s permissions');

-- Locked and system roles -------------------------------------------------------------------

select tests.authenticate_as('ada');
select throws_ok($$ select public.update_role(tests.role_id('roles-org', 'owner'), 'Owner', null, '{}') $$,
  '42501', 'CCC_FORBIDDEN', 'the owner role is locked');
select throws_ok($$ select public.update_role(tests.role_id('roles-org', 'administrator'), 'Administrator', null, '{}') $$,
  '42501', 'CCC_FORBIDDEN', 'the administrator role is locked');
select throws_ok($$ select public.update_role(tests.role_id('roles-org', 'sales_rep'), 'Closers', null, array['members.view']) $$,
  '22023', 'CCC_INVALID', 'system roles cannot be renamed');
select throws_ok($$ select public.delete_role(tests.role_id('roles-org', 'member')) $$,
  '42501', 'CCC_FORBIDDEN', 'system roles cannot be deleted');
select lives_ok($$ select public.update_role(tests.role_id('roles-org', 'analyst'), 'Read-only analyst', 'Tuned', array['members.view', 'analytics.view']) $$,
  'unlocked system roles can have their permissions edited');

-- Only owners can grant the owner role ------------------------------------------------------

select tests.authenticate_as('alan');
select throws_ok($$ select public.set_member_roles(tests.member_id('roles-org', 'sam'), array[tests.role_id('roles-org', 'owner')]) $$,
  '42501', 'CCC_FORBIDDEN', 'administrators cannot grant the owner role');
select throws_ok($$ select public.set_member_roles(tests.member_id('roles-org', 'ada'), array[tests.role_id('roles-org', 'administrator')]) $$,
  '42501', 'CCC_FORBIDDEN', 'administrators cannot change an owner''s roles');

select tests.authenticate_as('ada');
select throws_ok($$ select public.set_member_roles(tests.member_id('roles-org', 'sam'), '{}') $$,
  '22023', 'CCC_INVALID', 'members must keep at least one role');

-- Role changes take effect immediately, without a new session -------------------------------

select tests.authenticate_as('sam');
select ok(not authz.has_permission(tests.org_id('roles-org'), 'finance.view'), 'before assignment: no finance.view');

select tests.authenticate_as('ada');
select public.set_member_roles(tests.member_id('roles-org', 'sam'),
  array[tests.role_id('roles-org', 'sales_rep'), tests.get('finance_viewers')::uuid]);

select tests.authenticate_as('sam');
select ok(authz.has_permission(tests.org_id('roles-org'), 'finance.view'), 'role assignment applies to the existing session');
select ok((public.my_org_context(tests.org_id('roles-org')) -> 'permissions') ? 'finance.view', 'my_org_context reflects the new role');
select is((select count(*)::int from public.notifications where type = 'member.roles_updated'), 2,
  'the member is notified of each role change (by mia, then by ada)');

select tests.authenticate_as('ada');
select public.update_role(tests.get('finance_viewers')::uuid, 'Finance Viewers', null, array['finance.view', 'analytics.view']);

select tests.authenticate_as('sam');
select ok(authz.has_permission(tests.org_id('roles-org'), 'analytics.view'), 'role permission edits apply immediately');

select tests.authenticate_as('ada');
select public.set_member_roles(tests.member_id('roles-org', 'sam'), array[tests.role_id('roles-org', 'sales_rep')]);

select tests.authenticate_as('sam');
select ok(not authz.has_permission(tests.org_id('roles-org'), 'finance.view'), 'role removal applies immediately');

-- Roles that gate projects cannot be deleted ------------------------------------------------

select tests.authenticate_as('ada');
select public.create_project(tests.org_id('roles-org'), 'Vault', 'vault', null, 'UTC');
select public.set_project_gates(tests.project_id('roles-org', 'vault'), 'any', array[tests.get('finance_viewers')::uuid]);
select throws_ok($$ select public.delete_role(tests.get('finance_viewers')::uuid) $$,
  '23505', 'CCC_CONFLICT', 'roles used as project gates cannot be deleted');
select public.set_project_gates(tests.project_id('roles-org', 'vault'), 'any', '{}');
select lives_ok($$ select public.delete_role(tests.get('finance_viewers')::uuid) $$, 'ungated custom roles can be deleted');

select is((select count(*)::int from public.audit_logs where organization_id = tests.org_id('roles-org') and action like 'role.%'), 6,
  'role changes are audited');

select * from finish();
rollback;
