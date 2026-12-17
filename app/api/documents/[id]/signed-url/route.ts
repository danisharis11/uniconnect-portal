import { NextResponse } from "next/server"

import { extractClientIp, recordAuditEvent } from "@/lib/security/audit"
import { requireStudentOrAdmin } from "@/lib/security/authz"
import { createServerSupabase, createServiceSupabase } from "@/lib/supabase/server"
import { uuidParamSchema } from "@/lib/validators/schemas"

type RouteContext = { params: Promise<{ id: string }> }

export async function GET(request: Request, context: RouteContext) {
  const guard = await requireStudentOrAdmin(request, "documents.signed_url")
  if (!guard.ok) {
    return guard.response
  }

  const { id } = await context.params
  const clientIp = extractClientIp(request)
  const isUuid = uuidParamSchema.safeParse(id).success

  const service = createServiceSupabase()
  const lookup = service
    .from("service_requests")
    .select("id, student_id, reference_code, attachment_path, attachment_name")

  const { data: ticket } = await (isUuid
    ? lookup.eq("id", id)
    : lookup.eq("reference_code", id.toUpperCase())
  ).maybeSingle()

  if (!ticket || !ticket.attachment_path) {
    return NextResponse.json({ error: "Document not found" }, { status: 404 })
  }

  const isOwner = ticket.student_id === guard.ctx.userId
  const isVerifiedAdmin = guard.ctx.role === "admin" && guard.ctx.isAdmin2FAVerified

  if (!isOwner && !isVerifiedAdmin) {
    await recordAuditEvent({
      actorId: guard.ctx.userId,
      actorRole: guard.ctx.role,
      action: "documents.signed_url",
      targetId: ticket.reference_code,
      outcome: "DENIED",
      clientIp,
      metadata: { reason: "cross_student_file_blocked" },
    })
    return NextResponse.json({ error: "Access denied" }, { status: 403 })
  }

  // Signed URL generation executes under the authenticated session so Storage RLS also validates access.
  const supabase = await createServerSupabase()
  const { data: signed, error } = await supabase.storage
    .from("student-documents")
    .createSignedUrl(ticket.attachment_path, 60)

  if (error || !signed?.signedUrl) {
    return NextResponse.json({ error: "Unable to issue signed download link" }, { status: 403 })
  }

  await recordAuditEvent({
    actorId: guard.ctx.userId,
    actorRole: guard.ctx.role,
    action: "documents.signed_url",
    targetId: ticket.reference_code,
    outcome: "ALLOWED",
    clientIp,
    metadata: { expiresInSeconds: 60 },
  })

  return NextResponse.json({
    signedUrl: signed.signedUrl,
    fileName: ticket.attachment_name,
    expiresInSeconds: 60,
  })
}
