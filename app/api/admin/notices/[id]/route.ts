import { NextResponse } from "next/server"

import { extractClientIp, recordAuditEvent } from "@/lib/security/audit"
import { requireVerifiedAdmin } from "@/lib/security/authz"
import { createServerSupabase } from "@/lib/supabase/server"
import { updateNoticeSchema } from "@/lib/validators/portal-extensions"
import { uuidParamSchema } from "@/lib/validators/schemas"

type RouteContext = { params: Promise<{ id: string }> }

export async function PATCH(request: Request, context: RouteContext) {
  const guard = await requireVerifiedAdmin(request, "admin.notices.update")
  if (!guard.ok) {
    return guard.response
  }

  const { id } = await context.params
  if (!uuidParamSchema.safeParse(id).success) {
    return NextResponse.json({ error: "Invalid notice identifier" }, { status: 400 })
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: "Invalid notice payload" }, { status: 400 })
  }

  const parsed = updateNoticeSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid notice update" },
      { status: 400 }
    )
  }

  const clientIp = extractClientIp(request)
  const supabase = await createServerSupabase()
  const { data, error } = await supabase
    .from("public_notices")
    .update({
      ...(parsed.data.title !== undefined ? { title: parsed.data.title } : {}),
      ...(parsed.data.category !== undefined ? { category: parsed.data.category } : {}),
      ...(parsed.data.summary !== undefined ? { summary: parsed.data.summary } : {}),
      ...(parsed.data.is_pinned !== undefined ? { is_pinned: parsed.data.is_pinned } : {}),
    })
    .eq("id", id)
    .select("id, title, category, summary, published_at, is_pinned")
    .maybeSingle()

  if (error || !data) {
    return NextResponse.json({ error: "Notice not found or update denied" }, { status: 404 })
  }

  await recordAuditEvent({
    actorId: guard.ctx.userId,
    actorRole: guard.ctx.role,
    action: "admin.notices.update",
    targetId: data.id,
    outcome: "ALLOWED",
    clientIp,
    metadata: { category: data.category, is_pinned: data.is_pinned },
  })

  return NextResponse.json({ notice: data })
}

export async function DELETE(request: Request, context: RouteContext) {
  const guard = await requireVerifiedAdmin(request, "admin.notices.delete")
  if (!guard.ok) {
    return guard.response
  }

  const { id } = await context.params
  if (!uuidParamSchema.safeParse(id).success) {
    return NextResponse.json({ error: "Invalid notice identifier" }, { status: 400 })
  }

  const clientIp = extractClientIp(request)
  const supabase = await createServerSupabase()
  const { data, error } = await supabase
    .from("public_notices")
    .delete()
    .eq("id", id)
    .select("id")
    .maybeSingle()

  if (error || !data) {
    return NextResponse.json({ error: "Notice not found or delete denied" }, { status: 404 })
  }

  await recordAuditEvent({
    actorId: guard.ctx.userId,
    actorRole: guard.ctx.role,
    action: "admin.notices.delete",
    targetId: data.id,
    outcome: "ALLOWED",
    clientIp,
  })

  return NextResponse.json({ deletedId: data.id })
}
