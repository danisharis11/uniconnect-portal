-- UniConnect Student Portal Security Schema and Row Level Security
-- BIT 21403 CyberShield POPBL (Group 1)

create extension if not exists pgcrypto;

-- 1. Public Campus Notices (Asset A8 - isolated from private tables)
create table if not exists public.public_notices (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 4 and 160),
  category text not null check (category in ('Academic', 'Welfare', 'Security', 'System')),
  summary text not null check (char_length(summary) between 10 and 600),
  published_at timestamptz not null default now(),
  is_pinned boolean not null default false
);

-- 2. Student and Staff Profiles (Asset A1)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null check (char_length(full_name) between 2 and 120),
  matric_no text unique check (matric_no is null or char_length(matric_no) between 4 and 24),
  email text not null unique,
  phone text check (phone is null or char_length(phone) <= 24),
  programme text check (programme is null or char_length(programme) <= 120),
  role text not null default 'student' check (role in ('student', 'admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. Student Service Requests (Asset A2)
create table if not exists public.service_requests (
  id uuid primary key default gen_random_uuid(),
  reference_code text not null unique,
  student_id uuid not null references public.profiles(id) on delete cascade,
  category text not null check (category in ('Welfare Aid', 'Medical Leave', 'Academic Appeal', 'Document Verification', 'IT Account')),
  title text not null check (char_length(title) between 4 and 140),
  description text not null check (char_length(description) between 10 and 2000),
  status text not null default 'Submitted' check (status in ('Submitted', 'Under Review', 'Approved', 'Rejected')),
  staff_note text check (staff_note is null or char_length(staff_note) <= 1000),
  attachment_path text,
  attachment_name text,
  attachment_mime text check (attachment_mime is null or attachment_mime in ('application/pdf', 'image/png', 'image/jpeg')),
  attachment_size integer check (attachment_size is null or (attachment_size > 0 and attachment_size <= 5242880)),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 4. Append-Only Security Audit Logs (Control C7)
create table if not exists public.audit_logs (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  actor_id uuid,
  actor_role text not null default 'guest',
  action text not null,
  target_id text,
  outcome text not null check (outcome in ('ALLOWED', 'DENIED', 'FAILED', 'RATE_LIMITED', 'ERROR')),
  ip_hash text,
  metadata jsonb not null default '{}'::jsonb
);

-- 5. Admin Resend Email 2FA Challenges (Control C1)
create table if not exists public.admin_otp_challenges (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  code_hash text not null,
  salt text not null,
  attempts integer not null default 0 check (attempts >= 0 and attempts <= 10),
  expires_at timestamptz not null,
  consumed_at timestamptz,
  created_at timestamptz not null default now()
);

-- 6. Persistent Login Rate Limits (Control C1 - 5 failed tries per 15 min)
create table if not exists public.login_rate_limits (
  key_hash text primary key,
  attempts integer not null default 0,
  window_started_at timestamptz not null default now(),
  locked_until timestamptz
);

-- Performance indexes for RLS predicates and common queries
create index if not exists idx_service_requests_student_created
  on public.service_requests (student_id, created_at desc);

create index if not exists idx_service_requests_status_created
  on public.service_requests (status, created_at desc);

create index if not exists idx_audit_logs_created_desc
  on public.audit_logs (created_at desc);

create index if not exists idx_audit_logs_outcome_created
  on public.audit_logs (outcome, created_at desc);

create index if not exists idx_admin_otp_user_expires
  on public.admin_otp_challenges (user_id, expires_at desc);

-- Updated-at trigger
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.touch_updated_at();

drop trigger if exists trg_service_requests_updated_at on public.service_requests;
create trigger trg_service_requests_updated_at
  before update on public.service_requests
  for each row execute function public.touch_updated_at();

-- Enable Row Level Security on every exposed table
alter table public.public_notices enable row level security;
alter table public.profiles enable row level security;
alter table public.service_requests enable row level security;
alter table public.audit_logs enable row level security;
alter table public.admin_otp_challenges enable row level security;
alter table public.login_rate_limits enable row level security;

-- Revoke broad public and anonymous access from sensitive tables (Least Privilege)
revoke all on public.profiles from anon;
revoke all on public.service_requests from anon;
revoke all on public.audit_logs from anon, authenticated;
revoke all on public.admin_otp_challenges from anon, authenticated;
revoke all on public.login_rate_limits from anon, authenticated;

grant select on public.public_notices to anon, authenticated;
grant select, insert, update on public.profiles to authenticated;
grant select, insert, update on public.service_requests to authenticated;

-- RLS Policies: public_notices (A8)
drop policy if exists "notices_public_read" on public.public_notices;
create policy "notices_public_read"
  on public.public_notices
  for select
  to anon, authenticated
  using (true);

drop policy if exists "notices_admin_manage" on public.public_notices;
create policy "notices_admin_manage"
  on public.public_notices
  for all
  to authenticated
  using (coalesce((select auth.jwt() -> 'app_metadata' ->> 'role'), 'student') = 'admin')
  with check (coalesce((select auth.jwt() -> 'app_metadata' ->> 'role'), 'student') = 'admin');

-- RLS Policies: profiles (A1)
-- Authorization relies strictly on server-controlled app_metadata, never user_metadata
drop policy if exists "profiles_select_own_or_admin" on public.profiles;
create policy "profiles_select_own_or_admin"
  on public.profiles
  for select
  to authenticated
  using (
    (select auth.uid()) = id
    or coalesce((select auth.jwt() -> 'app_metadata' ->> 'role'), 'student') = 'admin'
  );

drop policy if exists "profiles_insert_own_student" on public.profiles;
create policy "profiles_insert_own_student"
  on public.profiles
  for insert
  to authenticated
  with check (
    (select auth.uid()) = id
    and role = 'student'
  );

drop policy if exists "profiles_update_own_safe" on public.profiles;
create policy "profiles_update_own_safe"
  on public.profiles
  for update
  to authenticated
  using ((select auth.uid()) = id)
  with check (
    (select auth.uid()) = id
    and role = coalesce((select auth.jwt() -> 'app_metadata' ->> 'role'), 'student')
  );

-- RLS Policies: service_requests (A2 - Control C2)
drop policy if exists "requests_select_own_or_admin" on public.service_requests;
create policy "requests_select_own_or_admin"
  on public.service_requests
  for select
  to authenticated
  using (
    (select auth.uid()) = student_id
    or coalesce((select auth.jwt() -> 'app_metadata' ->> 'role'), 'student') = 'admin'
  );

drop policy if exists "requests_insert_own_student" on public.service_requests;
create policy "requests_insert_own_student"
  on public.service_requests
  for insert
  to authenticated
  with check (
    (select auth.uid()) = student_id
    and status = 'Submitted'
  );

drop policy if exists "requests_update_own_submitted" on public.service_requests;
create policy "requests_update_own_submitted"
  on public.service_requests
  for update
  to authenticated
  using (
    (select auth.uid()) = student_id
    and status = 'Submitted'
  )
  with check (
    (select auth.uid()) = student_id
    and status = 'Submitted'
  );

drop policy if exists "requests_update_admin" on public.service_requests;
create policy "requests_update_admin"
  on public.service_requests
  for update
  to authenticated
  using (coalesce((select auth.jwt() -> 'app_metadata' ->> 'role'), 'student') = 'admin')
  with check (coalesce((select auth.jwt() -> 'app_metadata' ->> 'role'), 'student') = 'admin');

-- Private Storage Bucket: student-documents (Asset A3 - Control C5)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'student-documents',
  'student-documents',
  false,
  5242880,
  array['application/pdf', 'image/png', 'image/jpeg']
)
on conflict (id) do update set
  public = false,
  file_size_limit = 5242880,
  allowed_mime_types = array['application/pdf', 'image/png', 'image/jpeg'];

drop policy if exists "storage_docs_select_owner_or_admin" on storage.objects;
create policy "storage_docs_select_owner_or_admin"
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'student-documents'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or coalesce((select auth.jwt() -> 'app_metadata' ->> 'role'), 'student') = 'admin'
    )
  );

drop policy if exists "storage_docs_insert_owner" on storage.objects;
create policy "storage_docs_insert_owner"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'student-documents'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "storage_docs_update_owner" on storage.objects;
create policy "storage_docs_update_owner"
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'student-documents'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'student-documents'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- Seed non-sensitive campus notices (A8)
insert into public.public_notices (title, category, summary, is_pinned)
select v.title, v.category, v.summary, v.is_pinned
from (
  values
    (
      'Semester I 2026/2027 Welfare Assistance Window',
      'Welfare',
      'Eligible students may submit medical and welfare assistance applications with PDF or image receipts before Week 12.',
      true
    ),
    (
      'Mandatory Admin 2FA Verification Active',
      'Security',
      'Student Services staff accounts require email 2FA verification before accessing student ticket queues or downloading supporting files.',
      true
    ),
    (
      'Medical Certificate Verification Processing Time',
      'Academic',
      'Submitted medical leave certificates are reviewed by Student Services Officers within three working days.',
      false
    ),
    (
      'Scheduled Maintenance Window',
      'System',
      'Routine database backup verification runs every Sunday from 2:00 AM to 2:30 AM MYT with zero expected data loss.',
      false
    )
) as v(title, category, summary, is_pinned)
where not exists (select 1 from public.public_notices limit 1);
