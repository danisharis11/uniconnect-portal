import { NextResponse } from "next/server"

import { extractClientIp, recordAuditEvent } from "@/lib/security/audit"
import { clearAdmin2FACookie, getAuthenticatedContext } from "@/lib/security/authz"
import { createServerSupabase } from "@/lib/supabase/server"

export async function POST(request: Request) {
  const ctx = await getAuthenticatedContext()
  const supabase = await createServerSupabase()
  await supabase.auth.signOut()
  await clearAdmin2FACookie()

  if (ctx) {
    await recordAuditEvent({
      actorId: ctx.userId,
      actorRole: ctx.role,
      action: "auth.logout",
      outcome: "ALLOWED",
      clientIp: extractClientIp(request),
    })
  }

  return NextResponse.json({ ok: true })
}
