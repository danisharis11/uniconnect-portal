import type { Metadata } from "next"
import { redirect } from "next/navigation"

import { AdminNoticesClient } from "@/components/portal/admin-notices-client"
import { getAuthenticatedContext } from "@/lib/security/authz"
import { createServerSupabase } from "@/lib/supabase/server"
import type { PublicNotice } from "@/lib/types"

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: "Manage Campus Notices",
}

export default async function AdminNoticesPage() {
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

  const supabase = await createServerSupabase()
  const { data } = await supabase
    .from("public_notices")
    .select("id, title, category, summary, published_at, is_pinned")
    .order("is_pinned", { ascending: false })
    .order("published_at", { ascending: false })
    .limit(50)

  return <AdminNoticesClient initialNotices={(data ?? []) as PublicNotice[]} />
}
