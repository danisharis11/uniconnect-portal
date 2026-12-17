import crypto from "node:crypto"
import { NextResponse } from "next/server"

import { extractClientIp, recordAuditEvent } from "@/lib/security/audit"
import { requireStudentOrAdmin } from "@/lib/security/authz"
import { detectFileSignature } from "@/lib/security/crypto"
import { createServerSupabase } from "@/lib/supabase/server"
import {
  ALLOWED_DOCUMENT_MIMES,
  MAX_DOCUMENT_BYTES,
  uuidParamSchema,
} from "@/lib/validators/schemas"

const EXTENSION_BY_MIME: Record<string, string> = {
  "application/pdf": "pdf",
  "image/png": "png",
  "image/jpeg": "jpg",
}

export async function POST(request: Request) {
  const guard = await requireStudentOrAdmin(request, "documents.upload")
  if (!guard.ok) {
    return guard.response
  }

  const clientIp = extractClientIp(request)
  let formData: FormData
  try {
    formData = await request.formData()
  } catch {
    return NextResponse.json({ error: "Invalid multipart form data" }, { status: 400 })
  }

  const requestId = formData.get("requestId")
  const file = formData.get("file")

  if (typeof requestId !== "string" || !uuidParamSchema.safeParse(requestId).success) {
    return NextResponse.json({ error: "Valid requestId is required" }, { status: 400 })
  }

  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Supporting document file is required" }, { status: 400 })
  }

  if (file.size === 0 || file.size > MAX_DOCUMENT_BYTES) {
    return NextResponse.json(
      { error: "File must be non-empty and under 5 MB" },
      { status: 400 }
    )
  }

  if (!ALLOWED_DOCUMENT_MIMES.has(file.type)) {
    return NextResponse.json(
      { error: "Only PDF, PNG and JPEG files are permitted" },
      { status: 400 }
    )
  }

  const buffer = new Uint8Array(await file.arrayBuffer())
  const detectedMime = detectFileSignature(buffer)
  if (!detectedMime || detectedMime !== file.type) {
    await recordAuditEvent({
      actorId: guard.ctx.userId,
      actorRole: guard.ctx.role,
      action: "documents.upload",
      targetId: requestId,
      outcome: "DENIED",
      clientIp,
      metadata: { reason: "magic_byte_mismatch" },
    })
    return NextResponse.json(
      { error: "File contents do not match the declared file type" },
      { status: 400 }
    )
  }

  const supabase = await createServerSupabase()
  const { data: ticket } = await supabase
    .from("service_requests")
    .select("id, student_id, reference_code")
    .eq("id", requestId)
    .maybeSingle()

  if (!ticket || ticket.student_id !== guard.ctx.userId) {
    await recordAuditEvent({
      actorId: guard.ctx.userId,
      actorRole: guard.ctx.role,
      action: "documents.upload",
      targetId: requestId,
      outcome: "DENIED",
      clientIp,
      metadata: { reason: "ownership_mismatch" },
    })
    return NextResponse.json({ error: "Access denied" }, { status: 403 })
  }

  const ext = EXTENSION_BY_MIME[detectedMime]
  const objectPath = `${guard.ctx.userId}/${ticket.id}/${crypto.randomUUID()}.${ext}`
  const safeDisplayName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 100)

  const { error: uploadErr } = await supabase.storage
    .from("student-documents")
    .upload(objectPath, buffer, {
      contentType: detectedMime,
      upsert: false,
    })

  if (uploadErr) {
    return NextResponse.json({ error: "Document upload failed" }, { status: 500 })
  }

  const { error: updateErr } = await supabase
    .from("service_requests")
    .update({
      attachment_path: objectPath,
      attachment_name: safeDisplayName,
      attachment_mime: detectedMime,
      attachment_size: file.size,
    })
    .eq("id", ticket.id)
    .eq("student_id", guard.ctx.userId)

  if (updateErr) {
    return NextResponse.json({ error: "Failed to link uploaded document" }, { status: 500 })
  }

  await recordAuditEvent({
    actorId: guard.ctx.userId,
    actorRole: guard.ctx.role,
    action: "documents.upload",
    targetId: ticket.reference_code,
    outcome: "ALLOWED",
    clientIp,
    metadata: { mime: detectedMime, size: file.size },
  })

  return NextResponse.json(
    {
      attachment: {
        name: safeDisplayName,
        mime: detectedMime,
        size: file.size,
      },
    },
    { status: 201 }
  )
}
