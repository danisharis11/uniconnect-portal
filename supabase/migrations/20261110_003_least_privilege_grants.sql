-- Enforce strict least-privilege table grants across anon, authenticated and service_role on PostgreSQL 17

revoke all on public.public_notices from public, anon, authenticated;
revoke all on public.profiles from public, anon, authenticated;
revoke all on public.service_requests from public, anon, authenticated;
revoke all on public.audit_logs from public, anon, authenticated;
revoke all on public.admin_otp_challenges from public, anon, authenticated;
revoke all on public.login_rate_limits from public, anon, authenticated;

grant select on public.public_notices to anon, authenticated;
grant insert, update, delete on public.public_notices to authenticated;
grant select, insert, update on public.profiles to authenticated;
grant select, insert, update on public.service_requests to authenticated;

grant select, insert, update, delete on public.public_notices to service_role;
grant select, insert, update, delete on public.profiles to service_role;
grant select, insert, update, delete on public.service_requests to service_role;
grant select, insert, update, delete on public.audit_logs to service_role;
grant select, insert, update, delete on public.admin_otp_challenges to service_role;
grant select, insert, update, delete on public.login_rate_limits to service_role;
grant usage, select on all sequences in schema public to service_role;
