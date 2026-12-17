"use client"

import * as React from "react"
import Link from "next/link"
import { ArrowRightIcon, PaperclipIcon, XIcon } from "@phosphor-icons/react"
import { cn } from "cn"

import { AnimatedCounter } from "@/components/portal/motion-reveal"
import { RequestStatusBadge, StatusBadge } from "@/components/portal/status-badge"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group"
import { Item, ItemContent, ItemDescription, ItemGroup, ItemTitle } from "@/components/ui/item"
import { Spinner } from "@/components/ui/spinner"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import type { Profile, PublicNotice, RequestCategory, ServiceRequest } from "@/lib/types"

const QUICK_REQUEST_SHORTCUTS: Array<{
  category: RequestCategory
  label: string
  hint: string
  sla: string
}> = [
  {
    category: "Medical Leave",
    label: "Medical Leave (MC)",
    hint: "Upload clinic medical certificate slip",
    sla: "3 days",
  },
  {
    category: "Welfare Aid",
    label: "Welfare Aid",
    hint: "Financial & emergency student relief",
    sla: "5 days",
  },
  {
    category: "Academic Appeal",
    label: "Academic Appeal",
    hint: "Exam, grade review, or deferment",
    sla: "5 days",
  },
  {
    category: "Document Verification",
    label: "Verification Letter",
    hint: "Student status & hostel confirmation",
    sla: "3 days",
  },
  {
    category: "IT Account",
    label: "IT & Portal Account",
    hint: "Campus login, email, or access help",
    sla: "1–2 days",
  },
]

type StatusFilter = "all" | "active" | "approved" | "rejected"

function formatShortDate(iso: string): string {
  return new Intl.DateTimeFormat("en-MY", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(iso))
}

export function StudentDashboardClient({
  initialRequests,
  notices = [],
  profile,
}: {
  initialRequests: ServiceRequest[]
  notices?: PublicNotice[]
  profile: Profile
}) {
  const [requests, setRequests] = React.useState<ServiceRequest[]>(initialRequests)
  const [statusFilter, setStatusFilter] = React.useState<StatusFilter>("all")
  const [query, setQuery] = React.useState("")
  const [activeSearch, setActiveSearch] = React.useState<string | null>(null)
  const [searchError, setSearchError] = React.useState<string | null>(null)
  const [searching, setSearching] = React.useState(false)

  const totalCount = initialRequests.length
  const activeCount = initialRequests.filter(
    (r) => r.status === "Submitted" || r.status === "Under Review"
  ).length
  const approvedCount = initialRequests.filter((r) => r.status === "Approved").length
  const rejectedCount = initialRequests.filter((r) => r.status === "Rejected").length

  const visibleRequests = React.useMemo(() => {
    if (statusFilter === "active") {
      return requests.filter((r) => r.status === "Submitted" || r.status === "Under Review")
    }
    if (statusFilter === "approved") {
      return requests.filter((r) => r.status === "Approved")
    }
    if (statusFilter === "rejected") {
      return requests.filter((r) => r.status === "Rejected")
    }
    return requests
  }, [requests, statusFilter])

  const initials = profile.full_name
    .split(" ")
    .slice(0, 2)
    .map((s) => s[0])
    .join("")
    .toUpperCase()

  async function handleSearch(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setSearchError(null)
    const trimmed = query.trim()

    if (!trimmed) {
      setRequests(initialRequests)
      setActiveSearch(null)
      return
    }

    setSearching(true)
    try {
      const res = await fetch(`/api/requests/search?q=${encodeURIComponent(trimmed)}`)
      const data = await res.json()
      if (!res.ok) {
        setSearchError(data.error ?? "Invalid search query")
        return
      }
      setRequests(data.requests ?? [])
      setActiveSearch(trimmed)
      setStatusFilter("all")
    } catch {
      setSearchError("Unable to reach search endpoint.")
    } finally {
      setSearching(false)
    }
  }

  function resetAllFilters() {
    setQuery("")
    setActiveSearch(null)
    setSearchError(null)
    setStatusFilter("all")
    setRequests(initialRequests)
  }

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* UTHM Student Profile Banner */}
      <div className="flex flex-col justify-between gap-3 rounded-lg border border-border bg-muted/60 p-3.5 sm:flex-row sm:items-center sm:gap-4 sm:p-5">
        <div className="flex min-w-0 items-center gap-3 sm:gap-4">
          <Avatar className="size-10 shrink-0 sm:size-12">
            <AvatarFallback className="bg-primary text-sm font-bold text-primary-foreground">
              {initials}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-lg font-bold text-primary sm:text-xl">
              {profile.full_name}
            </h1>
            <p className="font-mono text-xs wrap-anywhere text-muted-foreground">
              {profile.matric_no ?? "STUDENT"}
              {profile.programme ? ` · ${profile.programme}` : ""} · {profile.email}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge tone="success" label="Verified Account" />
          <Button
            size="sm"
            className="min-h-11 px-4 text-xs font-semibold md:h-10 md:min-h-0 sm:text-sm"
            render={<Link href="/requests/new" />}
            nativeButton={false}
          >
            + New Service Request
          </Button>
        </div>
      </div>

      {/* 3 Strict Icon Diet KPI Summary Cards (passive summaries; status filtering lives in the Ice-Blue Well below) */}
      <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
        <Card className="h-full gap-1 bg-card [--card-spacing:--spacing(3)] sm:gap-(--card-spacing) sm:[--card-spacing:--spacing(4)]">
          <CardHeader className="pb-1">
            <CardDescription className="text-xs font-medium">Active Tickets</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="font-mono text-2xl font-bold text-primary tabular-nums sm:text-3xl">
              <AnimatedCounter value={activeCount} />
            </p>
          </CardContent>
        </Card>

        <Card className="h-full gap-1 bg-card [--card-spacing:--spacing(3)] sm:gap-(--card-spacing) sm:[--card-spacing:--spacing(4)]">
          <CardHeader className="pb-1">
            <CardDescription className="text-xs font-medium">Approved</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="font-mono text-2xl font-bold text-success tabular-nums sm:text-3xl">
              <AnimatedCounter value={approvedCount} />
            </p>
          </CardContent>
        </Card>

        <Card className="h-full gap-1 bg-card [--card-spacing:--spacing(3)] sm:gap-(--card-spacing) sm:[--card-spacing:--spacing(4)]">
          <CardHeader className="pb-1">
            <CardDescription className="text-xs font-medium">Total Submitted</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="font-mono text-2xl font-bold text-secondary tabular-nums sm:text-3xl dark:text-primary">
              <AnimatedCounter value={totalCount} />
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Ice-Blue Filter Well + Requests Table */}
      <section className="space-y-3 sm:space-y-4">
        <div className="rounded-lg border border-border bg-muted p-3 sm:p-4">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <form onSubmit={handleSearch} role="search" className="w-full md:max-w-lg">
              <InputGroup className="h-11 bg-background md:h-10">
                <InputGroupInput
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search ref ID or keyword..."
                  aria-label="Search your service requests"
                  aria-invalid={Boolean(searchError)}
                  className="text-base placeholder:text-[13px] sm:placeholder:text-sm md:text-sm"
                />
                <InputGroupAddon align="inline-end" className="gap-1 py-0 pr-1">
                  {query && (
                    <InputGroupButton
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      onClick={resetAllFilters}
                      aria-label="Clear search"
                      className="size-9 cursor-pointer md:size-8"
                    >
                      <XIcon className="size-4" aria-hidden="true" />
                    </InputGroupButton>
                  )}
                  <InputGroupButton
                    type="submit"
                    variant="default"
                    size="sm"
                    disabled={searching}
                    className="h-9 cursor-pointer px-3.5 text-xs font-semibold md:h-8 md:px-3"
                  >
                    {searching ? <Spinner className="size-3.5" /> : "Search"}
                  </InputGroupButton>
                </InputGroupAddon>
              </InputGroup>
            </form>

            <div
              className="flex flex-wrap items-center gap-1.5"
              role="group"
              aria-label="Filter service requests by status"
            >
              {(
                [
                  { key: "all", label: "All", count: totalCount },
                  { key: "active", label: "Active", count: activeCount },
                  { key: "approved", label: "Approved", count: approvedCount },
                  { key: "rejected", label: "Rejected", count: rejectedCount },
                ] as const
              ).map((chip) => {
                const active = statusFilter === chip.key
                return (
                  <Button
                    key={chip.key}
                    type="button"
                    size="sm"
                    variant={active ? "default" : "outline"}
                    aria-pressed={active}
                    onClick={() => setStatusFilter(chip.key)}
                    className={
                      active
                        ? "min-h-11 cursor-pointer gap-1.5 px-3 text-xs font-semibold md:h-8 md:min-h-0"
                        : "min-h-11 cursor-pointer gap-1.5 bg-background px-3 text-xs font-medium text-primary md:h-8 md:min-h-0"
                    }
                  >
                    <span>{chip.label}</span>
                    <span className="font-mono text-xs tabular-nums">{chip.count}</span>
                  </Button>
                )
              })}
            </div>
          </div>

          {(activeSearch || statusFilter !== "all") && !searchError && (
            <div
              aria-live="polite"
              className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2.5 text-xs text-muted-foreground"
            >
              <span>
                Showing <strong className="font-mono text-primary">{visibleRequests.length}</strong>{" "}
                request(s)
                {activeSearch && (
                  <>
                    {" "}
                    matching <span className="font-mono font-semibold text-primary">{activeSearch}</span>
                  </>
                )}
              </span>
              <Button
                type="button"
                variant="link"
                size="xs"
                onClick={resetAllFilters}
                className="min-h-11 cursor-pointer p-0 text-xs font-semibold text-primary md:min-h-0"
              >
                Reset filters
              </Button>
            </div>
          )}
        </div>

        {searchError && (
          <Alert variant="destructive">
            <AlertDescription className="text-xs">{searchError}</AlertDescription>
          </Alert>
        )}

        {visibleRequests.length === 0 ? (
          <Empty className="border border-border bg-card py-10 sm:py-14">
            <EmptyHeader>
              <EmptyTitle className="text-base font-semibold text-primary">
                {activeSearch || statusFilter !== "all"
                  ? "No matching service requests found"
                  : "You have not submitted any service requests yet"}
              </EmptyTitle>
              <EmptyDescription className="text-sm">
                {activeSearch || statusFilter !== "all"
                  ? "Try another keyword or clear your filters to view all requests on your account."
                  : "Submit a medical leave certificate, welfare aid application, or verification letter to get started."}
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              {activeSearch || statusFilter !== "all" ? (
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-11 px-4 text-xs font-medium md:h-10 md:min-h-0 sm:text-sm"
                  onClick={resetAllFilters}
                >
                  Reset Filters
                </Button>
              ) : (
                <Button
                  className="min-h-11 px-5 text-xs font-semibold md:h-10 md:min-h-0 sm:text-sm"
                  render={<Link href="/requests/new" />}
                  nativeButton={false}
                >
                  Submit Your First Request
                </Button>
              )}
            </EmptyContent>
          </Empty>
        ) : (
          <div
            aria-busy={searching}
            className={cn("transition-opacity duration-150", searching && "pointer-events-none opacity-55")}
          >
            {/* Mobile Item List */}
            <ItemGroup className="gap-2.5 md:hidden">
              {visibleRequests.map((item) => (
                <Item
                  key={item.id}
                  variant="outline"
                  className="bg-card p-3.5"
                  render={<Link href={`/requests/${item.id}`} />}
                >
                  <ItemContent className="min-w-0 gap-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-xs font-bold text-primary tabular-nums">
                        {item.reference_code}
                      </span>
                      <RequestStatusBadge status={item.status} />
                    </div>
                    <ItemTitle className="text-sm font-semibold text-primary">
                      {item.title}
                    </ItemTitle>
                    <ItemDescription className="flex flex-wrap items-center justify-between gap-2 font-mono text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-1 font-sans">
                        <span>{item.category}</span>
                        {item.attachment_name && (
                          <PaperclipIcon className="size-3.5 shrink-0" aria-hidden="true" />
                        )}
                      </span>
                      <time dateTime={item.created_at}>{formatShortDate(item.created_at)}</time>
                    </ItemDescription>
                  </ItemContent>
                </Item>
              ))}
            </ItemGroup>

            {/* Desktop Table */}
            <Card className="hidden overflow-hidden bg-card p-0 md:block">
              <CardContent className="p-0">
                <Table>
                  <TableHeader className="bg-muted">
                    <TableRow>
                      <TableHead className="h-10 pl-4 font-mono text-xs font-semibold text-primary">
                        Ref ID
                      </TableHead>
                      <TableHead className="h-10 text-xs font-semibold text-primary">
                        Request
                      </TableHead>
                      <TableHead className="h-10 text-xs font-semibold text-primary">
                        Category
                      </TableHead>
                      <TableHead className="h-10 text-xs font-semibold text-primary">
                        Status
                      </TableHead>
                      <TableHead className="h-10 text-xs font-semibold text-primary">
                        Submitted
                      </TableHead>
                      <TableHead className="h-10 pr-4 text-right text-xs font-semibold text-primary">
                        Action
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {visibleRequests.map((item) => (
                      <TableRow key={item.id}>
                        <TableCell className="pl-4 font-mono text-xs font-semibold text-primary tabular-nums">
                          <Link
                            href={`/requests/${item.id}`}
                            className="hover:text-secondary hover:underline"
                          >
                            {item.reference_code}
                          </Link>
                        </TableCell>
                        <TableCell className="max-w-xs">
                          <div className="flex items-center gap-2">
                            <Link
                              href={`/requests/${item.id}`}
                              className="truncate text-sm font-semibold text-primary hover:text-secondary hover:underline"
                            >
                              {item.title}
                            </Link>
                            {item.attachment_name && (
                              <>
                                <PaperclipIcon
                                  className="size-3.5 shrink-0 text-muted-foreground"
                                  aria-hidden="true"
                                />
                                <span className="sr-only">Has attached document</span>
                              </>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant="outline"
                            className="bg-muted text-xs text-accent-foreground"
                          >
                            {item.category}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <RequestStatusBadge status={item.status} />
                        </TableCell>
                        <TableCell className="font-mono text-xs text-muted-foreground tabular-nums">
                          <time dateTime={item.created_at}>{formatShortDate(item.created_at)}</time>
                        </TableCell>
                        <TableCell className="pr-4 text-right">
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-8 gap-1 px-3 text-xs font-medium text-primary"
                            render={<Link href={`/requests/${item.id}`} />}
                            nativeButton={false}
                          >
                            <span>View</span>
                            <ArrowRightIcon className="size-3.5" aria-hidden="true" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </div>
        )}
      </section>

      {/* Bottom 12-Col Split: Quick Service Shortcuts + Campus Notices (flat divide-y rows inside Cards) */}
      <div className="grid gap-4 sm:gap-6 lg:grid-cols-12">
        <Card className="min-w-0 bg-card lg:col-span-7">
          <CardHeader className="border-b border-border pb-3">
            <CardTitle className="text-base font-bold text-primary">
              <h2>Quick Requests</h2>
            </CardTitle>
            <CardDescription className="text-xs">
              Start a new service request pre-filled with the matching department category.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <ul className="divide-y divide-border">
              {QUICK_REQUEST_SHORTCUTS.map((shortcut) => (
                <li key={shortcut.category}>
                  <Link
                    href={`/requests/new?category=${encodeURIComponent(shortcut.category)}`}
                    className="group flex min-h-14 items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-muted/60"
                  >
                    <div className="min-w-0">
                      <span className="block text-sm font-semibold text-primary group-hover:text-secondary dark:group-hover:text-primary">
                        {shortcut.label}
                      </span>
                      <span className="block text-xs text-muted-foreground">{shortcut.hint}</span>
                    </div>
                    <span className="inline-flex shrink-0 items-center gap-1.5 font-mono text-xs font-medium text-muted-foreground">
                      <span>{shortcut.sla}</span>
                      <ArrowRightIcon className="size-3.5 text-primary" aria-hidden="true" />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>

        <Card className="min-w-0 bg-card lg:col-span-5">
          <CardHeader className="flex flex-row items-center justify-between gap-2 border-b border-border pb-3">
            <div>
              <CardTitle className="text-base font-bold text-primary">
                <h2>Campus Notices</h2>
              </CardTitle>
              <CardDescription className="text-xs">
                Latest Student Services announcements.
              </CardDescription>
            </div>
            <Link
              href="/#campus-notices"
              className="inline-flex min-h-11 items-center text-xs font-semibold text-primary hover:text-secondary hover:underline md:min-h-0"
            >
              View all
            </Link>
          </CardHeader>
          <CardContent className="p-0">
            {notices.length === 0 ? (
              <p className="px-4 py-6 text-center text-xs text-muted-foreground">
                No active campus announcements right now.
              </p>
            ) : (
              <ul className="divide-y divide-border">
                {notices.map((notice) => (
                  <li key={notice.id} className="space-y-1 px-4 py-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <Badge
                          variant="outline"
                          className="border-border bg-muted px-2 py-0.5 text-xs font-medium text-accent-foreground"
                        >
                          {notice.category}
                        </Badge>
                        {notice.is_pinned && (
                          <StatusBadge tone="success" label="Pinned" className="py-0.5 text-xs" />
                        )}
                      </div>
                      <time
                        dateTime={notice.published_at}
                        className="font-mono text-xs text-muted-foreground tabular-nums"
                      >
                        {formatShortDate(notice.published_at)}
                      </time>
                    </div>
                    <p className="text-sm font-semibold text-primary">{notice.title}</p>
                    <p className="line-clamp-2 text-xs text-muted-foreground">{notice.summary}</p>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
