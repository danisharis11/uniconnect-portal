import "server-only"

import { isSupabaseServiceConfigured } from "@/lib/env"
import { hashIdentifier } from "@/lib/security/crypto"
import { createServiceSupabase } from "@/lib/supabase/server"
import type { AuditOutcome } from "@/lib/types"

const BLOCKED_METADATA_KEYS = new Set([
  "password",
  "token",
  "secret",
  "otp",
  "code",
  "medical",
  "description",
  "file",
])

function sanitizeMetadata(input?: Record<string, unknown>): Record<string, unknown> {
  if (!input) {
    return {}
  }
  const clean: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(input)) {
    if (BLOCKED_METADATA_KEYS.has(key.toLowerCase())) {
      continue
    }
    if (typeof value === "string" && value.length > 160) {
      clean[key] = value.slice(0, 160)
      continue
    }
    clean[key] = value
  }
  return clean
}

export interface AuditInput {
  actorId?: string | null
  actorRole?: string
  action: string
  targetId?: string | null
  outcome: AuditOutcome
  clientIp?: string | null
  metadata?: Record<string, unknown>
}

export async function recordAuditEvent(entry: AuditInput): Promise<void> {
  if (!isSupabaseServiceConfigured()) {
    return
  }
  try {
    const admin = createServiceSupabase()
    await admin.from("audit_logs").insert({
      actor_id: entry.actorId ?? null,
      actor_role: entry.actorRole ?? "guest",
      action: entry.action,
      target_id: entry.targetId ?? null,
      outcome: entry.outcome,
      ip_hash: entry.clientIp ? hashIdentifier(entry.clientIp) : null,
      metadata: sanitizeMetadata(entry.metadata),
    })
  } catch {
    // Logging must not break the primary request response path.
  }
}

export function extractClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for")
  if (forwarded) {
    return forwarded.split(",")[0]?.trim() || "local"
  }
  return request.headers.get("x-real-ip")?.trim() || "local"
}
