-- Private avatar storage and realtime publication for notifications.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', false, 2097152, array['image/png', 'image/jpeg', 'image/webp', 'image/gif'])
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

create function authz.avatar_owner(p_name text) returns uuid
language sql immutable set search_path = ''
as $$
  select case
    when (storage.foldername(p_name))[1] ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      then ((storage.foldername(p_name))[1])::uuid
  end;
$$;

revoke all on function authz.avatar_owner(text) from public, anon;
grant execute on function authz.avatar_owner(text) to authenticated, service_role;

create policy avatars_select on storage.objects for select to authenticated
  using (
    bucket_id = 'avatars'
    and (authz.avatar_owner(name) = (select auth.uid()) or authz.shares_active_org(authz.avatar_owner(name)))
  );

create policy avatars_insert_own on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and authz.avatar_owner(name) = (select auth.uid()));

create policy avatars_update_own on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and authz.avatar_owner(name) = (select auth.uid()))
  with check (bucket_id = 'avatars' and authz.avatar_owner(name) = (select auth.uid()));

create policy avatars_delete_own on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and authz.avatar_owner(name) = (select auth.uid()));

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.notifications;
  end if;
end;
$$;
