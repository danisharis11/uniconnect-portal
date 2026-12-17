import { NextResponse } from "next/server"

import { extractClientIp, recordAuditEvent } from "@/lib/security/audit"
import { requireVerifiedAdmin } from "@/lib/security/authz"
import { createServerSupabase } from "@/lib/supabase/server"
import { createNoticeSchema } from "@/lib/validators/portal-extensions"

export async function GET(request: Request) {
  const guard = await requireVerifiedAdmin(request, "admin.notices.list")
  if (!guard.ok) {
    return guard.response
  }

  const supabase = await createServerSupabase()
  const { data, error } = await supabase
    .from("public_notices")
    .select("id, title, category, summary, published_at, is_pinned")
    .order("is_pinned", { ascending: false })
    .order("published_at", { ascending: false })
    .limit(50)

  if (error) {
    return NextResponse.json({ error: "Unable to load campus notices" }, { status: 500 })
  }

  return NextResponse.json({ notices: data ?? [] })
}

export async function POST(request: Request) {
  const guard = await requireVerifiedAdmin(request, "admin.notices.create")
  if (!guard.ok) {
    return guard.response
  }

  const clientIp = extractClientIp(request)
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: "Invalid notice payload" }, { status: 400 })
  }

  const parsed = createNoticeSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid notice input" },
      { status: 400 }
    )
  }

  // Runs under the verified admin JWT so PostgreSQL RLS (notices_admin_manage) enforces the second layer.
  const supabase = await createServerSupabase()
  const { data, error } = await supabase
    .from("public_notices")
    .insert({
      title: parsed.data.title,
      category: parsed.data.category,
      summary: parsed.data.summary,
      is_pinned: parsed.data.is_pinned,
    })
    .select("id, title, category, summary, published_at, is_pinned")
    .single()

  if (error || !data) {
    await recordAuditEvent({
      actorId: guard.ctx.userId,
      actorRole: guard.ctx.role,
      action: "admin.notices.create",
      outcome: "ERROR",
      clientIp,
      metadata: { reason: "db_insert_failed" },
    })
    return NextResponse.json({ error: "Unable to publish campus notice" }, { status: 500 })
  }

  await recordAuditEvent({
    actorId: guard.ctx.userId,
    actorRole: guard.ctx.role,
    action: "admin.notices.create",
    targetId: data.id,
    outcome: "ALLOWED",
    clientIp,
    metadata: { category: data.category, is_pinned: data.is_pinned },
  })

  return NextResponse.json({ notice: data }, { status: 201 })
}
