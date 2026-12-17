import { NextResponse } from "next/server"

import { sendAdminOtpEmail } from "@/lib/email/resend"
import { extractClientIp, recordAuditEvent } from "@/lib/security/audit"
import { clearAdmin2FACookie } from "@/lib/security/authz"
import { generateOtpCode, generateSalt, hashOtp } from "@/lib/security/crypto"
import {
  checkLoginRateLimit,
  clearLoginRateLimit,
  registerLoginFailure,
} from "@/lib/security/rate-limit"
import { createServerSupabase, createServiceSupabase } from "@/lib/supabase/server"
import { loginSchema } from "@/lib/validators/schemas"

export async function POST(request: Request) {
  const clientIp = extractClientIp(request)

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: "Invalid request payload" }, { status: 400 })
  }

  const parsed = loginSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid input" },
      { status: 400 }
    )
  }

  const { email, password } = parsed.data
  const normalizedEmail = email.toLowerCase()

  const [emailLimit, ipLimit] = await Promise.all([
    checkLoginRateLimit(`email:${normalizedEmail}`),
    checkLoginRateLimit(`ip:${clientIp}`),
  ])

  if (!emailLimit.allowed || !ipLimit.allowed) {
    const retryAfter = Math.max(emailLimit.retryAfterSeconds, ipLimit.retryAfterSeconds)
    await recordAuditEvent({
      action: "auth.login",
      outcome: "RATE_LIMITED",
      clientIp,
      metadata: { retryAfter },
    })
    return NextResponse.json(
      {
        error: `Too many failed login attempts. Try again in ${Math.ceil(retryAfter / 60)} minute(s).`,
        retryAfterSeconds: retryAfter,
      },
      {
        status: 429,
        headers: { "Retry-After": String(retryAfter) },
      }
    )
  }

  await clearAdmin2FACookie()

  const supabase = await createServerSupabase()
  const { data, error } = await supabase.auth.signInWithPassword({
    email: normalizedEmail,
    password,
  })

  if (error || !data.user) {
    const [nextEmailLimit] = await Promise.all([
      registerLoginFailure(`email:${normalizedEmail}`),
      registerLoginFailure(`ip:${clientIp}`),
    ])

    await recordAuditEvent({
      action: "auth.login",
      outcome: nextEmailLimit.allowed ? "FAILED" : "RATE_LIMITED",
      clientIp,
      metadata: { reason: "invalid_credentials", remaining: nextEmailLimit.remaining },
    })

    if (!nextEmailLimit.allowed) {
      return NextResponse.json(
        {
          error: "Too many failed login attempts. Account sign-in is locked for 15 minutes.",
          retryAfterSeconds: nextEmailLimit.retryAfterSeconds,
        },
        {
          status: 429,
          headers: { "Retry-After": String(nextEmailLimit.retryAfterSeconds) },
        }
      )
    }

    return NextResponse.json(
      {
        error: "Invalid email or password",
        remainingAttempts: nextEmailLimit.remaining,
      },
      { status: 401 }
    )
  }

  await Promise.all([
    clearLoginRateLimit(`email:${normalizedEmail}`),
    clearLoginRateLimit(`ip:${clientIp}`),
  ])

  const role = data.user.app_metadata?.role === "admin" ? "admin" : "student"

  if (role === "admin") {
    const code = generateOtpCode()
    const salt = generateSalt()
    const codeHash = hashOtp(code, salt)
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000).toISOString()

    const service = createServiceSupabase()
    await service
      .from("admin_otp_challenges")
      .delete()
      .eq("user_id", data.user.id)
      .is("consumed_at", null)

    const { data: challenge, error: challengeErr } = await service
      .from("admin_otp_challenges")
      .insert({
        user_id: data.user.id,
        code_hash: codeHash,
        salt,
        expires_at: expiresAt,
      })
      .select("id")
      .single()

    if (challengeErr || !challenge) {
      return NextResponse.json(
        { error: "Unable to create 2FA verification challenge" },
        { status: 500 }
      )
    }

    try {
      const dispatch = await sendAdminOtpEmail(normalizedEmail, code)
      await recordAuditEvent({
        actorId: data.user.id,
        actorRole: "admin",
        action: "auth.admin_2fa_issued",
        targetId: challenge.id,
        outcome: "ALLOWED",
        clientIp,
        metadata: { mode: dispatch.mode },
      })

      return NextResponse.json({
        requires2FA: true,
        role: "admin",
        challengeId: challenge.id,
        recipientMasked: dispatch.recipientMasked,
        deliveryMode: dispatch.mode,
        ...(dispatch.devPreviewCode ? { devPreviewCode: dispatch.devPreviewCode } : {}),
      })
    } catch {
      await recordAuditEvent({
        actorId: data.user.id,
        actorRole: "admin",
        action: "auth.admin_2fa_issued",
        outcome: "ERROR",
        clientIp,
        metadata: { reason: "email_dispatch_failed" },
      })
      return NextResponse.json(
        { error: "Failed to deliver verification email. Check Resend configuration." },
        { status: 502 }
      )
    }
  }

  await recordAuditEvent({
    actorId: data.user.id,
    actorRole: "student",
    action: "auth.login",
    outcome: "ALLOWED",
    clientIp,
  })

  return NextResponse.json({
    requires2FA: false,
    role: "student",
    redirectTo: "/dashboard",
  })
}
