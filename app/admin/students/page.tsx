import type { Metadata } from "next"
import { redirect } from "next/navigation"

import { AdminStudentsClient } from "@/components/portal/admin-students-client"
import { getAuthenticatedContext } from "@/lib/security/authz"
import { createServerSupabase } from "@/lib/supabase/server"
import type { Profile, StudentDirectoryItem } from "@/lib/types"

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: "Student Directory",
}

export default async function AdminStudentsPage() {
  const ctx = await getAuthenticatedContext()
  if (!ctx) {
    redirect("/login")
  }
  if (ctx.role !== "admin") {
    redirect("/dashboard")
  }
  if (!ctx.isAdmin2FAVerified) {
    redirect("/verify-2fa")
  }

  const supabase = await createServerSupabase()
  const [{ data: profileRows }, { data: requestRows }] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, full_name, matric_no, email, phone, programme, role, created_at")
      .order("created_at", { ascending: false })
      .limit(100),
    supabase.from("service_requests").select("student_id, status").limit(500),
  ])

  const counts = new Map<string, { total: number; active: number; approved: number }>()
  for (const row of requestRows ?? []) {
    const entry = counts.get(row.student_id) ?? { total: 0, active: 0, approved: 0 }
    entry.total += 1
    if (row.status === "Submitted" || row.status === "Under Review") entry.active += 1
    if (row.status === "Approved") entry.approved += 1
    counts.set(row.student_id, entry)
  }

  const directory: StudentDirectoryItem[] = (
    (profileRows ?? []) as Array<Omit<Profile, "updated_at">>
  ).map((p) => {
    const c = counts.get(p.id) ?? { total: 0, active: 0, approved: 0 }
    return {
      ...p,
      totalRequests: c.total,
      activeRequests: c.active,
      approvedRequests: c.approved,
    }
  })

  return <AdminStudentsClient accounts={directory} />
}
