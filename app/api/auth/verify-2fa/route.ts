import { NextResponse } from "next/server"

import { extractClientIp, recordAuditEvent } from "@/lib/security/audit"
import { getAuthenticatedContext, setAdmin2FACookie } from "@/lib/security/authz"
import { verifyOtpHash } from "@/lib/security/crypto"
import { createServiceSupabase } from "@/lib/supabase/server"
import { verifyOtpSchema } from "@/lib/validators/schemas"

const MAX_OTP_ATTEMPTS = 5

export async function POST(request: Request) {
  const clientIp = extractClientIp(request)
  const ctx = await getAuthenticatedContext()

  if (!ctx) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 })
  }

  if (ctx.role !== "admin") {
    await recordAuditEvent({
      actorId: ctx.userId,
      actorRole: ctx.role,
      action: "auth.verify_2fa",
      outcome: "DENIED",
      clientIp,
      metadata: { reason: "non_admin_2fa_attempt" },
    })
    return NextResponse.json({ error: "Access denied" }, { status: 403 })
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: "Invalid request payload" }, { status: 400 })
  }

  const parsed = verifyOtpSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid code format" },
      { status: 400 }
    )
  }

  const service = createServiceSupabase()
  const { data: challenge } = await service
    .from("admin_otp_challenges")
    .select("id, user_id, code_hash, salt, attempts, expires_at, consumed_at")
    .eq("id", parsed.data.challengeId)
    .eq("user_id", ctx.userId)
    .maybeSingle()

  if (!challenge || challenge.consumed_at) {
    await recordAuditEvent({
      actorId: ctx.userId,
      actorRole: "admin",
      action: "auth.verify_2fa",
      outcome: "FAILED",
      clientIp,
      metadata: { reason: "missing_or_used_challenge" },
    })
    return NextResponse.json(
      { error: "Verification code is invalid or has already been used" },
      { status: 401 }
    )
  }

  if (new Date(challenge.expires_at).getTime() < Date.now()) {
    await recordAuditEvent({
      actorId: ctx.userId,
      actorRole: "admin",
      action: "auth.verify_2fa",
      targetId: challenge.id,
      outcome: "FAILED",
      clientIp,
      metadata: { reason: "expired" },
    })
    return NextResponse.json(
      { error: "Verification code has expired. Sign in again to request a new code." },
      { status: 401 }
    )
  }

  if (challenge.attempts >= MAX_OTP_ATTEMPTS) {
    await recordAuditEvent({
      actorId: ctx.userId,
      actorRole: "admin",
      action: "auth.verify_2fa",
      targetId: challenge.id,
      outcome: "RATE_LIMITED",
      clientIp,
      metadata: { reason: "max_otp_attempts" },
    })
    return NextResponse.json(
      { error: "Maximum verification attempts reached. Sign in again." },
      { status: 429 }
    )
  }

  const isMatch = verifyOtpHash(parsed.data.code, challenge.salt, challenge.code_hash)
  if (!isMatch) {
    const nextAttempts = challenge.attempts + 1
    await service
      .from("admin_otp_challenges")
      .update({ attempts: nextAttempts })
      .eq("id", challenge.id)

    await recordAuditEvent({
      actorId: ctx.userId,
      actorRole: "admin",
      action: "auth.verify_2fa",
      targetId: challenge.id,
      outcome: "FAILED",
      clientIp,
      metadata: { attempts: nextAttempts },
    })

    return NextResponse.json(
      {
        error: "Incorrect verification code",
        remainingAttempts: Math.max(0, MAX_OTP_ATTEMPTS - nextAttempts),
      },
      { status: 401 }
    )
  }

  await service
    .from("admin_otp_challenges")
    .update({ consumed_at: new Date().toISOString() })
    .eq("id", challenge.id)

  await setAdmin2FACookie(ctx.userId)

  await recordAuditEvent({
    actorId: ctx.userId,
    actorRole: "admin",
    action: "auth.verify_2fa",
    targetId: challenge.id,
    outcome: "ALLOWED",
    clientIp,
  })

  return NextResponse.json({
    verified: true,
    redirectTo: "/admin",
  })
}
