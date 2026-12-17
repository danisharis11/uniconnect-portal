import { NextResponse } from "next/server"

import { extractClientIp, recordAuditEvent } from "@/lib/security/audit"
import { requireVerifiedAdmin } from "@/lib/security/authz"
import { createServerSupabase } from "@/lib/supabase/server"
import { adminUpdateRequestSchema, uuidParamSchema } from "@/lib/validators/schemas"

type RouteContext = { params: Promise<{ id: string }> }

export async function PATCH(request: Request, context: RouteContext) {
  const guard = await requireVerifiedAdmin(request, "admin.requests.update")
  if (!guard.ok) {
    return guard.response
  }

  const { id } = await context.params
  if (!uuidParamSchema.safeParse(id).success) {
    return NextResponse.json({ error: "Invalid request identifier" }, { status: 400 })
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: "Invalid request payload" }, { status: 400 })
  }

  const parsed = adminUpdateRequestSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid status update" },
      { status: 400 }
    )
  }

  const supabase = await createServerSupabase()
  const { data, error } = await supabase
    .from("service_requests")
    .update({
      status: parsed.data.status,
      staff_note: parsed.data.staff_note ?? null,
    })
    .eq("id", id)
    .select("id, reference_code, status, staff_note, updated_at")
    .maybeSingle()

  if (error || !data) {
    return NextResponse.json({ error: "Unable to update ticket status" }, { status: 404 })
  }

  await recordAuditEvent({
    actorId: guard.ctx.userId,
    actorRole: "admin",
    action: "admin.requests.update",
    targetId: data.reference_code,
    outcome: "ALLOWED",
    clientIp: extractClientIp(request),
    metadata: { nextStatus: data.status },
  })

  return NextResponse.json({ request: data })
}
