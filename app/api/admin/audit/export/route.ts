import { NextResponse } from "next/server"

import { extractClientIp, recordAuditEvent } from "@/lib/security/audit"
import { requireVerifiedAdmin } from "@/lib/security/authz"
import { createServiceSupabase } from "@/lib/supabase/server"
import type { AuditLogEntry } from "@/lib/types"

function escapeCsvCell(raw: unknown): string {
  const str = raw === null || raw === undefined ? "" : String(raw)
  // Guard against spreadsheet formula injection (CSV injection).
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`
  }
  return safe
}

export async function GET(request: Request) {
  const guard = await requireVerifiedAdmin(request, "admin.audit.export")
  if (!guard.ok) {
    return guard.response
  }

  const clientIp = extractClientIp(request)
  const service = createServiceSupabase()
  const { data, error } = await service
    .from("audit_logs")
    .select("id, created_at, actor_role, action, target_id, outcome, metadata")
    .order("created_at", { ascending: false })
    .limit(500)

  if (error) {
    return NextResponse.json({ error: "Unable to export audit logs" }, { status: 500 })
  }

  const rows = (data ?? []) as Array<
    Pick<AuditLogEntry, "id" | "created_at" | "actor_role" | "action" | "target_id" | "outcome" | "metadata">
  >

  const header = ["id", "created_at", "actor_role", "action", "target_id", "outcome", "reason"]
  const lines = [
    header.join(","),
    ...rows.map((row) => {
      const reason =
        row.metadata && typeof row.metadata.reason === "string" ? row.metadata.reason : ""
      return [
        escapeCsvCell(row.id),
        escapeCsvCell(row.created_at),
        escapeCsvCell(row.actor_role),
        escapeCsvCell(row.action),
        escapeCsvCell(row.target_id ?? ""),
        escapeCsvCell(row.outcome),
        escapeCsvCell(reason),
      ].join(",")
    }),
  ]

  await recordAuditEvent({
    actorId: guard.ctx.userId,
    actorRole: guard.ctx.role,
    action: "admin.audit.export",
    outcome: "ALLOWED",
    clientIp,
    metadata: { exportedRows: rows.length },
  })

  const dateTag = new Date().toISOString().slice(0, 10)
  return new NextResponse(lines.join("\r\n"), {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="uniconnect-audit-logs-${dateTag}.csv"`,
      "Cache-Control": "no-store",
    },
  })
}
