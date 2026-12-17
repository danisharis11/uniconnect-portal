import Link from "next/link"

import { UniConnectMark } from "@/components/portal/brand-mark"

export function SiteFooter({ isSignedIn = false }: { isSignedIn?: boolean }) {
  return (
    <footer className="border-t border-border bg-[#102A43] pb-[calc(4.5rem+env(safe-area-inset-bottom))] text-white md:pb-0 print:hidden">
      <div className="mx-auto grid max-w-7xl grid-cols-2 gap-x-6 gap-y-5 px-4 py-6 sm:px-6 sm:py-10 md:grid-cols-4 md:gap-8 lg:px-8 lg:py-12">
        <div className="col-span-2 space-y-1.5 sm:space-y-3 md:col-span-2">
          <div className="flex items-center gap-2">
            <UniConnectMark variant="inverted" size="sm" />
            <span className="text-sm font-bold tracking-tight text-white sm:text-base">
              UniConnect Student Portal
            </span>
          </div>
          <p className="max-w-md text-xs leading-relaxed text-white/80 sm:text-sm">
            Official student services request board, private supporting document portal, and staff
            verification platform for Universiti Tun Hussein Onn Malaysia (UTHM).
          </p>
          <p className="text-xs text-[#64B5F6]">
            Student Affairs Office, Level 1 · Parit Raja, Batu Pahat, Johor
          </p>
        </div>

        <div className="space-y-1.5 sm:space-y-2.5">
          <h2 className="text-xs font-semibold tracking-wider text-[#64B5F6] uppercase">
            Student Services
          </h2>
          <ul className="space-y-0.5 text-xs text-white/85 sm:space-y-1.5 sm:text-sm md:space-y-2">
            <li>
              <Link
                href="/#services"
                className="inline-flex min-h-11 items-center hover:text-[#64B5F6] hover:underline md:min-h-0"
              >
                Online Services Guide
              </Link>
            </li>
            <li>
              <Link
                href="/#campus-notices"
                className="inline-flex min-h-11 items-center hover:text-[#64B5F6] hover:underline md:min-h-0"
              >
                Campus Notices Board
              </Link>
            </li>
            <li>
              <Link
                href="/requests/new"
                className="inline-flex min-h-11 items-center hover:text-[#64B5F6] hover:underline md:min-h-0"
              >
                Submit Service Request
              </Link>
            </li>
            <li>
              <Link
                href="/dashboard"
                className="inline-flex min-h-11 items-center hover:text-[#64B5F6] hover:underline md:min-h-0"
              >
                Track My Requests
              </Link>
            </li>
          </ul>
        </div>

        <div className="space-y-1.5 sm:space-y-2.5">
          <h2 className="text-xs font-semibold tracking-wider text-[#64B5F6] uppercase">
            Account &amp; Access
          </h2>
          <ul className="space-y-0.5 text-xs text-white/85 sm:space-y-1.5 sm:text-sm md:space-y-2">
            <li>
              <Link
                href="/profile"
                className="inline-flex min-h-11 items-center hover:text-[#64B5F6] hover:underline md:min-h-0"
              >
                Account Profile &amp; Activity
              </Link>
            </li>
            {isSignedIn ? (
              <>
                <li>
                  <Link
                    href="/dashboard"
                    className="inline-flex min-h-11 items-center hover:text-[#64B5F6] hover:underline md:min-h-0"
                  >
                    My Dashboard
                  </Link>
                </li>
                <li>
                  <Link
                    href="/requests/new"
                    className="inline-flex min-h-11 items-center hover:text-[#64B5F6] hover:underline md:min-h-0"
                  >
                    New Service Request
                  </Link>
                </li>
              </>
            ) : (
              <>
                <li>
                  <Link
                    href="/login"
                    className="inline-flex min-h-11 items-center hover:text-[#64B5F6] hover:underline md:min-h-0"
                  >
                    Sign In
                  </Link>
                </li>
                <li>
                  <Link
                    href="/register"
                    className="inline-flex min-h-11 items-center hover:text-[#64B5F6] hover:underline md:min-h-0"
                  >
                    Create Student Account
                  </Link>
                </li>
              </>
            )}
          </ul>
        </div>
      </div>

      <div className="border-t border-white/15">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-1 px-4 py-3 text-xs text-white/75 sm:flex-row sm:gap-2 sm:px-6 sm:py-4 lg:px-8">
          <span>© {new Date().getFullYear()} UniConnect Student Services</span>
          <span>Universiti Tun Hussein Onn Malaysia (UTHM)</span>
        </div>
      </div>
    </footer>
  )
}
