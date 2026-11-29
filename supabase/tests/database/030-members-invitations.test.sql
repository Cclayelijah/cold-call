-- Invitations, suspension, removal, last-owner protection and ownership transfer.
begin;
\ir _helpers.psql
select * from no_plan();

-- Fire the deferred last-owner triggers at statement end so violations surface inside throws_ok.
set constraints all immediate;

select tests.create_user('ada');    -- owner
select tests.create_user('mia');    -- manager (members.invite)
select tests.create_user('sam');    -- sales representative
select tests.create_user('newbie');
select tests.create_user('intruder');
select tests.create_user('pending', false);
select tests.create_user('orphan');
select tests.create_org('ada', 'inv-org', '{"mia": "manager", "sam": "sales_rep"}');

-- Who may invite ----------------------------------------------------------------------------

select tests.authenticate_as('sam');
select throws_ok($$ select public.create_invitation(tests.org_id('inv-org'), 'x@pgtap.test', '{}') $$,
  '42501', 'CCC_FORBIDDEN', 'members without members.invite cannot invite');
select is_empty($$ select 1 from public.organization_invitations $$, 'members without members.invite cannot list invitations');

select tests.authenticate_as('mia');
select throws_ok($$ select public.create_invitation(tests.org_id('inv-org'), 'x@pgtap.test', array[tests.role_id('inv-org', 'administrator')]) $$,
  '42501', 'CCC_FORBIDDEN', 'cannot invite with a role broader than the inviter''s permissions');
select throws_ok($$ select public.create_invitation(tests.org_id('inv-org'), 'not-an-email', '{}') $$,
  '22023', 'CCC_INVALID', 'invalid emails are rejected');
select throws_ok($$ select public.create_invitation(tests.org_id('inv-org'), 'SAM@pgtap.test', '{}') $$,
  '23505', 'CCC_CONFLICT', 'existing members cannot be invited (case-insensitive)');

select tests.set('newbie_token', public.create_invitation(tests.org_id('inv-org'), ' Newbie@PGTAP.test ',
  array[tests.role_id('inv-org', 'sales_rep')]) ->> 'token');
select is((select email from public.organization_invitations where email like 'newbie%'), 'newbie@pgtap.test',
  'invitation emails are normalized');
select isnt((select token_hash from public.organization_invitations where email = 'newbie@pgtap.test'), tests.get('newbie_token'),
  'only a hash of the token is stored');
select throws_ok($$ select public.create_invitation(tests.org_id('inv-org'), 'newbie@pgtap.test', '{}') $$,
  '23505', 'CCC_CONFLICT', 'only one pending invitation per email');

select tests.authenticate_as('newbie');
select is((select count(*)::int from public.notifications where type = 'invitation.received'), 1,
  'existing users are notified of invitations');
select is(jsonb_array_length(public.list_my_invitations()), 1, 'invitees see their pending invitations');

-- Acceptance is bound to the invited, verified email ---------------------------------------

select tests.authenticate_as('intruder');
select is((public.get_invitation_by_token(tests.get('newbie_token')) ->> 'email_matches')::boolean, false,
  'previewing someone else''s invitation reports a mismatch');
select is(public.get_invitation_by_token('not-a-real-token'), null, 'unknown tokens reveal nothing');
select throws_ok(format('select public.accept_invitation(%L)', tests.get('newbie_token')),
  'P0001', 'CCC_INVITATION_INVALID', 'a different user cannot accept the invitation');
select is(jsonb_array_length(public.list_my_invitations()), 0, 'other users do not see the invitation');

select tests.authenticate_as('mia');
select tests.set('pending_token', public.create_invitation(tests.org_id('inv-org'), 'pending@pgtap.test', '{}') ->> 'token');
select tests.authenticate_as('pending');
select throws_ok(format('select public.accept_invitation(%L)', tests.get('pending_token')),
  'P0001', 'CCC_INVITATION_INVALID', 'users with an unverified email cannot accept');

select tests.authenticate_as('newbie');
select is((public.get_invitation_by_token(tests.get('newbie_token')) ->> 'email_matches')::boolean, true,
  'the invitee sees a matching preview');
select is(public.accept_invitation(tests.get('newbie_token')), 'inv-org', 'the invitee accepts and gets the org slug');
select ok(authz.user_has_role_key(tests.org_id('inv-org'), tests.user_id('newbie'), array['sales_rep']),
  'the invitee receives the invited roles');
select throws_ok(format('select public.accept_invitation(%L)', tests.get('newbie_token')),
  'P0001', 'CCC_INVITATION_INVALID', 'tokens cannot be reused');

select tests.authenticate_as('mia');
select is((select count(*)::int from public.notifications where type = 'member.joined'), 1, 'the inviter is notified');

-- In-app notification preferences -----------------------------------------------------------

reset role;
update public.profiles
set notification_preferences = jsonb_set(notification_preferences, '{in_app,membership}', 'false')
where id = tests.user_id('newbie');
select tests.authenticate_as('ada');
select public.set_member_roles(tests.member_id('inv-org', 'newbie'),
  array[tests.role_id('inv-org', 'sales_rep'), tests.role_id('inv-org', 'member')]);
select public.set_member_roles(tests.member_id('inv-org', 'newbie'), array[tests.role_id('inv-org', 'sales_rep')]);
select public.set_member_status(tests.member_id('inv-org', 'newbie'), 'suspended');
select public.set_member_status(tests.member_id('inv-org', 'newbie'), 'active');
select tests.authenticate_as('newbie');
select is((select count(*)::int from public.notifications where type = 'member.roles_updated'), 0,
  'muted membership notifications are not delivered');
select is((select count(*)::int from public.notifications where type = 'member.status_changed'), 2,
  'security notices are delivered even when membership notifications are muted');

-- Expiry, regeneration and revocation -------------------------------------------------------

select tests.authenticate_as('mia');
select tests.set('late_token', public.create_invitation(tests.org_id('inv-org'), 'late@pgtap.test', '{}') ->> 'token');
select tests.set('late_id', (select id::text from public.organization_invitations where email = 'late@pgtap.test'));
reset role;
update public.organization_invitations set expires_at = now() - interval '1 minute' where email = 'late@pgtap.test';
select tests.create_user('late');

select tests.authenticate_as('late');
select is(public.get_invitation_by_token(tests.get('late_token')) ->> 'status', 'expired', 'expired invitations preview as expired');
select throws_ok(format('select public.accept_invitation(%L)', tests.get('late_token')),
  'P0001', 'CCC_INVITATION_INVALID', 'expired invitations cannot be accepted');

select tests.authenticate_as('mia');
select tests.set('late_token_2', public.regenerate_invitation(tests.get('late_id')::uuid) ->> 'token');

select tests.authenticate_as('late');
select throws_ok(format('select public.accept_invitation(%L)', tests.get('late_token')),
  'P0001', 'CCC_INVITATION_INVALID', 'regeneration invalidates the previous link');
select lives_ok(format('select public.accept_invitation(%L)', tests.get('late_token_2')), 'the regenerated link works');

select tests.authenticate_as('mia');
select tests.set('gone_token', public.create_invitation(tests.org_id('inv-org'), 'gone@pgtap.test', '{}') ->> 'token');
select public.revoke_invitation((select id from public.organization_invitations where email = 'gone@pgtap.test'));
select throws_ok($$ select public.revoke_invitation((select id from public.organization_invitations where email = 'gone@pgtap.test')) $$,
  '22023', 'CCC_INVALID', 'revoked invitations cannot be revoked again');
reset role;
select tests.create_user('gone');
select tests.authenticate_as('gone');
select throws_ok(format('select public.accept_invitation(%L)', tests.get('gone_token')),
  'P0001', 'CCC_INVITATION_INVALID', 'revoked invitations cannot be accepted');

-- An invitation dies with the inviter's authority -------------------------------------------

select tests.authenticate_as('mia');
select tests.set('orphan_token', public.create_invitation(tests.org_id('inv-org'), 'orphan@pgtap.test', '{}') ->> 'token');
select tests.authenticate_as('ada');
select public.set_member_roles(tests.member_id('inv-org', 'mia'), array[tests.role_id('inv-org', 'member')]);
select tests.authenticate_as('orphan');
select throws_ok(format('select public.accept_invitation(%L)', tests.get('orphan_token')),
  'P0001', 'CCC_INVITATION_INVALID', 'invitations from members who lost members.invite are void');
select tests.authenticate_as('ada');
select public.set_member_roles(tests.member_id('inv-org', 'mia'), array[tests.role_id('inv-org', 'manager')]);

-- Suspension and removal --------------------------------------------------------------------

select tests.authenticate_as('mia');
select throws_ok($$ select public.set_member_status(tests.member_id('inv-org', 'ada'), 'suspended') $$,
  '42501', 'CCC_FORBIDDEN', 'non-owners cannot suspend owners');
select throws_ok($$ select public.set_member_status(tests.member_id('inv-org', 'mia'), 'suspended') $$,
  '42501', null, 'members cannot suspend themselves');

select tests.authenticate_as('ada');
select public.set_member_status(tests.member_id('inv-org', 'sam'), 'suspended');
select tests.authenticate_as('sam');
select is_empty($$ select 1 from public.organizations $$, 'suspended members lose access immediately');
select tests.authenticate_as('ada');
select public.set_member_status(tests.member_id('inv-org', 'sam'), 'active');
select tests.authenticate_as('sam');
select isnt_empty($$ select 1 from public.organizations $$, 'reactivated members regain access');

select tests.authenticate_as('ada');
select public.remove_member(tests.member_id('inv-org', 'sam'));
select tests.authenticate_as('sam');
select is_empty($$ select 1 from public.organizations $$, 'removed members lose access');
select is((select count(*)::int from public.notifications where type = 'member.removed'), 1, 'removed members are notified');
reset role;
select is((select count(*)::int from public.member_roles where member_id = tests.member_id('inv-org', 'sam')), 0,
  'removal clears role assignments');

-- Last-owner protection and ownership transfer ----------------------------------------------

select tests.authenticate_as('ada');
select throws_ok($$ select public.leave_organization(tests.org_id('inv-org')) $$,
  'P0001', 'CCC_LAST_OWNER', 'the last owner cannot leave');
select throws_ok($$ select public.set_member_roles(tests.member_id('inv-org', 'ada'), array[tests.role_id('inv-org', 'administrator')]) $$,
  'P0001', 'CCC_LAST_OWNER', 'the last owner cannot drop the owner role');
reset role;
select throws_ok($$ delete from public.member_roles where role_id = tests.role_id('inv-org', 'owner') $$,
  'P0001', 'CCC_LAST_OWNER', 'even direct deletes cannot remove the last owner');

select tests.authenticate_as('mia');
select throws_ok($$ select public.transfer_ownership(tests.org_id('inv-org'), tests.member_id('inv-org', 'mia')) $$,
  '42501', 'CCC_FORBIDDEN', 'only owners can transfer ownership');

select tests.authenticate_as('ada');
select public.transfer_ownership(tests.org_id('inv-org'), tests.member_id('inv-org', 'mia'));
select ok(authz.user_has_role_key(tests.org_id('inv-org'), tests.user_id('mia'), array['owner']), 'the target becomes owner');
select ok(authz.user_has_role_key(tests.org_id('inv-org'), tests.user_id('ada'), array['administrator'])
  and not authz.user_has_role_key(tests.org_id('inv-org'), tests.user_id('ada'), array['owner']),
  'the previous owner becomes an administrator');
select throws_ok($$ select public.remove_member(tests.member_id('inv-org', 'mia')) $$,
  '42501', 'CCC_FORBIDDEN', 'administrators cannot remove owners');
select lives_ok($$ select public.leave_organization(tests.org_id('inv-org')) $$, 'non-owners can leave');

select tests.authenticate_as('mia');
select ok(public.account_deletion_blockers() @> jsonb_build_array(jsonb_build_object('slug', 'inv-org')),
  'sole owners are blocked from deleting their account');

select * from finish();
rollback;
