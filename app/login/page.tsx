import type { Metadata } from "next"
import { redirect } from "next/navigation"

import { AuthShell } from "@/components/portal/auth-shell"
import { LoginForm } from "@/components/portal/login-form"
import { isSupabaseConfigured } from "@/lib/env"
import { getAuthenticatedContext } from "@/lib/security/authz"

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: "Sign In",
}

function sanitizeNextPath(raw: string | undefined): string | null {
  if (!raw || typeof raw !== "string") return null
  const trimmed = raw.trim()
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.includes("\\")) {
    return null
  }
  if (/^\/(dashboard|profile|requests\/new|requests\/[a-zA-Z0-9-]+)(?:\?[a-zA-Z0-9=&%+._-]*)?$/.test(trimmed)) {
    return trimmed
  }
  return null
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>
}) {
  const resolvedParams = await searchParams
  const safeNext = sanitizeNextPath(resolvedParams.next)

  if (isSupabaseConfigured()) {
    try {
      const ctx = await getAuthenticatedContext()
      if (ctx) {
        if (ctx.role === "admin" && ctx.isAdmin2FAVerified) {
          redirect("/admin")
        }
        if (ctx.role === "student") {
          redirect(safeNext ?? "/dashboard")
        }
      }
    } catch {
      // Allow login render if database is not yet initialized.
    }
  }

  return (
    <AuthShell backHref="/" backLabel="Back to Portal">
      <LoginForm showDevHint={process.env.NODE_ENV !== "production"} nextPath={safeNext} />
    </AuthShell>
  )
}
