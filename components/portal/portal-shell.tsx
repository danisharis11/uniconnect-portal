"use client"

import { AdminShell } from "@/components/portal/admin-shell"
import { SiteFooter } from "@/components/portal/site-footer"
import { SiteHeader } from "@/components/portal/site-header"
import type { Profile } from "@/lib/types"

interface PortalShellProps {
  profile: Profile
  isAdmin2FAVerified: boolean
  children: React.ReactNode
}

export function PortalShell({
  profile,
  isAdmin2FAVerified,
  children,
}: PortalShellProps) {
  if (profile.role === "admin" && isAdmin2FAVerified) {
    return (
      <AdminShell profile={profile} isAdmin2FAVerified={isAdmin2FAVerified}>
        {children}
      </AdminShell>
    )
  }

  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground">
      <SiteHeader
        profile={profile}
        isAdmin2FAVerified={isAdmin2FAVerified}
        chatScopeRole={profile.role === "admin" ? "admin_unverified" : "student"}
      />
      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto w-full max-w-7xl flex-1 px-4 py-4 outline-none sm:px-6 sm:py-8 lg:px-8"
      >
        {children}
      </main>
      <SiteFooter isSignedIn />
    </div>
  )
}
