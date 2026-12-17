"use client"

import * as React from "react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import {
  ChatCircleTextIcon,
  FilePlusIcon,
  HouseIcon,
  ListIcon,
  SquaresFourIcon,
  UserCircleIcon,
} from "@phosphor-icons/react"
import { cn } from "cn"
import { toast } from "sonner"

import { UniConnectMark } from "@/components/portal/brand-mark"
import { PortalHelpSheet } from "@/components/portal/portal-help-sheet"
import { RoleAssistantDrawer } from "@/components/portal/role-assistant-drawer"
import { ThemeToggle } from "@/components/portal/theme-toggle"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import type { ChatScopeRole, Profile } from "@/lib/types"

const PUBLIC_NAV = [
  { href: "/", label: "Home" },
  { href: "/#services", label: "Services" },
  { href: "/#campus-notices", label: "Notices" },
]

const STUDENT_NAV = [
  { href: "/", label: "Home" },
  { href: "/dashboard", label: "My Requests" },
  { href: "/requests/new", label: "New Request" },
  { href: "/profile", label: "Profile" },
]

function isNavActive(href: string, pathname: string): boolean {
  if (href === "/") return pathname === "/"
  if (href.startsWith("/#")) return false
  if (href === "/dashboard") {
    return (
      pathname === "/dashboard" ||
      (pathname.startsWith("/requests/") && pathname !== "/requests/new")
    )
  }
  return pathname === href || pathname.startsWith(`${href}/`)
}

export function SiteHeader({
  profile = null,
  isAdmin2FAVerified = false,
  chatScopeRole,
}: {
  profile?: Profile | null
  isAdmin2FAVerified?: boolean
  chatScopeRole: ChatScopeRole
}) {
  const pathname = usePathname()
  const router = useRouter()
  const [signingOut, setSigningOut] = React.useState(false)

  const navLinks = React.useMemo(() => {
    if (!profile) return PUBLIC_NAV
    const base = [...STUDENT_NAV]
    if (profile.role === "admin") {
      base.push({
        href: isAdmin2FAVerified ? "/admin" : "/verify-2fa",
        label: isAdmin2FAVerified ? "Admin Panel" : "Verify 2FA",
      })
    }
    return base
  }, [profile, isAdmin2FAVerified])

  const initials = profile?.full_name
    ? profile.full_name
        .split(" ")
        .slice(0, 2)
        .map((p) => p[0])
        .join("")
        .toUpperCase()
    : "UC"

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
    <>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-primary-foreground focus:shadow-md focus:outline-none focus:ring-2 focus:ring-ring"
      >
        Skip to main content
      </a>

      <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur-xs print:hidden">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-2 px-4 sm:h-16 sm:px-6 xl:gap-4 xl:px-8 [@media(max-height:500px)]:h-12">
          <Link
            href="/"
            className="flex min-h-11 shrink-0 items-center gap-2.5 focus-visible:outline-2 focus-visible:outline-ring"
          >
            <UniConnectMark />
            <span className="hidden flex-col leading-tight sm:flex">
              <span className="text-sm font-bold tracking-tight whitespace-nowrap text-primary">
                UniConnect
              </span>
              <span className="hidden text-xs text-muted-foreground xl:block">
                UTHM Student Services Portal
              </span>
            </span>
          </Link>

          <nav aria-label="Main Navigation" className="hidden items-center gap-0.5 md:flex xl:gap-1">
            {navLinks.map((link) => {
              const active = isNavActive(link.href, pathname)
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "px-2 py-2 text-xs font-medium whitespace-nowrap transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-2 focus-visible:outline-ring lg:px-2.5 lg:text-sm xl:px-3",
                    active
                      ? "border-b-2 border-secondary font-semibold text-primary"
                      : "text-foreground/80"
                  )}
                >
                  {link.label}
                </Link>
              )
            })}
          </nav>

          <div className="flex shrink-0 items-center gap-1.5 xl:gap-2">
            <PortalHelpSheet />
            <ThemeToggle />

            {!profile && (
              <DropdownMenu>
                <DropdownMenuTrigger
                  render={
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="size-11 cursor-pointer md:hidden"
                      aria-label="Open navigation menu"
                    />
                  }
                >
                  <ListIcon className="size-5" aria-hidden="true" />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  <DropdownMenuGroup>
                    <DropdownMenuLabel>Portal Navigation</DropdownMenuLabel>
                    <DropdownMenuItem render={<Link href="/#services" />}>
                      Online Services
                    </DropdownMenuItem>
                    <DropdownMenuItem render={<Link href="/#campus-notices" />}>
                      Campus Notices
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={openAssist}>
                      UniConnect Support Desk
                    </DropdownMenuItem>
                  </DropdownMenuGroup>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem render={<Link href="/register" />}>
                    Create Student Account
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}

            {profile ? (
              <DropdownMenu>
                <DropdownMenuTrigger
                  render={
                    <Button
                      variant="outline"
                      className="min-h-11 min-w-11 cursor-pointer gap-2 px-2.5 text-xs font-medium md:h-9 md:min-h-0 md:min-w-0 md:text-sm"
                    />
                  }
                >
                  <Avatar className="size-6">
                    <AvatarFallback className="bg-primary text-xs font-semibold text-primary-foreground">
                      {initials}
                    </AvatarFallback>
                  </Avatar>
                  <span className="hidden max-w-20 truncate lg:inline lg:max-w-28">
                    {profile.full_name.split(" ")[0]}
                  </span>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  <DropdownMenuGroup>
                    <DropdownMenuLabel className="font-normal">
                      <div className="flex flex-col gap-0.5">
                        <span className="text-sm font-semibold text-foreground">
                          {profile.full_name}
                        </span>
                        <span className="font-mono text-xs text-muted-foreground">
                          {profile.matric_no ?? "STAFF"} · {profile.role.toUpperCase()}
                        </span>
                      </div>
                    </DropdownMenuLabel>
                  </DropdownMenuGroup>
                  <DropdownMenuSeparator />
                  {profile.role === "admin" && !isAdmin2FAVerified && (
                    <DropdownMenuItem render={<Link href="/verify-2fa" />}>
                      Verify Staff 2FA
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuItem render={<Link href="/dashboard" />}>
                    My Service Requests
                  </DropdownMenuItem>
                  <DropdownMenuItem render={<Link href="/requests/new" />}>
                    Submit New Request
                  </DropdownMenuItem>
                  <DropdownMenuItem render={<Link href="/profile" />}>
                    Account Profile
                  </DropdownMenuItem>
                  {profile.role === "admin" && isAdmin2FAVerified && (
                    <DropdownMenuItem render={<Link href="/admin" />}>
                      Staff Admin Console
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    variant="destructive"
                    disabled={signingOut}
                    onClick={() => void handleLogout()}
                  >
                    {signingOut ? "Signing out..." : "Sign Out"}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <div className="flex items-center gap-1.5">
                <Button
                  variant="ghost"
                  size="sm"
                  className="hidden h-9 px-3 text-sm lg:inline-flex"
                  render={<Link href="/register" />}
                  nativeButton={false}
                >
                  Register
                </Button>
                <Button
                  variant="default"
                  size="sm"
                  className="min-h-11 px-3.5 text-xs font-medium md:h-9 md:min-h-0 md:text-sm"
                  render={<Link href="/login" />}
                  nativeButton={false}
                >
                  Sign In
                </Button>
              </div>
            )}
          </div>
        </div>
      </header>

      <nav
        aria-label="Mobile Bottom Navigation"
        className="fixed inset-x-0 bottom-0 z-40 grid h-auto min-h-14 grid-cols-5 border-t border-border bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xs md:hidden print:hidden"
      >
        <Link
          href="/"
          className={cn(
            "flex min-h-12 flex-col items-center justify-center gap-0.5 text-[11px] font-medium",
            pathname === "/"
              ? "font-semibold text-secondary dark:text-primary"
              : "text-muted-foreground"
          )}
        >
          <HouseIcon className="size-4.5" aria-hidden="true" />
          <span>Home</span>
        </Link>
        <Link
          href={profile ? "/dashboard" : "/login"}
          className={cn(
            "flex min-h-12 flex-col items-center justify-center gap-0.5 text-[11px] font-medium",
            isNavActive("/dashboard", pathname)
              ? "font-semibold text-secondary dark:text-primary"
              : "text-muted-foreground"
          )}
        >
          <SquaresFourIcon className="size-4.5" aria-hidden="true" />
          <span>Requests</span>
        </Link>
        <Link
          href={profile ? "/requests/new" : "/login"}
          className={cn(
            "flex min-h-12 flex-col items-center justify-center gap-0.5 text-[11px] font-medium",
            pathname === "/requests/new"
              ? "font-semibold text-secondary dark:text-primary"
              : "text-muted-foreground"
          )}
        >
          <FilePlusIcon className="size-4.5" aria-hidden="true" />
          <span>New</span>
        </Link>
        <Link
          href={profile ? "/profile" : "/register"}
          className={cn(
            "flex min-h-12 flex-col items-center justify-center gap-0.5 text-[11px] font-medium",
            pathname === "/profile"
              ? "font-semibold text-secondary dark:text-primary"
              : "text-muted-foreground"
          )}
        >
          <UserCircleIcon className="size-4.5" aria-hidden="true" />
          <span>{profile ? "Profile" : "Register"}</span>
        </Link>
        <button
          type="button"
          onClick={openAssist}
          className="flex min-h-12 cursor-pointer flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-muted-foreground hover:text-primary"
        >
          <ChatCircleTextIcon className="size-4.5" aria-hidden="true" />
          <span>Support</span>
        </button>
      </nav>

      <RoleAssistantDrawer scopeRole={chatScopeRole} />
    </>
  )
}
