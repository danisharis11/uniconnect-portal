import { NextResponse } from "next/server"

import { triageAuditLogs } from "@/lib/ai/groq-security"
import { extractClientIp, recordAuditEvent } from "@/lib/security/audit"
import { requireVerifiedAdmin } from "@/lib/security/authz"
import { createServiceSupabase } from "@/lib/supabase/server"
import type { AuditLogEntry } from "@/lib/types"

export async function POST(request: Request) {
  const guard = await requireVerifiedAdmin(request, "ai.triage_logs")
  if (!guard.ok) {
    return guard.response
  }

  const service = createServiceSupabase()
  const { data, error } = await service
    .from("audit_logs")
    .select("id, created_at, actor_id, actor_role, action, target_id, outcome, ip_hash, metadata")
    .order("created_at", { ascending: false })
    .limit(50)

  if (error) {
    return NextResponse.json({ error: "Unable to read audit logs for triage" }, { status: 500 })
  }

  const report = await triageAuditLogs((data ?? []) as AuditLogEntry[])

  await recordAuditEvent({
    actorId: guard.ctx.userId,
    actorRole: "admin",
    action: "ai.triage_logs",
    outcome: "ALLOWED",
    clientIp: extractClientIp(request),
    metadata: { provider: report.provider, riskLevel: report.riskLevel },
  })

  return NextResponse.json({ report })
}
