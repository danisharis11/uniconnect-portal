import "server-only"
import { cookies } from "next/headers"
import { NextResponse } from "next/server"

import { isSupabaseConfigured } from "@/lib/env"
import { extractClientIp, recordAuditEvent } from "@/lib/security/audit"
import { signAdmin2FAToken, verifyAdmin2FAToken } from "@/lib/security/crypto"
import { createServerSupabase } from "@/lib/supabase/server"
import type { Profile, UserRole } from "@/lib/types"

export const ADMIN_2FA_COOKIE = "uc_admin_2fa"

export interface AuthenticatedContext {
  userId: string
  email: string
  role: UserRole
  isAdmin2FAVerified: boolean
  profile: Profile
}

export async function getAuthenticatedContext(): Promise<AuthenticatedContext | null> {
  if (!isSupabaseConfigured()) {
    return null
  }
  const supabase = await createServerSupabase()
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser()

  if (error || !user) {
    return null
  }

  // Role comes strictly from server-controlled app_metadata, never user_metadata.
  const appRole = user.app_metadata?.role === "admin" ? "admin" : "student"

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, full_name, matric_no, email, phone, programme, role, created_at, updated_at")
    .eq("id", user.id)
    .maybeSingle()

  if (!profile) {
    return null
  }

  const cookieStore = await cookies()
  const mfaCookie = cookieStore.get(ADMIN_2FA_COOKIE)?.value
  const isAdmin2FAVerified =
    appRole === "admin" && verifyAdmin2FAToken(mfaCookie, user.id)

  return {
    userId: user.id,
    email: user.email ?? profile.email,
    role: appRole,
    isAdmin2FAVerified,
    profile: { ...profile, role: appRole } as Profile,
  }
}

export async function setAdmin2FACookie(userId: string): Promise<void> {
  const cookieStore = await cookies()
  cookieStore.set(ADMIN_2FA_COOKIE, signAdmin2FAToken(userId), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 4,
  })
}

export async function clearAdmin2FACookie(): Promise<void> {
  const cookieStore = await cookies()
  cookieStore.set(ADMIN_2FA_COOKIE, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  })
}

type GuardResult =
  | { ok: true; ctx: AuthenticatedContext }
  | { ok: false; response: NextResponse }

export async function requireStudentOrAdmin(
  request: Request,
  action: string
): Promise<GuardResult> {
  const ctx = await getAuthenticatedContext()
  if (!ctx) {
    await recordAuditEvent({
      action,
      outcome: "DENIED",
      clientIp: extractClientIp(request),
      metadata: { reason: "unauthenticated" },
    })
    return {
      ok: false,
      response: NextResponse.json({ error: "Authentication required" }, { status: 401 }),
    }
  }
  return { ok: true, ctx }
}

export async function requireVerifiedAdmin(
  request: Request,
  action: string
): Promise<GuardResult> {
  const ctx = await getAuthenticatedContext()
  const clientIp = extractClientIp(request)

  if (!ctx) {
    await recordAuditEvent({
      action,
      outcome: "DENIED",
      clientIp,
      metadata: { reason: "unauthenticated" },
    })
    return {
      ok: false,
      response: NextResponse.json({ error: "Authentication required" }, { status: 401 }),
    }
  }

  if (ctx.role !== "admin") {
    await recordAuditEvent({
      actorId: ctx.userId,
      actorRole: ctx.role,
      action,
      outcome: "DENIED",
      clientIp,
      metadata: { reason: "insufficient_role" },
    })
    return {
      ok: false,
      response: NextResponse.json({ error: "Access denied" }, { status: 403 }),
    }
  }

  if (!ctx.isAdmin2FAVerified) {
    await recordAuditEvent({
      actorId: ctx.userId,
      actorRole: ctx.role,
      action,
      outcome: "DENIED",
      clientIp,
      metadata: { reason: "2fa_required" },
    })
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Admin 2FA verification required" },
        { status: 403 }
      ),
    }
  }

  return { ok: true, ctx }
}
