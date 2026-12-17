"use client"

import Link from "next/link"
import { ArrowRightIcon } from "@phosphor-icons/react"

import { Hero3DBackdrop } from "@/components/portal/hero-3d-backdrop"
import { TiltCard } from "@/components/portal/tilt-card"
import { Button } from "@/components/ui/button"
import type { PublicNotice } from "@/lib/types"

const NOTICE_QUICK_FILTERS = [
  { label: "All Notices", category: "All" },
  { label: "Welfare", category: "Welfare" },
  { label: "Security", category: "Security" },
  { label: "Academic", category: "Academic" },
]

function formatShortDate(iso: string): string {
  return new Intl.DateTimeFormat("en-MY", {
    day: "2-digit",
    month: "short",
  }).format(new Date(iso))
}

export function HeroSecurityVault3D({
  actionHref = "/login",
  signedInRole = null,
  notices = [],
}: {
  actionHref?: string
  signedInRole?: "student" | "admin" | null
  notices?: PublicNotice[]
}) {
  const isSignedIn = Boolean(signedInRole)
  const primaryLabel =
    signedInRole === "admin"
      ? "Open Staff Queue"
      : signedInRole === "student"
        ? "Open Dashboard"
        : "Sign In to Portal"

  const featuredNotices = notices.slice(0, 3)

  function handleNoticeJump(category: string) {
    window.dispatchEvent(new CustomEvent("uc:filter-notice", { detail: category }))
    const el = document.getElementById("campus-notices")
    if (el) {
      el.scrollIntoView({ behavior: "smooth" })
    }
  }

  return (
    <section className="relative overflow-hidden border-b border-border bg-[#0B1929] text-white">
      <Hero3DBackdrop />

      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-linear-to-r from-[#0B1929]/92 via-[#102A43]/78 to-[#102A43]/38"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-linear-to-t from-[#071322]/45 via-transparent to-transparent"
      />

      <div className="pointer-events-none relative z-10 mx-auto grid max-w-7xl items-center gap-6 px-4 py-6 sm:gap-8 sm:px-6 sm:py-10 lg:grid-cols-12 lg:gap-10 lg:px-8 lg:py-16">
        <div className="pointer-events-auto min-w-0 space-y-3.5 sm:space-y-5 lg:col-span-7 lg:space-y-6">
          <p className="text-xs font-semibold tracking-wide text-[#64B5F6]">
            Universiti Tun Hussein Onn Malaysia
          </p>

          <h1 className="text-2xl leading-tight font-bold tracking-tight text-white sm:text-4xl lg:text-5xl lg:leading-[1.12]">
            Student services across campus, all in one place.
          </h1>

          <p className="max-w-xl text-sm leading-relaxed text-white/85 sm:text-base">
            Submit medical leave certificates, welfare aid applications, academic appeals, and
            official verification requests online. Attach private supporting files and track officer
            reviews securely from your account.
          </p>

          <div className="flex flex-wrap items-center gap-2 py-0.5">
            <span className="w-full text-xs text-[#64B5F6] sm:w-auto">Quick filters:</span>
            {NOTICE_QUICK_FILTERS.map((filter) => (
              <button
                key={filter.category}
                type="button"
                onClick={() => handleNoticeJump(filter.category)}
                className="inline-flex min-h-11 shrink-0 cursor-pointer items-center rounded-full border border-white/25 bg-white/5 px-3.5 py-1.5 text-xs font-medium whitespace-nowrap text-white backdrop-blur-xs transition-colors hover:border-[#64B5F6] hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#64B5F6] md:min-h-8 md:px-3"
              >
                {filter.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-2 pt-0.5 sm:flex sm:flex-wrap sm:items-center sm:gap-3 sm:pt-1">
            <Button
              variant="secondary"
              size="lg"
              className="h-11 px-4 text-xs font-semibold shadow-md shadow-[#1976D2]/30 sm:px-5 sm:text-sm"
              render={<Link href={actionHref} />}
              nativeButton={false}
            >
              {primaryLabel}
            </Button>
            {!isSignedIn ? (
              <Button
                variant="outline"
                size="lg"
                className="h-11 border-white/30 bg-white/5 px-4 text-xs font-medium text-white backdrop-blur-xs hover:bg-white/15 hover:text-white sm:px-5 sm:text-sm dark:border-white/30 dark:bg-white/5 dark:text-white dark:hover:bg-white/15"
                render={<Link href="/register" />}
                nativeButton={false}
              >
                Register Account
              </Button>
            ) : (
              <Button
                variant="outline"
                size="lg"
                className="h-11 border-white/30 bg-white/5 px-4 text-xs font-medium text-white backdrop-blur-xs hover:bg-white/15 hover:text-white sm:px-5 sm:text-sm dark:border-white/30 dark:bg-white/5 dark:text-white dark:hover:bg-white/15"
                render={<a href="#campus-notices" />}
                nativeButton={false}
              >
                Campus Notices
              </Button>
            )}
          </div>
        </div>

        <div className="min-w-0 lg:col-span-5">
          <div className="pointer-events-auto relative mx-auto max-w-md lg:max-w-none">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -inset-4 -z-10 rounded-2xl bg-[#1976D2]/20 blur-2xl"
            />

            <div className="mb-3 flex items-center justify-between text-xs">
              <span className="text-xs font-semibold tracking-wide text-[#64B5F6]">
                Latest Campus Bulletins
              </span>
              <span className="font-mono text-white/80 tabular-nums">
                {notices.length} active {notices.length === 1 ? "notice" : "notices"}
              </span>
            </div>

            <TiltCard maxDeg={3} glareOpacity={0.11} className="rounded-lg">
              <div className="relative overflow-hidden rounded-lg border border-white/20 bg-[#0B1929]/95 shadow-2xl shadow-black/55 ring-1 ring-[#64B5F6]/20 transition-all duration-200 hover:border-[#64B5F6] hover:ring-[#64B5F6]/40">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-0 h-px bg-linear-to-r from-transparent via-[#64B5F6]/60 to-transparent"
                />

                <div className="divide-y divide-white/10 p-4 sm:p-5">
                  {featuredNotices.map((notice) => (
                    <div
                      key={notice.id}
                      className="space-y-1 py-3 first:pt-0 last:pb-0"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded-sm border border-[#64B5F6]/35 bg-[#102A43]/90 px-2 py-0.5 text-xs font-semibold text-[#64B5F6]">
                          {notice.category}
                        </span>
                        <time
                          dateTime={notice.published_at}
                          className="font-mono text-xs text-white/75 tabular-nums"
                        >
                          {formatShortDate(notice.published_at)}
                        </time>
                      </div>
                      <p className="line-clamp-1 text-sm font-semibold text-white">
                        {notice.title}
                      </p>
                      <p className="line-clamp-2 text-xs leading-relaxed text-white/75">
                        {notice.summary}
                      </p>
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/15 bg-[#102A43]/70 px-4 py-2.5 text-xs sm:px-5 sm:py-3">
                  <span className="font-mono text-xs text-white/80">
                    Mon–Fri · 8:30 AM – 4:30 PM
                  </span>
                  <a
                    href="#campus-notices"
                    className="inline-flex min-h-11 items-center gap-1 font-semibold text-[#64B5F6] hover:underline md:min-h-0"
                  >
                    <span>View all notices</span>
                    <ArrowRightIcon className="size-3.5" aria-hidden="true" />
                  </a>
                </div>
              </div>
            </TiltCard>
          </div>
        </div>
      </div>
    </section>
  )
}
