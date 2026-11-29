-- Local development seed. Fictional data only. Never run against shared or production databases.
-- Demo users (password for all: DemoPassword123):
--   alice@demo.test  Owner of "Acme Solar (Demo)"
--   carol@demo.test  Manager
--   bob@demo.test    Sales representative (cannot see the gated "Commercial Accounts" project)

do $$
declare
  v_users jsonb := '[
    {"id": "00000000-0000-4000-8000-00000000a11c", "email": "alice@demo.test", "name": "Alice Owner"},
    {"id": "00000000-0000-4000-8000-0000000000b0", "email": "bob@demo.test", "name": "Bob Rep"},
    {"id": "00000000-0000-4000-8000-00000000ca01", "email": "carol@demo.test", "name": "Carol Manager"}
  ]';
  v_user jsonb;
  v_org uuid;
  v_closers uuid;
  v_commercial uuid;
begin
  for v_user in select * from jsonb_array_elements(v_users) loop
    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, email_change, email_change_token_new, recovery_token
    ) values (
      '00000000-0000-0000-0000-000000000000', (v_user ->> 'id')::uuid, 'authenticated', 'authenticated',
      v_user ->> 'email', extensions.crypt('DemoPassword123', extensions.gen_salt('bf')), now(),
      '{"provider": "email", "providers": ["email"]}',
      jsonb_build_object('display_name', v_user ->> 'name', 'terms_version', '2026-11-18', 'privacy_version', '2026-11-18', 'time_zone', 'America/Denver'),
      now(), now(), '', '', '', ''
    );
    insert into auth.identities (id, provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    values (
      gen_random_uuid(), v_user ->> 'id', (v_user ->> 'id')::uuid,
      jsonb_build_object('sub', v_user ->> 'id', 'email', v_user ->> 'email', 'email_verified', true),
      'email', now(), now(), now()
    );
    update public.profiles set onboarding_completed_at = now() where id = (v_user ->> 'id')::uuid;
  end loop;

  -- Act as Alice so the RPCs run their normal authorization checks.
  perform set_config('request.jwt.claims', '{"sub": "00000000-0000-4000-8000-00000000a11c", "role": "authenticated", "aal": "aal1"}', true);

  v_org := public.create_organization('Acme Solar (Demo)', 'acme-solar-demo');

  insert into public.organization_members (organization_id, user_id, status, invited_by)
  values
    (v_org, '00000000-0000-4000-8000-0000000000b0', 'active', '00000000-0000-4000-8000-00000000a11c'),
    (v_org, '00000000-0000-4000-8000-00000000ca01', 'active', '00000000-0000-4000-8000-00000000a11c');
  insert into public.member_roles (organization_id, member_id, role_id)
  select v_org, m.id, r.id
  from public.organization_members m
  join public.roles r on r.organization_id = v_org
    and r.key = case m.user_id
      when '00000000-0000-4000-8000-0000000000b0' then 'sales_rep'
      when '00000000-0000-4000-8000-00000000ca01' then 'manager'
    end
  where m.organization_id = v_org;

  perform public.create_project(v_org, 'Residential Solar', 'residential-solar', 'Homeowner outreach in Salt Lake County (fictional).', 'America/Denver');
  v_commercial := public.create_project(v_org, 'Commercial Accounts', 'commercial-accounts', 'Gated project for commercial closers (fictional).', 'America/Denver');
  v_closers := public.create_role(v_org, 'Commercial Closers', 'May access commercial projects.', array['projects.view', 'contacts.view', 'calls.make', 'calls.view', 'deals.view', 'deals.manage']);
  perform public.set_project_gates(v_commercial, 'any', array[v_closers]);

  perform public.create_team(v_org, 'Inside Sales', 'Fictional demo team.');

  perform set_config('request.jwt.claims', '', true);
end;
$$;
