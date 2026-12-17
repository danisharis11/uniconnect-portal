import type { Metadata } from "next"
import { redirect } from "next/navigation"

import { AuthShell } from "@/components/portal/auth-shell"
import { Cancel2FASignOutButton, Verify2FAForm } from "@/components/portal/verify-2fa-form"
import { getAuthenticatedContext } from "@/lib/security/authz"

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: "Admin 2FA Verification",
}

export default async function Verify2FAPage() {
  const ctx = await getAuthenticatedContext()
  if (!ctx) {
    redirect("/login")
  }
  if (ctx.role !== "admin") {
    redirect("/dashboard")
  }
  if (ctx.isAdmin2FAVerified) {
    redirect("/admin")
  }

  return (
    <AuthShell headerAction={<Cancel2FASignOutButton />}>
      <Verify2FAForm />
    </AuthShell>
  )
}
