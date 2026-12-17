import { NextResponse } from "next/server"

import { extractClientIp, recordAuditEvent } from "@/lib/security/audit"
import { requireVerifiedAdmin } from "@/lib/security/authz"
import { createServerSupabase } from "@/lib/supabase/server"

export async function GET(request: Request) {
  const guard = await requireVerifiedAdmin(request, "admin.requests.list")
  if (!guard.ok) {
    return guard.response
  }

  const supabase = await createServerSupabase()
  const { data, error } = await supabase
    .from("service_requests")
    .select(
      "id, reference_code, student_id, category, title, description, status, staff_note, attachment_path, attachment_name, attachment_mime, attachment_size, created_at, updated_at, student:profiles!service_requests_student_id_fkey(full_name, matric_no, email, programme)"
    )
    .order("created_at", { ascending: false })
    .limit(100)

  if (error) {
    return NextResponse.json({ error: "Unable to load admin ticket queue" }, { status: 500 })
  }

  await recordAuditEvent({
    actorId: guard.ctx.userId,
    actorRole: "admin",
    action: "admin.requests.list",
    outcome: "ALLOWED",
    clientIp: extractClientIp(request),
    metadata: { count: data?.length ?? 0 },
  })

  return NextResponse.json({ requests: data ?? [] })
}
