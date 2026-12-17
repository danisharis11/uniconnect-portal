import type { Metadata } from "next"
import Link from "next/link"
import { redirect } from "next/navigation"

import { PortalShell } from "@/components/portal/portal-shell"
import { StudentDashboardClient } from "@/components/portal/student-dashboard-client"
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb"
import { getAuthenticatedContext } from "@/lib/security/authz"
import { createServerSupabase } from "@/lib/supabase/server"
import type { PublicNotice, ServiceRequest } from "@/lib/types"

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: "Service Requests",
}

export default async function DashboardPage() {
  const ctx = await getAuthenticatedContext()
  if (!ctx) {
    redirect("/login")
  }

  const supabase = await createServerSupabase()
  const [{ data }, { data: noticeData }] = await Promise.all([
    supabase
      .from("service_requests")
      .select(
        "id, reference_code, student_id, category, title, description, status, staff_note, attachment_path, attachment_name, attachment_mime, attachment_size, created_at, updated_at"
      )
      .eq("student_id", ctx.userId)
      .order("created_at", { ascending: false }),
    supabase
      .from("public_notices")
      .select("id, title, category, summary, published_at, is_pinned")
      .order("is_pinned", { ascending: false })
      .order("published_at", { ascending: false })
      .limit(3),
  ])

  return (
    <PortalShell profile={ctx.profile} isAdmin2FAVerified={ctx.isAdmin2FAVerified}>
      <Breadcrumb className="mb-2 sm:mb-4">
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbLink render={<Link href="/" />}>Home</BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbPage>My Service Requests</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      <StudentDashboardClient
        initialRequests={(data ?? []) as ServiceRequest[]}
        notices={(noticeData ?? []) as PublicNotice[]}
        profile={ctx.profile}
      />
    </PortalShell>
  )
}
