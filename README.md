# UniConnect Student Portal Security Prototype

BIT 21403 Fundamentals of Information Security (CyberShield POPBL Submission 4, Group 1).

## Technical Stack and Scope

- Next.js 16.4.6 App Router (TypeScript strict mode, React 19.3.1, `proxy.ts`, 20 API Route Handlers, 12 UI pages)
- Tailwind CSS v4, shadcn/ui Base UI primitives, Phosphor Icons and Recharts
- Supabase (Auth, PostgreSQL 17 with Row Level Security, private `student-documents` Storage bucket)
- Resend (Admin Email 2FA 6-digit OTP verification over HTTPS)
- Groq (`qwen/qwen3.8-27b` with `openai/gpt-oss-20b` fallback and `GROQ_API1`/`GROQ_API2` round-robin rotation; optional server-only security log triage, role-scoped chat and intake privacy check with deterministic local fallback)
- Zod 4.6 (server-side schema validation)

## Security Mechanisms Implemented

1. Mechanism 1 (Controls C2 and C5 for Risks R1 and R5)
   - Server-side role and ticket ownership checks inside Next.js Route Handlers.
   - PostgreSQL 17 RLS policies using `TO authenticated`, `(select auth.uid())` and server-controlled `app_metadata` roles.
   - Private `student-documents` bucket with magic-byte checks (PDF, PNG and JPEG up to 5 MB) and 60-second signed links issued under the caller session so Storage RLS also validates access.

2. Mechanism 2 (Controls C1 and C3 for Risks R2, R3 and R6)
   - Server-side Zod input validation, `escapeLikePattern()` wildcard escaping and parallel parameterised `.ilike()` queries safe against SQL injection.
   - Persistent login rate limiter tracking hashed email and IP keys separately. The fifth failed try within 15 minutes locks login for 15 minutes (`HTTP 429` with `Retry-After`).
   - Mandatory Admin Email 2FA via Resend using salted SHA-256 OTP hashes, 5-minute expiry, 5-attempt cap and a signed `HttpOnly` 2FA cookie.

3. Supporting Controls (C4, C6 and C7)
   - `server-only` isolation for `SUPABASE_SERVICE_ROLE_KEY`, `RESEND_API_KEY`, `GROQ_API1`, `GROQ_API2`, `GROQ_API_KEY` and `SESSION_HMAC_SECRET`, verified by `npm run check:secrets`.
   - Strict HTTP headers (`HSTS`, `CSP`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`) configured in `next.config.ts` with `X-Powered-By` disabled.
   - Append-only `audit_logs` table recording allowed, denied, failed and rate-limited events without storing passwords or medical text.

## Setup Instructions

### 1. Prerequisites
- Node.js 20+ (verified on Node.js 22.15.0) and npm
- A Supabase Free project (PostgreSQL 17, Auth and Storage)
- A Resend API key for Admin Email 2FA (and optional Groq API key for live LLM triage)

### 2. Install Dependencies
```bash
npm install
```

### 3. Configure Environment Variables
Copy `.env.example` to `.env.local` and enter your test credentials. Never commit `.env.local`.

```bash
cp .env.example .env.local
```

When using the Resend sandbox sender (`onboarding@resend.dev`), set `ADMIN_2FA_OVERRIDE_EMAIL` in `.env.local` to your verified Resend email address so admin OTP emails arrive in your inbox.

### 4. Apply Full Database Schema, RLS Hardening and PG17 Grants
Open the Supabase SQL Editor and run the combined handover script:
- `../popbl4/Configuration/schema_and_rls.sql` (or `Configuration/schema_and_rls.sql` from the prototype zip root)

Alternatively, run all three migration files in `supabase/migrations/` in exact order:
1. `supabase/migrations/20261110_001_uniconnect_security_schema.sql`
2. `supabase/migrations/20261110_002_rls_advisor_hardening.sql`
3. `supabase/migrations/20261110_003_least_privilege_grants.sql`

Running all three migrations (or the combined `schema_and_rls.sql`) is required on PostgreSQL 17 so `service_role` receives explicit DML grants and Supabase Advisor reports zero warnings.

### 5. Seed Dummy Test Accounts and Sample Tickets
```bash
npm run seed
```

Fictional accounts created:
- Student A: `studentA@test.uniconnect.edu` / `StudentA#2026Secure!` (owns `REQ-101` and `REQ-103`)
- Student B: `studentB@test.uniconnect.edu` / `StudentB#2026Secure!` (owns `REQ-102`)
- Admin 1: `admin1@test.uniconnect.edu` / `AdminStaff#2026Secure!` (requires Email 2FA)

### 6. Build, Verify Secret Isolation (C4) and Start Production Server
```bash
npm run typecheck
npm run lint
npm run build
npm run check:secrets
npm run start
```

For local development only, you can run `npm run dev`. Always test security controls and bundle isolation against the production build (`npm run build` and `npm run start`).

### 7. Reproduce Security Tests (TC1 to TC10)
With the production server running on `http://localhost:3000`, open a second terminal and run:
```bash
npm run test:security
```
Full HTTP transcripts save to `../popbl4/TestEvidence/security_test_results.json`.

## Reset Environment
Re-running `npm run seed` restores all dummy accounts, tickets (`REQ-101`, `REQ-102` and `REQ-103`) and sample PDF attachments. To clear audit logs or login lockouts, delete rows from `public.audit_logs` and `public.login_rate_limits` in the Supabase SQL Editor.

## Known Limitations
- Uses two application roles (`student` and `admin`) and synthetic records only. No real university identity system or live student database is connected.
- Automated daily database backups require Supabase Pro (`C8` stays design-only in this prototype).
- Login rate limiting uses database counters on forwarded IP and email hashes rather than an upstream edge WAF.
- When `GROQ_API1`, `GROQ_API2` and `GROQ_API_KEY` are omitted, intake privacy checks, chat assistance and audit triage run cleanly in deterministic local fallback mode.
