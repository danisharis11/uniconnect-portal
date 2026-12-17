import type { Metadata } from "next"
import { redirect } from "next/navigation"

import { AdminConsoleClient } from "@/components/portal/admin-console-client"
import { getAuthenticatedContext } from "@/lib/security/authz"
import { createServerSupabase } from "@/lib/supabase/server"
import type { ServiceRequest } from "@/lib/types"

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: "Staff Ticket Queue",
}

export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>
}) {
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

  const resolvedParams = await searchParams
  const initialQuery = typeof resolvedParams.q === "string" ? resolvedParams.q.slice(0, 120) : ""

  const supabase = await createServerSupabase()
  const { data } = await supabase
    .from("service_requests")
    .select(
      "id, reference_code, student_id, category, title, description, status, staff_note, attachment_path, attachment_name, attachment_mime, attachment_size, created_at, updated_at, student:profiles!service_requests_student_id_fkey(full_name, matric_no, email, programme)"
    )
    .order("created_at", { ascending: false })
    .limit(100)

  const normalized = (data ?? []).map((row) => ({
    ...row,
    student: Array.isArray(row.student) ? row.student[0] ?? null : row.student ?? null,
  })) as ServiceRequest[]

  return <AdminConsoleClient initialRequests={normalized} initialSearchQuery={initialQuery} />
}
