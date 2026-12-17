import { NextResponse } from "next/server"

import { extractClientIp, recordAuditEvent } from "@/lib/security/audit"
import { requireStudentOrAdmin } from "@/lib/security/authz"
import { createServerSupabase } from "@/lib/supabase/server"
import { updateProfileSchema } from "@/lib/validators/schemas"

const PROFILE_COLUMNS =
  "id, full_name, matric_no, email, phone, programme, role, created_at, updated_at"

export async function GET(request: Request) {
  const guard = await requireStudentOrAdmin(request, "profile.read")
  if (!guard.ok) {
    return guard.response
  }

  return NextResponse.json({
    profile: guard.ctx.profile,
    isAdmin2FAVerified: guard.ctx.isAdmin2FAVerified,
  })
}

export async function PATCH(request: Request) {
  const guard = await requireStudentOrAdmin(request, "profile.update")
  if (!guard.ok) {
    return guard.response
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: "Invalid request payload" }, { status: 400 })
  }

  const parsed = updateProfileSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid input" },
      { status: 400 }
    )
  }

  const supabase = await createServerSupabase()
  const { data, error } = await supabase
    .from("profiles")
    .update({
      full_name: parsed.data.full_name,
      phone: parsed.data.phone || null,
      programme: parsed.data.programme || null,
    })
    .eq("id", guard.ctx.userId)
    .select(PROFILE_COLUMNS)
    .single()

  if (error || !data) {
    return NextResponse.json({ error: "Unable to update profile" }, { status: 500 })
  }

  await recordAuditEvent({
    actorId: guard.ctx.userId,
    actorRole: guard.ctx.role,
    action: "profile.update",
    targetId: guard.ctx.userId,
    outcome: "ALLOWED",
    clientIp: extractClientIp(request),
  })

  return NextResponse.json({ profile: data })
}
