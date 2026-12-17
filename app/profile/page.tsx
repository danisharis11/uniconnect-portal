import type { Metadata } from "next"
import Link from "next/link"
import { redirect } from "next/navigation"

import { PortalShell } from "@/components/portal/portal-shell"
import { ProfileForm } from "@/components/portal/profile-form"
import { AuditOutcomeBadge, StatusBadge } from "@/components/portal/status-badge"
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty"
import { isSupabaseServiceConfigured } from "@/lib/env"
import { getAuthenticatedContext } from "@/lib/security/authz"
import { createServiceSupabase } from "@/lib/supabase/server"
import type { StudentActivityItem } from "@/lib/types"

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: "Account Profile",
}

function formatActivityLabel(action: string): string {
  const map: Record<string, string> = {
    "auth.login": "Signed in",
    "auth.logout": "Signed out",
    "auth.register": "Account registered",
    "auth.verify_2fa": "Staff email verification",
    "requests.create": "Submitted service request",
    "requests.read": "Viewed service request",
    "requests.update": "Updated service request",
    "requests.search": "Searched requests",
    "documents.upload": "Uploaded supporting document",
    "documents.signed_url": "Opened supporting document",
    "profile.update": "Updated account profile",
    "ai.intake_check": "Checked request draft",
    "ai.chat": "Used portal assistant",
    "ai.chat_scope_guard": "Restricted assistant query blocked",
  }
  return map[action] ?? action.replace(/\./g, " · ")
}

function formatActivityTime(iso: string): string {
  return new Intl.DateTimeFormat("en-MY", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(iso))
}

export default async function ProfilePage() {
  const ctx = await getAuthenticatedContext()
  if (!ctx) {
    redirect("/login")
  }

  let recentActivity: StudentActivityItem[] = []
  if (isSupabaseServiceConfigured()) {
    try {
      const service = createServiceSupabase()
      // Strictly scoped to the signed-in user's own actor_id with zero sensitive fields projected.
      const { data } = await service
        .from("audit_logs")
        .select("id, created_at, action, target_id, outcome")
        .eq("actor_id", ctx.userId)
        .order("created_at", { ascending: false })
        .limit(8)
      recentActivity = (data ?? []) as StudentActivityItem[]
    } catch {
      recentActivity = []
    }
  }

  return (
    <PortalShell profile={ctx.profile} isAdmin2FAVerified={ctx.isAdmin2FAVerified}>
      <div className="space-y-4 sm:space-y-6">
        {ctx.profile.role !== "admin" && (
          <Breadcrumb>
            <BreadcrumbList>
              <BreadcrumbItem>
                <BreadcrumbLink render={<Link href="/" />}>Home</BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbPage>Account Profile</BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
        )}

        <div>
          <h1 className="text-xl font-bold tracking-tight text-primary sm:text-2xl">
            Account Profile &amp; Security
          </h1>
          <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
            Update your contact details below. Matric number, university email, and account role
            are managed by Student Services.
          </p>
        </div>

        <div className="grid gap-4 sm:gap-6 lg:grid-cols-12">
          <Card className="bg-card lg:col-span-7">
            <CardHeader className="border-b border-border pb-3">
              <CardTitle className="text-base font-bold text-primary">
                <h2>Profile Details</h2>
              </CardTitle>
              <CardDescription className="text-xs">
                Keep your display name, phone number, and programme up to date.
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-2 sm:pt-4">
              <ProfileForm profile={ctx.profile} />
            </CardContent>
          </Card>

          <Card className="bg-card lg:col-span-5">
            <CardHeader className="border-b border-border pb-3">
              <CardTitle className="text-base font-bold text-primary">
                <h2>Session &amp; Security</h2>
              </CardTitle>
              <CardDescription className="text-xs">
                Active access boundaries for your current account.
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-2 sm:pt-4">
              <dl className="divide-y divide-border text-xs sm:text-sm">
                <div className="flex items-center justify-between gap-2 py-3 first:pt-0">
                  <dt className="text-muted-foreground">Account Role</dt>
                  <dd>
                    <StatusBadge
                      tone={ctx.profile.role === "admin" ? "success" : "neutral"}
                      label={ctx.profile.role === "admin" ? "Administrator" : "Student"}
                    />
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2 py-3">
                  <dt className="text-muted-foreground">Sign-In Protection</dt>
                  <dd className="text-right font-semibold text-primary">
                    {ctx.profile.role === "admin"
                      ? ctx.isAdmin2FAVerified
                        ? "Email 2FA Active"
                        : "Email 2FA Pending"
                      : "5-Attempt Lockout Active"}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2 py-3 last:pb-0">
                  <dt className="text-muted-foreground">Data Scope</dt>
                  <dd className="text-right font-semibold text-primary">
                    {ctx.profile.role === "admin"
                      ? "Verified Staff Queue"
                      : "Private to Your Account"}
                  </dd>
                </div>
              </dl>
            </CardContent>
          </Card>
        </div>

        <Card className="bg-card">
          <CardHeader className="border-b border-border pb-3">
            <CardTitle className="text-base font-bold text-primary">
              <h2>Recent Account Security Activity</h2>
            </CardTitle>
            <CardDescription className="text-xs">
              Latest sign-ins, document downloads, and request updates logged on your account.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            {recentActivity.length === 0 ? (
              <div className="p-4">
                <Empty className="border border-border bg-muted/35 py-8">
                  <EmptyHeader>
                    <EmptyTitle className="text-sm font-semibold text-primary">
                      No recent activity recorded yet
                    </EmptyTitle>
                    <EmptyDescription className="text-xs">
                      Sign-in events, ticket submissions, and document access checks will appear here.
                    </EmptyDescription>
                  </EmptyHeader>
                </Empty>
              </div>
            ) : (
              <ul className="divide-y divide-border">
                {recentActivity.map((item) => (
                  <li
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 sm:px-5"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <p className="text-xs font-semibold text-primary sm:text-sm">
                        {formatActivityLabel(item.action)}
                      </p>
                      <p className="font-mono text-xs text-muted-foreground tabular-nums">
                        <time dateTime={item.created_at}>{formatActivityTime(item.created_at)}</time>
                        {item.target_id ? ` · ${item.target_id}` : ""}
                      </p>
                    </div>
                    {item.outcome !== "ALLOWED" && <AuditOutcomeBadge outcome={item.outcome} />}
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </PortalShell>
  )
}
