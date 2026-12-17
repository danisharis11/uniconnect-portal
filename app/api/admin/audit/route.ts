import { NextResponse } from "next/server"

import { requireVerifiedAdmin } from "@/lib/security/authz"
import { createServiceSupabase } from "@/lib/supabase/server"

const ALLOWED_OUTCOMES = new Set(["ALLOWED", "DENIED", "FAILED", "RATE_LIMITED", "ERROR"])

export async function GET(request: Request) {
  const guard = await requireVerifiedAdmin(request, "admin.audit.read")
  if (!guard.ok) {
    return guard.response
  }

  const { searchParams } = new URL(request.url)
  const outcome = searchParams.get("outcome")

  const service = createServiceSupabase()
  let query = service
    .from("audit_logs")
    .select("id, created_at, actor_id, actor_role, action, target_id, outcome, ip_hash, metadata")
    .order("created_at", { ascending: false })
    .limit(100)

  if (outcome && ALLOWED_OUTCOMES.has(outcome)) {
    query = query.eq("outcome", outcome)
  }

  const { data, error } = await query
  if (error) {
    return NextResponse.json({ error: "Unable to load audit logs" }, { status: 500 })
  }

  return NextResponse.json({ logs: data ?? [] })
}
