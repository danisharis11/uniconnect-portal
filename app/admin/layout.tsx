import { redirect } from "next/navigation"

import { AdminShell } from "@/components/portal/admin-shell"
import { getAuthenticatedContext } from "@/lib/security/authz"

export const dynamic = "force-dynamic"

export default async function AdminLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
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

  return (
    <AdminShell profile={ctx.profile} isAdmin2FAVerified={ctx.isAdmin2FAVerified}>
      {children}
    </AdminShell>
  )
}
