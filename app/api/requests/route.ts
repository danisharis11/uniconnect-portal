import crypto from "node:crypto"
import { NextResponse } from "next/server"

import { extractClientIp, recordAuditEvent } from "@/lib/security/audit"
import { requireStudentOrAdmin } from "@/lib/security/authz"
import { createServerSupabase } from "@/lib/supabase/server"
import { createRequestSchema } from "@/lib/validators/schemas"

const REQUEST_COLUMNS =
  "id, reference_code, student_id, category, title, description, status, staff_note, attachment_path, attachment_name, attachment_mime, attachment_size, created_at, updated_at"

export async function GET(request: Request) {
  const guard = await requireStudentOrAdmin(request, "requests.list")
  if (!guard.ok) {
    return guard.response
  }

  const supabase = await createServerSupabase()
  const { data, error } = await supabase
    .from("service_requests")
    .select(REQUEST_COLUMNS)
    .eq("student_id", guard.ctx.userId)
    .order("created_at", { ascending: false })

  if (error) {
    return NextResponse.json({ error: "Unable to load service requests" }, { status: 500 })
  }

  return NextResponse.json({ requests: data ?? [] })
}

export async function POST(request: Request) {
  const guard = await requireStudentOrAdmin(request, "requests.create")
  if (!guard.ok) {
    return guard.response
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: "Invalid request payload" }, { status: 400 })
  }

  const parsed = createRequestSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid input" },
      { status: 400 }
    )
  }

  const referenceCode = `REQ-${crypto.randomInt(1000, 9999)}`
  const supabase = await createServerSupabase()

  const { data, error } = await supabase
    .from("service_requests")
    .insert({
      reference_code: referenceCode,
      student_id: guard.ctx.userId,
      category: parsed.data.category,
      title: parsed.data.title,
      description: parsed.data.description,
      status: "Submitted",
    })
    .select(REQUEST_COLUMNS)
    .single()

  if (error || !data) {
    return NextResponse.json({ error: "Unable to create service request" }, { status: 500 })
  }

  await recordAuditEvent({
    actorId: guard.ctx.userId,
    actorRole: guard.ctx.role,
    action: "requests.create",
    targetId: data.id,
    outcome: "ALLOWED",
    clientIp: extractClientIp(request),
    metadata: { category: data.category, referenceCode: data.reference_code },
  })

  return NextResponse.json({ request: data }, { status: 201 })
}
