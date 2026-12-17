import Link from "next/link"

import { CampusNoticesBoard } from "@/components/portal/campus-notices-board"
import { HeroSecurityVault3D } from "@/components/portal/hero-security-vault-3d"
import { AnimatedCounter, MotionReveal } from "@/components/portal/motion-reveal"
import { SiteFooter } from "@/components/portal/site-footer"
import { SiteHeader } from "@/components/portal/site-header"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { isSupabaseConfigured } from "@/lib/env"
import { getAuthenticatedContext } from "@/lib/security/authz"
import { createServerSupabase } from "@/lib/supabase/server"
import type { ChatScopeRole, Profile, PublicNotice, RequestCategory } from "@/lib/types"

export const dynamic = "force-dynamic"

const FALLBACK_NOTICES: PublicNotice[] = [
  {
    id: "fallback-1",
    title: "Student Welfare Aid Applications (Sem I 2026/2027)",
    category: "Welfare",
    summary:
      "Students applying for medical or welfare aid should submit supporting receipts in PDF or image format before Week 12.",
    published_at: "2026-11-08T08:00:00Z",
    is_pinned: true,
  },
  {
    id: "fallback-2",
    title: "Staff Portal Sign-In Verification",
    category: "Security",
    summary:
      "Student Services officers must confirm a 6-digit email verification code before opening student requests or attachments.",
    published_at: "2026-11-07T08:00:00Z",
    is_pinned: true,
  },
  {
    id: "fallback-3",
    title: "Medical Certificate Submission",
    category: "Academic",
    summary:
      "Submit clear scans or photos of clinic medical certificates. Reviews take up to three working days.",
    published_at: "2026-11-05T08:00:00Z",
    is_pinned: false,
  },
  {
    id: "fallback-4",
    title: "Sunday Maintenance (2:00 AM – 2:30 AM)",
    category: "System",
    summary:
      "The portal undergoes brief weekly maintenance every Sunday from 2:00 AM to 2:30 AM MYT.",
    published_at: "2026-11-02T08:00:00Z",
    is_pinned: false,
  },
]

const SERVICE_STRIP: Array<{
  category: RequestCategory
  label: string
  sla: string
}> = [
  { category: "Medical Leave", label: "Medical Leave", sla: "3 working days" },
  { category: "Welfare Aid", label: "Welfare Aid", sla: "5 working days" },
  { category: "Academic Appeal", label: "Academic Appeal", sla: "5 working days" },
  { category: "Document Verification", label: "Verification Letter", sla: "3 working days" },
  { category: "IT Account", label: "IT & Account", sla: "1–2 working days" },
]

export default async function HomePage() {
  let notices: PublicNotice[] = FALLBACK_NOTICES
  let profile: Profile | null = null
  let isAdmin2FAVerified = false
  let signedInRole: "student" | "admin" | null = null
  let chatScopeRole: ChatScopeRole = "guest"

  if (isSupabaseConfigured()) {
    try {
      const supabase = await createServerSupabase()
      const { data } = await supabase
        .from("public_notices")
        .select("id, title, category, summary, published_at, is_pinned")
        .order("is_pinned", { ascending: false })
        .order("published_at", { ascending: false })
        .limit(6)
      if (data && data.length > 0) {
        notices = data as PublicNotice[]
      }
      const ctx = await getAuthenticatedContext()
      if (ctx) {
        profile = ctx.profile
        isAdmin2FAVerified = ctx.isAdmin2FAVerified
        signedInRole = ctx.role
        chatScopeRole =
          ctx.role === "admin"
            ? ctx.isAdmin2FAVerified
              ? "admin"
              : "admin_unverified"
            : "student"
      }
    } catch {
      // Fallback notices render when database schema has not been pushed yet.
    }
  }

  const primaryHref =
    signedInRole === "admin"
      ? isAdmin2FAVerified
        ? "/admin"
        : "/verify-2fa"
      : signedInRole === "student"
        ? "/dashboard"
        : "/login"

  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground">
      <SiteHeader
        profile={profile}
        isAdmin2FAVerified={isAdmin2FAVerified}
        chatScopeRole={chatScopeRole}
      />

      <main id="main-content" tabIndex={-1} className="flex-1 outline-none">
        <HeroSecurityVault3D
          actionHref={primaryHref}
          signedInRole={signedInRole}
          notices={notices}
        />

        {/* Band 2: White Service Category Strip (Strict Icon Diet) */}
        <section id="services" className="scroll-mt-16 border-b border-border bg-background py-5 sm:py-8">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 sm:mb-4">
              <h2 className="text-sm font-bold text-primary sm:text-base">
                Browse Online Services
              </h2>
              <Link
                href={primaryHref}
                className="inline-flex min-h-11 items-center text-xs font-semibold text-primary hover:text-secondary hover:underline md:min-h-0 sm:text-sm"
              >
                {signedInRole ? "Open My Service Workspace" : "Sign In to Submit Request"}
              </Link>
            </div>
            <MotionReveal>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-2.5 lg:grid-cols-5">
                {SERVICE_STRIP.map((item) => {
                  const targetPath = `/requests/new?category=${encodeURIComponent(item.category)}`
                  return (
                    <Link
                      key={item.category}
                      href={
                        signedInRole
                          ? targetPath
                          : `/login?next=${encodeURIComponent(targetPath)}`
                      }
                      className="flex min-h-14 flex-col justify-between rounded-lg border border-border bg-card p-3 transition-all duration-200 hover:-translate-y-0.5 hover:border-secondary hover:bg-muted hover:shadow-sm sm:p-3.5 motion-reduce:hover:translate-y-0"
                    >
                      <span className="text-xs font-semibold text-primary sm:text-sm">
                        {item.label}
                      </span>
                      <span className="mt-1 font-mono text-xs text-muted-foreground">
                        {item.sla}
                      </span>
                    </Link>
                  )
                })}
              </div>
            </MotionReveal>
          </div>
        </section>

        {/* Band 3: Soft Ice-Blue Campus Notices Section (#EAF3FC) */}
        <section
          id="campus-notices"
          className="scroll-mt-16 bg-muted/70 py-7 sm:py-14"
        >
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <CampusNoticesBoard
              notices={notices}
              actionHref={primaryHref}
              isSignedIn={Boolean(signedInRole)}
            />
          </div>
        </section>

        {/* Band 4: White Student Services Office & Security Posture Band */}
        <MotionReveal>
          <section className="border-y border-border bg-background py-7 sm:py-14">
            <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
              <div className="mb-4 max-w-2xl space-y-1 sm:mb-8 sm:space-y-2">
                <p className="text-xs font-semibold text-primary">
                  Student Affairs Office
                </p>
                <h2 className="text-xl font-bold tracking-tight text-primary sm:text-3xl">
                  Service Counter Details &amp; Document Privacy
                </h2>
                <p className="text-xs text-muted-foreground sm:text-sm">
                  Every uploaded receipt, clinic slip, and appeal letter is isolated per student
                  account with logged staff review.
                </p>
              </div>

              <div className="grid gap-4 sm:gap-6 lg:grid-cols-12">
                <Card className="min-w-0 border-border bg-card lg:col-span-7">
                  <CardHeader className="pb-2 sm:pb-3">
                    <CardTitle className="text-base font-bold text-primary sm:text-lg">
                      Office Hours &amp; Verification Standards
                    </CardTitle>
                    <CardDescription className="text-xs sm:text-sm">
                      Standard review windows for online and walk-in Student Services requests.
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <dl className="divide-y divide-border text-xs sm:text-sm">
                      <div className="flex flex-col justify-between gap-1 py-3 first:pt-0 sm:flex-row sm:items-center">
                        <dt className="text-muted-foreground">Office Hours</dt>
                        <dd className="font-semibold text-primary">Mon–Fri, 8:30 AM – 4:30 PM</dd>
                      </div>
                      <div className="flex flex-col justify-between gap-1 py-3 sm:flex-row sm:items-center">
                        <dt className="text-muted-foreground">Walk-In Counter</dt>
                        <dd className="font-semibold text-primary">
                          Student Affairs Office, Level 1
                        </dd>
                      </div>
                      <div className="flex flex-col justify-between gap-1 py-3 sm:flex-row sm:items-center">
                        <dt className="text-muted-foreground">Standard Turnaround</dt>
                        <dd className="font-mono text-xs font-semibold text-primary sm:text-sm">
                          3 to 5 working days
                        </dd>
                      </div>
                      <div className="flex flex-col justify-between gap-1 py-3 last:pb-0 sm:flex-row sm:items-center">
                        <dt className="text-muted-foreground">Accepted Evidence Formats</dt>
                        <dd className="font-mono text-xs font-semibold text-primary sm:text-sm">
                          PDF, PNG, JPEG (max 5 MB)
                        </dd>
                      </div>
                    </dl>
                  </CardContent>
                </Card>

                <div className="flex min-w-0 flex-col gap-4 sm:gap-6 lg:col-span-5">
                  <Card className="border-border bg-muted/60">
                    <CardHeader className="pb-2 sm:pb-3">
                      <CardTitle className="text-base font-bold text-primary sm:text-lg">
                        Built-In Account &amp; File Protection
                      </CardTitle>
                      <CardDescription className="text-xs text-foreground/80 sm:text-sm">
                        Active safeguards applied automatically across student and staff sessions.
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      <ul className="list-disc space-y-2 pl-4 text-xs leading-relaxed text-foreground sm:text-sm">
                        <li>Account-scoped request isolation backed by database row security.</li>
                        <li>Expiring 60-second signed links for private supporting documents.</li>
                        <li>Mandatory 6-digit email verification for Student Services officers.</li>
                      </ul>
                    </CardContent>
                  </Card>

                  <div className="grid grid-cols-3 gap-2 sm:gap-3">
                    <div className="min-w-0 rounded-md border border-border bg-card p-2.5 transition-colors hover:border-secondary/50 sm:p-4">
                      <p className="font-mono text-xl font-bold text-primary tabular-nums sm:text-2xl">
                        <AnimatedCounter value={SERVICE_STRIP.length} durationMs={420} />
                      </p>
                      <p className="mt-1 text-xs leading-tight text-muted-foreground">
                        Service Tracks
                      </p>
                    </div>
                    <div className="min-w-0 rounded-md border border-border bg-card p-2.5 transition-colors hover:border-secondary/50 sm:p-4">
                      <p className="font-mono text-xl font-bold text-primary tabular-nums sm:text-2xl">
                        <AnimatedCounter value={notices.length} durationMs={420} />
                      </p>
                      <p className="mt-1 text-xs leading-tight text-muted-foreground">
                        Live Notices
                      </p>
                    </div>
                    <div className="min-w-0 rounded-md border border-border bg-card p-2.5 transition-colors hover:border-secondary/50 sm:p-4">
                      <p className="font-mono text-xl font-bold text-primary tabular-nums sm:text-2xl">
                        <AnimatedCounter value={60} durationMs={420} />s
                      </p>
                      <p className="mt-1 text-xs leading-tight text-muted-foreground">
                        Link Expiry
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>
        </MotionReveal>

        {/* Band 5: Floating Dark-Glass Architectural CTA Card */}
        <section className="bg-muted/50 py-7 sm:py-14">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <MotionReveal>
              <div
                className="relative overflow-hidden rounded-xl border border-[#64B5F6]/30 px-4 py-6 text-white shadow-xl shadow-[#071322]/15 sm:px-10 sm:py-10 md:py-12 dark:shadow-black/45"
                style={{
                  background:
                    "linear-gradient(135deg, #071322 0%, #0B1929 52%, #102A43 100%)",
                }}
              >
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 opacity-55"
                  style={{
                    backgroundImage:
                      "linear-gradient(to right, rgba(100, 181, 246, 0.08) 1px, transparent 1px), linear-gradient(to bottom, rgba(100, 181, 246, 0.08) 1px, transparent 1px)",
                    backgroundSize: "40px 40px",
                    maskImage:
                      "radial-gradient(ellipse 80% 90% at 82% 50%, #000 18%, transparent 88%)",
                    WebkitMaskImage:
                      "radial-gradient(ellipse 80% 90% at 82% 50%, #000 18%, transparent 88%)",
                  }}
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-24 -right-20 h-72 w-72 rounded-full blur-3xl"
                  style={{
                    background:
                      "radial-gradient(circle, rgba(25, 118, 210, 0.36) 0%, rgba(100, 181, 246, 0.12) 48%, transparent 74%)",
                  }}
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-0 h-px bg-linear-to-r from-transparent via-[#64B5F6]/50 to-transparent"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-linear-to-r from-transparent via-[#64B5F6]/25 to-transparent"
                />

                <div className="relative z-10 flex flex-col items-start justify-between gap-4 sm:gap-6 md:flex-row md:items-center">
                  <div className="max-w-2xl space-y-1.5 sm:space-y-2">
                    <h2 className="text-lg font-bold tracking-tight text-white sm:text-2xl">
                      Need to submit a medical slip, welfare request, or appeal?
                    </h2>
                    <p className="text-xs leading-relaxed text-white/85 sm:text-sm">
                      Sign in with your university email to file your service request, attach PDF
                      or image evidence, and track review decisions directly from your dashboard.
                    </p>
                  </div>
                  <Button
                    variant="secondary"
                    size="lg"
                    className="h-11 shrink-0 px-5 text-xs font-semibold shadow-md shadow-[#1976D2]/35 sm:px-6 sm:text-sm"
                    render={<Link href={primaryHref} />}
                    nativeButton={false}
                  >
                    {signedInRole === "admin"
                      ? "Open Staff Queue"
                      : signedInRole === "student"
                        ? "Open Student Dashboard"
                        : "Sign In to Submit Request"}
                  </Button>
                </div>
              </div>
            </MotionReveal>
          </div>
        </section>
      </main>

      <SiteFooter isSignedIn={Boolean(signedInRole)} />
    </div>
  )
}
