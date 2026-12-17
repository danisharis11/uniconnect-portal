-- Harden RLS initPlan evaluation, remove overlapping permissive policies, and lock down event trigger RPC surface

drop policy if exists "notices_admin_manage" on public.public_notices;
drop policy if exists "notices_admin_insert" on public.public_notices;
drop policy if exists "notices_admin_update" on public.public_notices;
drop policy if exists "notices_admin_delete" on public.public_notices;

create policy "notices_admin_insert"
  on public.public_notices
  for insert
  to authenticated
  with check (coalesce(((select auth.jwt()) -> 'app_metadata' ->> 'role'), 'student') = 'admin');

create policy "notices_admin_update"
  on public.public_notices
  for update
  to authenticated
  using (coalesce(((select auth.jwt()) -> 'app_metadata' ->> 'role'), 'student') = 'admin')
  with check (coalesce(((select auth.jwt()) -> 'app_metadata' ->> 'role'), 'student') = 'admin');

create policy "notices_admin_delete"
  on public.public_notices
  for delete
  to authenticated
  using (coalesce(((select auth.jwt()) -> 'app_metadata' ->> 'role'), 'student') = 'admin');

drop policy if exists "profiles_select_own_or_admin" on public.profiles;
create policy "profiles_select_own_or_admin"
  on public.profiles
  for select
  to authenticated
  using (
    (select auth.uid()) = id
    or coalesce(((select auth.jwt()) -> 'app_metadata' ->> 'role'), 'student') = 'admin'
  );

drop policy if exists "profiles_update_own_safe" on public.profiles;
create policy "profiles_update_own_safe"
  on public.profiles
  for update
  to authenticated
  using ((select auth.uid()) = id)
  with check (
    (select auth.uid()) = id
    and role = coalesce(((select auth.jwt()) -> 'app_metadata' ->> 'role'), 'student')
  );

drop policy if exists "requests_select_own_or_admin" on public.service_requests;
create policy "requests_select_own_or_admin"
  on public.service_requests
  for select
  to authenticated
  using (
    (select auth.uid()) = student_id
    or coalesce(((select auth.jwt()) -> 'app_metadata' ->> 'role'), 'student') = 'admin'
  );

drop policy if exists "requests_update_own_submitted" on public.service_requests;
drop policy if exists "requests_update_admin" on public.service_requests;
drop policy if exists "requests_update_own_or_admin" on public.service_requests;

create policy "requests_update_own_or_admin"
  on public.service_requests
  for update
  to authenticated
  using (
    coalesce(((select auth.jwt()) -> 'app_metadata' ->> 'role'), 'student') = 'admin'
    or (
      (select auth.uid()) = student_id
      and status = 'Submitted'
    )
  )
  with check (
    coalesce(((select auth.jwt()) -> 'app_metadata' ->> 'role'), 'student') = 'admin'
    or (
      (select auth.uid()) = student_id
      and status = 'Submitted'
    )
  );

drop policy if exists "storage_docs_select_owner_or_admin" on storage.objects;
create policy "storage_docs_select_owner_or_admin"
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'student-documents'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or coalesce(((select auth.jwt()) -> 'app_metadata' ->> 'role'), 'student') = 'admin'
    )
  );

revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
