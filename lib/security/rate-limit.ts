import "server-only"

import { isSupabaseServiceConfigured } from "@/lib/env"
import { hashIdentifier } from "@/lib/security/crypto"
import { createServiceSupabase } from "@/lib/supabase/server"

const MAX_ATTEMPTS = 5
const WINDOW_MS = 15 * 60 * 1000

interface MemoryWindow {
  attempts: number
  windowStartedAt: number
  lockedUntil: number | null
}

const memoryFallback = new Map<string, MemoryWindow>()

export interface RateLimitDecision {
  allowed: boolean
  remaining: number
  retryAfterSeconds: number
}

function checkMemoryLimit(keyHash: string): RateLimitDecision {
  const now = Date.now()
  const record = memoryFallback.get(keyHash)
  if (!record) {
    return { allowed: true, remaining: MAX_ATTEMPTS, retryAfterSeconds: 0 }
  }
  if (record.lockedUntil && record.lockedUntil > now) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.max(1, Math.ceil((record.lockedUntil - now) / 1000)),
    }
  }
  if (now - record.windowStartedAt > WINDOW_MS) {
    memoryFallback.delete(keyHash)
    return { allowed: true, remaining: MAX_ATTEMPTS, retryAfterSeconds: 0 }
  }
  return {
    allowed: record.attempts < MAX_ATTEMPTS,
    remaining: Math.max(0, MAX_ATTEMPTS - record.attempts),
    retryAfterSeconds:
      record.attempts >= MAX_ATTEMPTS
        ? Math.max(1, Math.ceil((record.windowStartedAt + WINDOW_MS - now) / 1000))
        : 0,
  }
}

function registerMemoryFailure(keyHash: string): RateLimitDecision {
  const now = Date.now()
  const existing = memoryFallback.get(keyHash)
  const expired = !existing || now - existing.windowStartedAt > WINDOW_MS
  const nextAttempts = expired ? 1 : existing.attempts + 1
  const windowStartedAt = expired ? now : existing.windowStartedAt
  const lockedUntil = nextAttempts >= MAX_ATTEMPTS ? now + WINDOW_MS : null

  memoryFallback.set(keyHash, { attempts: nextAttempts, windowStartedAt, lockedUntil })
  return {
    allowed: nextAttempts < MAX_ATTEMPTS,
    remaining: Math.max(0, MAX_ATTEMPTS - nextAttempts),
    retryAfterSeconds: lockedUntil ? Math.ceil(WINDOW_MS / 1000) : 0,
  }
}

export async function checkLoginRateLimit(identifier: string): Promise<RateLimitDecision> {
  const keyHash = hashIdentifier(`login:${identifier}`)
  if (!isSupabaseServiceConfigured()) {
    return checkMemoryLimit(keyHash)
  }

  try {
    const admin = createServiceSupabase()
    const now = Date.now()

    const { data, error } = await admin
      .from("login_rate_limits")
      .select("attempts, window_started_at, locked_until")
      .eq("key_hash", keyHash)
      .maybeSingle()

    if (error) {
      return checkMemoryLimit(keyHash)
    }
    if (!data) {
      return { allowed: true, remaining: MAX_ATTEMPTS, retryAfterSeconds: 0 }
    }

    if (data.locked_until) {
      const lockMs = new Date(data.locked_until).getTime()
      if (lockMs > now) {
        return {
          allowed: false,
          remaining: 0,
          retryAfterSeconds: Math.max(1, Math.ceil((lockMs - now) / 1000)),
        }
      }
    }

    const windowStart = new Date(data.window_started_at).getTime()
    if (now - windowStart > WINDOW_MS) {
      await admin.from("login_rate_limits").delete().eq("key_hash", keyHash)
      return { allowed: true, remaining: MAX_ATTEMPTS, retryAfterSeconds: 0 }
    }

    if (data.attempts >= MAX_ATTEMPTS) {
      const retryAfterSeconds = Math.max(1, Math.ceil((windowStart + WINDOW_MS - now) / 1000))
      return { allowed: false, remaining: 0, retryAfterSeconds }
    }

    return {
      allowed: true,
      remaining: Math.max(0, MAX_ATTEMPTS - data.attempts),
      retryAfterSeconds: 0,
    }
  } catch {
    return checkMemoryLimit(keyHash)
  }
}

export async function registerLoginFailure(identifier: string): Promise<RateLimitDecision> {
  const keyHash = hashIdentifier(`login:${identifier}`)
  if (!isSupabaseServiceConfigured()) {
    return registerMemoryFailure(keyHash)
  }

  try {
    const admin = createServiceSupabase()
    const now = Date.now()

    const { data, error } = await admin
      .from("login_rate_limits")
      .select("attempts, window_started_at")
      .eq("key_hash", keyHash)
      .maybeSingle()

    if (error) {
      return registerMemoryFailure(keyHash)
    }

    const windowExpired =
      !data || now - new Date(data.window_started_at).getTime() > WINDOW_MS

    const nextAttempts = windowExpired ? 1 : data.attempts + 1
    const windowStartedAt = windowExpired
      ? new Date(now).toISOString()
      : data.window_started_at
    const lockedUntil =
      nextAttempts >= MAX_ATTEMPTS ? new Date(now + WINDOW_MS).toISOString() : null

    await admin.from("login_rate_limits").upsert(
      {
        key_hash: keyHash,
        attempts: nextAttempts,
        window_started_at: windowStartedAt,
        locked_until: lockedUntil,
      },
      { onConflict: "key_hash" }
    )

    return {
      allowed: nextAttempts < MAX_ATTEMPTS,
      remaining: Math.max(0, MAX_ATTEMPTS - nextAttempts),
      retryAfterSeconds: lockedUntil ? Math.ceil(WINDOW_MS / 1000) : 0,
    }
  } catch {
    return registerMemoryFailure(keyHash)
  }
}

export async function clearLoginRateLimit(identifier: string): Promise<void> {
  const keyHash = hashIdentifier(`login:${identifier}`)
  memoryFallback.delete(keyHash)
  if (!isSupabaseServiceConfigured()) {
    return
  }
  try {
    const admin = createServiceSupabase()
    await admin.from("login_rate_limits").delete().eq("key_hash", keyHash)
  } catch {
    // Non-blocking cleanup
  }
}
