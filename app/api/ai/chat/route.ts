import { NextResponse } from "next/server"

import { runRoleScopedAssistant } from "@/lib/ai/role-assistant"
import { extractClientIp, recordAuditEvent } from "@/lib/security/audit"
import { getAuthenticatedContext } from "@/lib/security/authz"
import { chatRequestSchema } from "@/lib/validators/portal-extensions"

const CHAT_WINDOW_MS = 5 * 60 * 1000
const CHAT_MAX_REQUESTS = 25
const chatHits = new Map<string, number[]>()

function isChatRateLimited(key: string): boolean {
  const now = Date.now()
  const recent = (chatHits.get(key) ?? []).filter((ts) => now - ts < CHAT_WINDOW_MS)
  if (recent.length >= CHAT_MAX_REQUESTS) {
    chatHits.set(key, recent)
    return true
  }
  recent.push(now)
  chatHits.set(key, recent)
  return false
}

export async function POST(request: Request) {
  const clientIp = extractClientIp(request)
  const ctx = await getAuthenticatedContext()
  const rateKey = ctx ? `user:${ctx.userId}` : `ip:${clientIp}`

  if (isChatRateLimited(rateKey)) {
    await recordAuditEvent({
      actorId: ctx?.userId ?? null,
      actorRole: ctx?.role ?? "guest",
      action: "ai.chat",
      outcome: "RATE_LIMITED",
      clientIp,
      metadata: { reason: "chat_rate_limit" },
    })
    return NextResponse.json(
      { error: "Too many chat messages in a short time. Wait a few minutes and try again." },
      { status: 429 }
    )
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: "Invalid chat payload" }, { status: 400 })
  }

  const parsed = chatRequestSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid message" },
      { status: 400 }
    )
  }

  const { response, guardReason } = await runRoleScopedAssistant({
    ctx,
    message: parsed.data.message,
    history: parsed.data.history,
  })

  if (response.blockedByPolicy) {
    await recordAuditEvent({
      actorId: ctx?.userId ?? null,
      actorRole: ctx?.role ?? "guest",
      action: "ai.chat_scope_guard",
      outcome: "DENIED",
      clientIp,
      metadata: {
        scopeRole: response.scopeRole,
        reason: guardReason ?? "policy_boundary",
      },
    })
  } else {
    await recordAuditEvent({
      actorId: ctx?.userId ?? null,
      actorRole: ctx?.role ?? "guest",
      action: "ai.chat",
      outcome: "ALLOWED",
      clientIp,
      metadata: {
        scopeRole: response.scopeRole,
        provider: response.provider,
      },
    })
  }

  return NextResponse.json(response)
}
