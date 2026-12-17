import type { Metadata } from "next"
import { redirect } from "next/navigation"

import { AuthShell } from "@/components/portal/auth-shell"
import { RegisterForm } from "@/components/portal/register-form"
import { getAuthenticatedContext } from "@/lib/security/authz"

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: "Register Student Account",
}

export default async function RegisterPage() {
  const ctx = await getAuthenticatedContext()
  if (ctx) {
    if (ctx.role === "admin") {
      redirect(ctx.isAdmin2FAVerified ? "/admin" : "/verify-2fa")
    }
    redirect("/dashboard")
  }

  return (
    <AuthShell backHref="/" backLabel="Back to Portal">
      <RegisterForm />
    </AuthShell>
  )
}
