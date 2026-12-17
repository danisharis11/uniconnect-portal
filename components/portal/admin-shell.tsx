"use client"

import * as React from "react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { ChatCircleTextIcon } from "@phosphor-icons/react"
import { toast } from "sonner"

import { UniConnectMark } from "@/components/portal/brand-mark"
import { PortalHelpSheet } from "@/components/portal/portal-help-sheet"
import { RoleAssistantDrawer } from "@/components/portal/role-assistant-drawer"
import { StatusBadge } from "@/components/portal/status-badge"
import { ThemeToggle } from "@/components/portal/theme-toggle"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar"
import type { Profile } from "@/lib/types"

const ADMIN_ITEMS = [
  { href: "/admin", label: "Staff Ticket Queue" },
  { href: "/admin/notices", label: "Campus Notices" },
  { href: "/admin/students", label: "Student Directory" },
  { href: "/admin/audit", label: "Audit Logs & Triage" },
]

function AdminSidebarInner({
  profile,
  isAdmin2FAVerified,
  signingOut,
  onLogout,
  onOpenAssist,
}: {
  profile: Profile
  isAdmin2FAVerified: boolean
  signingOut: boolean
  onLogout: () => void
  onOpenAssist: () => void
}) {
  const pathname = usePathname()
  const { setOpenMobile } = useSidebar()

  function handleOpenSupportFromSidebar() {
    setOpenMobile(false)
    onOpenAssist()
  }

  return (
    <Sidebar className="border-r border-sidebar-border bg-sidebar text-sidebar-foreground print:hidden">
      <SidebarHeader className="border-b border-sidebar-border px-4 py-4">
        <Link href="/admin" className="flex min-h-11 items-center gap-2.5">
          <UniConnectMark variant="inverted" size="sm" />
          <div className="leading-tight">
            <p className="text-sm font-bold text-white">Admin Panel</p>
            <p className="text-xs text-[#64B5F6]">UniConnect Portal</p>
          </div>
        </Link>
      </SidebarHeader>

      <SidebarContent className="px-2 py-3">
        <SidebarGroup>
          <SidebarGroupLabel className="text-xs tracking-wider text-white/70 uppercase">
            Portal Management
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {ADMIN_ITEMS.map((item) => {
                const active =
                  item.href === "/admin"
                    ? pathname === "/admin"
                    : pathname.startsWith(item.href)
                return (
                  <SidebarMenuItem key={item.href}>
                    <SidebarMenuButton
                      isActive={active}
                      className="min-h-11 text-sm font-medium text-white/90 hover:bg-sidebar-accent hover:text-white data-active:bg-sidebar-primary data-active:text-white md:min-h-10"
                      render={<Link href={item.href} onClick={() => setOpenMobile(false)} />}
                    >
                      <span>{item.label}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                )
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup className="mt-4">
          <SidebarGroupLabel className="text-xs tracking-wider text-white/70 uppercase">
            Shortcuts
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton
                  className="min-h-11 cursor-pointer text-xs text-white/85 hover:bg-sidebar-accent hover:text-white md:min-h-9"
                  onClick={handleOpenSupportFromSidebar}
                >
                  <ChatCircleTextIcon className="size-4 shrink-0 text-[#64B5F6]" aria-hidden="true" />
                  <span>Staff Support Desk</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
              <SidebarMenuItem>
                <SidebarMenuButton
                  className="min-h-11 text-xs text-white/85 hover:bg-sidebar-accent hover:text-white md:min-h-9"
                  render={<Link href="/" onClick={() => setOpenMobile(false)} />}
                >
                  <span>View Public Portal</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
              <SidebarMenuItem>
                <SidebarMenuButton
                  isActive={pathname === "/profile"}
                  className="min-h-11 text-xs text-white/85 hover:bg-sidebar-accent hover:text-white data-active:bg-sidebar-primary data-active:text-white md:min-h-9"
                  render={<Link href="/profile" onClick={() => setOpenMobile(false)} />}
                >
                  <span>Account Profile</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="border-t border-sidebar-border p-4">
        <div className="space-y-3">
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-white">{profile.full_name}</p>
            <p className="truncate font-mono text-xs text-[#64B5F6]">
              {profile.matric_no ?? "STAFF"} · ADMIN{isAdmin2FAVerified ? " · 2FA" : ""}
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={signingOut}
            onClick={onLogout}
            className="min-h-11 w-full cursor-pointer border-white/25 bg-transparent text-xs text-white hover:bg-white/10 hover:text-white md:min-h-9"
          >
            {signingOut ? "Signing out..." : "Sign Out"}
          </Button>
        </div>
      </SidebarFooter>
    </Sidebar>
  )
}

export function AdminShell({
  profile,
  isAdmin2FAVerified,
  children,
}: {
  profile: Profile
  isAdmin2FAVerified: boolean
  children: React.ReactNode
}) {
  const router = useRouter()
  const [signingOut, setSigningOut] = React.useState(false)

  function openAssist() {
    window.dispatchEvent(new Event("uc:open-assist"))
  }

  async function handleLogout() {
    if (signingOut) return
    setSigningOut(true)
    try {
      await fetch("/api/auth/logout", { method: "POST" })
      toast.success("Signed out safely")
      router.push("/login")
      router.refresh()
    } catch {
      toast.error("Unable to sign out right now")
    } finally {
      setSigningOut(false)
    }
  }

  return (
    <SidebarProvider>
      <AdminSidebarInner
        profile={profile}
        isAdmin2FAVerified={isAdmin2FAVerified}
        signingOut={signingOut}
        onLogout={() => void handleLogout()}
        onOpenAssist={openAssist}
      />

      <SidebarInset className="min-h-dvh min-w-0 bg-muted/35">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-primary-foreground focus:shadow-md focus:outline-none focus:ring-2 focus:ring-ring"
        >
          Skip to main content
        </a>

        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-2 border-b border-border bg-background px-3 sm:px-6 print:hidden">
          <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
            <SidebarTrigger className="size-11 shrink-0 cursor-pointer md:size-9" />
            <Separator orientation="vertical" className="h-5 shrink-0" />
            <span className="truncate text-xs font-semibold text-primary sm:text-sm">
              <span className="sm:hidden">UC Admin</span>
              <span className="hidden sm:inline">UniConnect | Staff Administration</span>
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-1 sm:gap-2">
            {isAdmin2FAVerified && (
              <StatusBadge tone="success" label="2FA Active" mono className="hidden sm:inline-flex" />
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={openAssist}
              aria-label="Open Staff Support Desk"
              className="min-h-11 min-w-11 cursor-pointer gap-1.5 px-2.5 text-xs font-medium text-primary md:h-9 md:min-h-0 md:min-w-0"
            >
              <ChatCircleTextIcon className="size-4 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">Support</span>
            </Button>
            <PortalHelpSheet />
            <ThemeToggle />
          </div>
        </header>

        <main
          id="main-content"
          tabIndex={-1}
          className="mx-auto w-full max-w-7xl flex-1 p-3 outline-none sm:p-6 lg:p-8"
        >
          {children}
        </main>

        <RoleAssistantDrawer scopeRole={isAdmin2FAVerified ? "admin" : "admin_unverified"} />
      </SidebarInset>
    </SidebarProvider>
  )
}
