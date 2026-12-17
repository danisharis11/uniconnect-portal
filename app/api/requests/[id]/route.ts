import { NextResponse } from "next/server"

import { extractClientIp, recordAuditEvent } from "@/lib/security/audit"
import { requireStudentOrAdmin } from "@/lib/security/authz"
import { createServerSupabase, createServiceSupabase } from "@/lib/supabase/server"
import { updateStudentRequestSchema, uuidParamSchema } from "@/lib/validators/schemas"

const DETAIL_COLUMNS =
  "id, reference_code, student_id, category, title, description, status, staff_note, attachment_path, attachment_name, attachment_mime, attachment_size, created_at, updated_at"

type RouteContext = { params: Promise<{ id: string }> }

export async function GET(request: Request, context: RouteContext) {
  const guard = await requireStudentOrAdmin(request, "requests.read")
  if (!guard.ok) {
    return guard.response
  }

  const { id } = await context.params
  const clientIp = extractClientIp(request)
  const isUuid = uuidParamSchema.safeParse(id).success

  // Check existence via service client strictly to distinguish 403 IDOR from 404 for audit logging.
  const service = createServiceSupabase()
  const lookupQuery = service
    .from("service_requests")
    .select("id, student_id, reference_code")

  const { data: meta } = await (isUuid
    ? lookupQuery.eq("id", id)
    : lookupQuery.eq("reference_code", id.toUpperCase())
  ).maybeSingle()

  if (!meta) {
    return NextResponse.json({ error: "Service request not found" }, { status: 404 })
  }

  const isOwner = meta.student_id === guard.ctx.userId
  const isVerifiedAdmin = guard.ctx.role === "admin" && guard.ctx.isAdmin2FAVerified

  if (!isOwner && !isVerifiedAdmin) {
    await recordAuditEvent({
      actorId: guard.ctx.userId,
      actorRole: guard.ctx.role,
      action: "requests.read",
      targetId: meta.reference_code,
      outcome: "DENIED",
      clientIp,
      metadata: { reason: "idor_ownership_mismatch" },
    })
    return NextResponse.json({ error: "Access denied" }, { status: 403 })
  }

  // Query runs under the caller's authenticated JWT so PostgreSQL RLS enforces the second layer.
  const supabase = await createServerSupabase()
  const { data, error } = await supabase
    .from("service_requests")
    .select(DETAIL_COLUMNS)
    .eq("id", meta.id)
    .maybeSingle()

  if (error || !data) {
    return NextResponse.json({ error: "Access denied" }, { status: 403 })
  }

  await recordAuditEvent({
    actorId: guard.ctx.userId,
    actorRole: guard.ctx.role,
    action: "requests.read",
    targetId: data.reference_code,
    outcome: "ALLOWED",
    clientIp,
  })

  return NextResponse.json({ request: data })
}

export async function PATCH(request: Request, context: RouteContext) {
  const guard = await requireStudentOrAdmin(request, "requests.update")
  if (!guard.ok) {
    return guard.response
  }

  const { id } = await context.params
  const clientIp = extractClientIp(request)
  const isUuid = uuidParamSchema.safeParse(id).success

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: "Invalid request payload" }, { status: 400 })
  }

  const parsed = updateStudentRequestSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid input" },
      { status: 400 }
    )
  }

  const service = createServiceSupabase()
  const lookupQuery = service
    .from("service_requests")
    .select("id, student_id, status, reference_code")

  const { data: meta } = await (isUuid
    ? lookupQuery.eq("id", id)
    : lookupQuery.eq("reference_code", id.toUpperCase())
  ).maybeSingle()

  if (!meta) {
    return NextResponse.json({ error: "Service request not found" }, { status: 404 })
  }

  if (meta.student_id !== guard.ctx.userId) {
    await recordAuditEvent({
      actorId: guard.ctx.userId,
      actorRole: guard.ctx.role,
      action: "requests.update",
      targetId: meta.reference_code,
      outcome: "DENIED",
      clientIp,
      metadata: { reason: "idor_update_blocked" },
    })
    return NextResponse.json({ error: "Access denied" }, { status: 403 })
  }

  if (meta.status !== "Submitted") {
    return NextResponse.json(
      { error: "Only requests in Submitted status can be edited" },
      { status: 409 }
    )
  }

  const supabase = await createServerSupabase()
  const { data, error } = await supabase
    .from("service_requests")
    .update({
      ...(parsed.data.title ? { title: parsed.data.title } : {}),
      ...(parsed.data.description ? { description: parsed.data.description } : {}),
    })
    .eq("id", meta.id)
    .eq("student_id", guard.ctx.userId)
    .select(DETAIL_COLUMNS)
    .maybeSingle()

  if (error || !data) {
    return NextResponse.json({ error: "Unable to update service request" }, { status: 403 })
  }

  return NextResponse.json({ request: data })
}
