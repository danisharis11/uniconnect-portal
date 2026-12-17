import type { Metadata } from "next"
import { redirect } from "next/navigation"

import { AuditConsoleClient } from "@/components/portal/audit-console-client"
import { getAuthenticatedContext } from "@/lib/security/authz"
import { createServiceSupabase } from "@/lib/supabase/server"
import type { AuditLogEntry } from "@/lib/types"

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: "Audit Logs & AI Triage",
}

export default async function AdminAuditPage() {
  const ctx = await getAuthenticatedContext()
  if (!ctx) {
    redirect("/login")
  }
  if (ctx.role !== "admin") {
    redirect("/dashboard")
  }
  if (!ctx.isAdmin2FAVerified) {
    redirect("/verify-2fa")
  }

  const service = createServiceSupabase()
  const { data } = await service
    .from("audit_logs")
    .select("id, created_at, actor_id, actor_role, action, target_id, outcome, ip_hash, metadata")
    .order("created_at", { ascending: false })
    .limit(100)

  return <AuditConsoleClient initialLogs={(data ?? []) as AuditLogEntry[]} />
}
