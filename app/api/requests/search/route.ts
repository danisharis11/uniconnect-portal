import { NextResponse } from "next/server"

import { extractClientIp, recordAuditEvent } from "@/lib/security/audit"
import { requireStudentOrAdmin } from "@/lib/security/authz"
import { createServerSupabase } from "@/lib/supabase/server"
import { searchQuerySchema } from "@/lib/validators/schemas"

const SEARCH_COLUMNS =
  "id, reference_code, student_id, category, title, description, status, staff_note, attachment_path, attachment_name, attachment_mime, attachment_size, created_at, updated_at"

function escapeLikePattern(term: string): string {
  return term.replace(/[\\%_]/g, (match) => `\\${match}`)
}

export async function GET(request: Request) {
  const guard = await requireStudentOrAdmin(request, "requests.search")
  if (!guard.ok) {
    return guard.response
  }

  const { searchParams } = new URL(request.url)
  const rawQuery = searchParams.get("q") ?? ""
  const rawStatus = searchParams.get("status") ?? undefined

  const parsed = searchQuerySchema.safeParse({
    q: rawQuery,
    status: rawStatus || undefined,
  })

  if (!parsed.success) {
    await recordAuditEvent({
      actorId: guard.ctx.userId,
      actorRole: guard.ctx.role,
      action: "requests.search",
      outcome: "DENIED",
      clientIp: extractClientIp(request),
      metadata: { reason: "validation_failed", length: rawQuery.length },
    })
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid search query" },
      { status: 400 }
    )
  }

  const pattern = `%${escapeLikePattern(parsed.data.q)}%`
  const supabase = await createServerSupabase()

  // Separate parameterised .ilike() calls avoid PostgREST .or() syntax parsing on quotes/commas.
  const buildBase = () => {
    let q = supabase.from("service_requests").select(SEARCH_COLUMNS)
    if (guard.ctx.role !== "admin" || !guard.ctx.isAdmin2FAVerified) {
      q = q.eq("student_id", guard.ctx.userId)
    }
    if (parsed.data.status) {
      q = q.eq("status", parsed.data.status)
    }
    return q.order("created_at", { ascending: false }).limit(50)
  }

  const [byTitle, byDesc, byRef] = await Promise.all([
    buildBase().ilike("title", pattern),
    buildBase().ilike("description", pattern),
    buildBase().ilike("reference_code", pattern),
  ])

  if (byTitle.error || byDesc.error || byRef.error) {
    return NextResponse.json({ error: "Search request failed" }, { status: 500 })
  }

  const merged = new Map<string, (typeof byTitle.data)[number]>()
  for (const row of [...(byTitle.data ?? []), ...(byDesc.data ?? []), ...(byRef.data ?? [])]) {
    merged.set(row.id, row)
  }

  const results = Array.from(merged.values()).sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  )

  return NextResponse.json({
    query: parsed.data.q,
    count: results.length,
    requests: results,
  })
}
