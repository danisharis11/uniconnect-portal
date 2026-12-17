import { NextResponse } from "next/server"

import { extractClientIp, recordAuditEvent } from "@/lib/security/audit"
import { createServerSupabase } from "@/lib/supabase/server"
import { registerSchema } from "@/lib/validators/schemas"

export async function POST(request: Request) {
  const clientIp = extractClientIp(request)

  let rawBody: Record<string, unknown>
  try {
    rawBody = (await request.json()) as Record<string, unknown>
  } catch {
    return NextResponse.json({ error: "Invalid request payload" }, { status: 400 })
  }

  // Flag attempts to inject privileged roles during self-registration (Control C2).
  if (typeof rawBody?.role === "string" && rawBody.role.toLowerCase() !== "student") {
    await recordAuditEvent({
      action: "auth.register",
      outcome: "DENIED",
      clientIp,
      metadata: { reason: "self_signup_role_escalation_attempt" },
    })
    return NextResponse.json(
      { error: "Role assignment is restricted to administrators" },
      { status: 403 }
    )
  }

  const parsed = registerSchema.safeParse(rawBody)
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid registration input" },
      { status: 400 }
    )
  }

  const { email, password, full_name, matric_no, programme } = parsed.data
  const supabase = await createServerSupabase()

  const { data, error } = await supabase.auth.signUp({
    email: email.toLowerCase(),
    password,
    options: {
      data: { full_name, matric_no },
    },
  })

  if (error || !data.user) {
    return NextResponse.json(
      { error: error?.message ?? "Unable to complete registration" },
      { status: 400 }
    )
  }

  // Role is hard-coded to 'student' and enforced again by PostgreSQL RLS WITH CHECK.
  await supabase.from("profiles").upsert({
    id: data.user.id,
    full_name,
    matric_no,
    email: email.toLowerCase(),
    programme,
    role: "student",
  })

  await recordAuditEvent({
    actorId: data.user.id,
    actorRole: "student",
    action: "auth.register",
    targetId: matric_no,
    outcome: "ALLOWED",
    clientIp,
  })

  return NextResponse.json(
    {
      registered: true,
      emailVerificationRequired: !data.session,
      redirectTo: data.session ? "/dashboard" : "/login",
    },
    { status: 201 }
  )
}
