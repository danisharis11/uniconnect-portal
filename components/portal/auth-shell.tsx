import Link from "next/link"
import { ArrowLeftIcon } from "@phosphor-icons/react/dist/ssr"

import { UniConnectMark } from "@/components/portal/brand-mark"
import { PortalHelpSheet } from "@/components/portal/portal-help-sheet"
import { ThemeToggle } from "@/components/portal/theme-toggle"
import { Button } from "@/components/ui/button"

export function AuthShell({
  backHref = "/",
  backLabel = "Back to Portal",
  headerAction,
  children,
}: {
  backHref?: string
  backLabel?: string
  headerAction?: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <div className="relative flex min-h-dvh flex-col overflow-x-clip bg-muted/65 dark:bg-[#071322]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-primary-foreground focus:shadow-md focus:outline-none focus:ring-2 focus:ring-ring"
      >
        Skip to main content
      </a>

      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 opacity-65 dark:opacity-55"
        style={{
          backgroundImage:
            "linear-gradient(to right, rgba(25, 118, 210, 0.065) 1px, transparent 1px), linear-gradient(to bottom, rgba(25, 118, 210, 0.065) 1px, transparent 1px)",
          backgroundSize: "48px 48px",
          maskImage:
            "radial-gradient(ellipse 75% 70% at 50% 42%, #000 20%, rgba(0,0,0,0.35) 60%, transparent 95%)",
          WebkitMaskImage:
            "radial-gradient(ellipse 75% 70% at 50% 42%, #000 20%, rgba(0,0,0,0.35) 60%, transparent 95%)",
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed top-1/3 left-1/2 z-0 h-128 w-152 -translate-x-1/2 -translate-y-1/2 rounded-full blur-3xl"
        style={{
          background:
            "radial-gradient(circle, rgba(25, 118, 210, 0.14) 0%, rgba(100, 181, 246, 0.08) 48%, transparent 74%)",
        }}
      />

      <header className="relative z-10 border-b border-border bg-background/95 backdrop-blur-xs">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-2 px-4 sm:h-16 sm:px-6 [@media(max-height:500px)]:h-12">
          <Link href="/" className="flex min-h-11 min-w-0 items-center gap-2 sm:gap-2.5">
            <UniConnectMark />
            <span className="hidden truncate text-sm font-bold text-primary sm:inline">
              UniConnect Student Portal
            </span>
          </Link>
          <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
            <PortalHelpSheet />
            <ThemeToggle />
            {headerAction ?? (
              <Button
                variant="ghost"
                size="sm"
                className="min-h-11 shrink-0 gap-1 px-2.5 text-xs text-primary sm:gap-1.5 sm:px-3 sm:text-sm md:h-9 md:min-h-0"
                render={<Link href={backHref} />}
                nativeButton={false}
              >
                <ArrowLeftIcon className="size-4" aria-hidden="true" />
                <span>{backLabel}</span>
              </Button>
            )}
          </div>
        </div>
      </header>

      <main
        id="main-content"
        tabIndex={-1}
        className="relative z-10 flex flex-1 items-center justify-center px-3.5 py-5 outline-none sm:px-4 sm:py-10"
      >
        {children}
      </main>
    </div>
  )
}
