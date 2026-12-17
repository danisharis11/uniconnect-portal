"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  ArrowSquareOutIcon,
  CaretLeftIcon,
  CaretRightIcon,
  ClockIcon,
  DownloadSimpleIcon,
  PaperclipIcon,
  XIcon,
} from "@phosphor-icons/react"
import { cn } from "cn"
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts"
import { toast } from "sonner"

import { AnimatedCounter } from "@/components/portal/motion-reveal"
import { RequestStatusBadge } from "@/components/portal/status-badge"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty"
import { Field, FieldError, FieldLabel } from "@/components/ui/field"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group"
import { Item, ItemContent, ItemDescription, ItemGroup, ItemTitle } from "@/components/ui/item"
import { Progress } from "@/components/ui/progress"
import { ScrollArea } from "@/components/ui/scroll-area"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { Spinner } from "@/components/ui/spinner"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Textarea } from "@/components/ui/textarea"
import type { RequestStatus, ServiceRequest } from "@/lib/types"
import { REQUEST_STATUSES } from "@/lib/validators/schemas"

const chartConfig: ChartConfig = {
  count: {
    label: "Tickets",
    color: "var(--chart-2)",
  },
}

const STATUS_ITEMS = Object.fromEntries(REQUEST_STATUSES.map((s) => [s, s]))

export function AdminConsoleClient({
  initialRequests,
  initialSearchQuery = "",
}: {
  initialRequests: ServiceRequest[]
  initialSearchQuery?: string
}) {
  const router = useRouter()
  const [requests, setRequests] = React.useState<ServiceRequest[]>(initialRequests)
  const [statusFilter, setStatusFilter] = React.useState<string>("ALL")
  const [searchQuery, setSearchQuery] = React.useState(initialSearchQuery)
  const [selected, setSelected] = React.useState<ServiceRequest | null>(null)
  const [nextStatus, setNextStatus] = React.useState<RequestStatus>("Under Review")
  const [staffNote, setStaffNote] = React.useState("")
  const [saving, setSaving] = React.useState(false)
  const [noteError, setNoteError] = React.useState<string | null>(null)
  const [downloading, setDownloading] = React.useState(false)
  const [lastSignedUrl, setLastSignedUrl] = React.useState<string | null>(null)
  const [signedSecondsLeft, setSignedSecondsLeft] = React.useState(0)
  const [signedExpired, setSignedExpired] = React.useState(false)

  const hasSignedLink = Boolean(lastSignedUrl)

  React.useEffect(() => {
    if (!hasSignedLink) return
    const timer = window.setInterval(() => {
      setSignedSecondsLeft((prev) => {
        if (prev <= 1) {
          setLastSignedUrl(null)
          setSignedExpired(true)
          return 0
        }
        return prev - 1
      })
    }, 1000)
    return () => window.clearInterval(timer)
  }, [hasSignedLink])

  const filtered = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return requests.filter((r) => {
      if (statusFilter !== "ALL" && r.status !== statusFilter) return false
      if (!q) return true
      const haystack = [
        r.reference_code,
        r.title,
        r.category,
        r.student?.full_name ?? "",
        r.student?.matric_no ?? "",
      ]
        .join(" ")
        .toLowerCase()
      return haystack.includes(q)
    })
  }, [requests, statusFilter, searchQuery])

  const selectedIndex = React.useMemo(() => {
    if (!selected) return -1
    return filtered.findIndex((item) => item.id === selected.id)
  }, [filtered, selected])

  function countForStatus(status: string): number {
    if (status === "ALL") return requests.length
    return requests.filter((r) => r.status === status).length
  }

  function openReview(item: ServiceRequest) {
    setSelected(item)
    setNextStatus(item.status)
    setStaffNote(item.staff_note ?? "")
    setNoteError(null)
    setLastSignedUrl(null)
    setSignedSecondsLeft(0)
    setSignedExpired(false)
  }

  function stepReview(delta: -1 | 1) {
    if (selectedIndex < 0) return
    const nextItem = filtered[selectedIndex + delta]
    if (nextItem) {
      openReview(nextItem)
    }
  }

  async function handleUpdate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!selected) return
    if (nextStatus === "Rejected" && staffNote.trim().length < 5) {
      setNoteError("Provide clear officer remarks (at least 5 characters) before rejecting a request.")
      return
    }
    setNoteError(null)
    setSaving(true)
    try {
      const res = await fetch(`/api/admin/requests/${selected.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus, staff_note: staffNote.trim() }),
      })
      const data = await res.json()
      if (!res.ok) {
        toast.error(data.error ?? "Unable to update request")
        return
      }
      setRequests((prev) =>
        prev.map((item) =>
          item.id === selected.id
            ? { ...item, status: nextStatus, staff_note: staffNote.trim() }
            : item
        )
      )
      toast.success(`Updated ${selected.reference_code} to ${nextStatus}`)
      setSelected(null)
      router.refresh()
    } catch {
      toast.error("Network error while saving update")
    } finally {
      setSaving(false)
    }
  }

  async function handleSignedDownload(requestId: string) {
    setDownloading(true)
    setSignedExpired(false)
    try {
      const res = await fetch(`/api/documents/${requestId}/signed-url`)
      const data = await res.json()
      if (!res.ok || !data.signedUrl) {
        toast.error(data.error ?? "Unable to generate signed link")
        return
      }
      setLastSignedUrl(data.signedUrl as string)
      setSignedSecondsLeft(60)
      toast.success("60-second signed link logged and opened")
      window.open(data.signedUrl, "_blank", "noopener,noreferrer")
    } catch {
      toast.error("Failed to fetch signed link")
    } finally {
      setDownloading(false)
    }
  }

  const summaryItems = [
    { key: "ALL", label: "Total Queue", count: requests.length, tone: "text-primary" },
    {
      key: "Submitted",
      label: "Submitted",
      count: countForStatus("Submitted"),
      tone: "text-secondary dark:text-primary",
    },
    {
      key: "Under Review",
      label: "Under Review",
      count: countForStatus("Under Review"),
      tone: "text-warning",
    },
    {
      key: "Approved",
      label: "Approved",
      count: countForStatus("Approved"),
      tone: "text-success",
    },
  ]

  const statusBreakdown = React.useMemo(() => {
    const total = Math.max(1, requests.length)
    return REQUEST_STATUSES.map((status) => {
      const count = requests.filter((r) => r.status === status).length
      return {
        status,
        count,
        pct: Math.round((count / total) * 100),
      }
    })
  }, [requests])

  const pendingActionCount =
    countForStatus("Submitted") + countForStatus("Under Review")

  const categoryBreakdown = React.useMemo(() => {
    const counts = new Map<string, number>()
    for (const r of requests) {
      counts.set(r.category, (counts.get(r.category) ?? 0) + 1)
    }
    return Array.from(counts.entries())
      .map(([category, count]) => ({
        category,
        count,
        pct: requests.length > 0 ? Math.round((count / requests.length) * 100) : 0,
      }))
      .sort((a, b) => b.count - a.count)
  }, [requests])

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center sm:gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-primary sm:text-2xl">
            Staff Ticket Queue
          </h1>
          <p className="text-xs text-muted-foreground sm:text-sm">
            Review student service applications, record officer decisions, and inspect private
            supporting documents.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            className="min-h-11 px-4 text-xs font-semibold md:h-10 md:min-h-0 sm:text-sm"
            render={<Link href="/admin/audit" />}
            nativeButton={false}
          >
            Audit Logs &amp; Triage
          </Button>
          <Button
            variant="outline"
            className="min-h-11 bg-background px-4 text-xs font-medium text-primary md:h-10 md:min-h-0 sm:text-sm"
            render={<Link href="/admin/notices" />}
            nativeButton={false}
          >
            Manage Notices
          </Button>
        </div>
      </div>

      {/* 4 Strict Icon Diet KPI Cards (passive summaries; status filtering lives in the Ice-Blue Well below) */}
      <div className="grid grid-cols-2 gap-2.5 sm:gap-4 lg:grid-cols-4">
        {summaryItems.map((item) => (
          <Card
            key={item.key}
            className="h-full gap-1 bg-card [--card-spacing:--spacing(3)] sm:gap-(--card-spacing) sm:[--card-spacing:--spacing(4)]"
          >
            <CardHeader className="pb-1">
              <CardDescription className="text-xs font-medium">{item.label}</CardDescription>
            </CardHeader>
            <CardContent>
              <p className={cn("font-mono text-2xl font-bold tabular-nums sm:text-3xl", item.tone)}>
                <AnimatedCounter value={item.count} />
              </p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* uthm-go Parity 2-Column Analytics: Recharts BarChart + Queue Status & Attention */}
      {categoryBreakdown.length > 0 && (
        <div className="grid gap-4 sm:gap-6 lg:grid-cols-12">
          <Card className="min-w-0 bg-card lg:col-span-7">
            <CardHeader>
              <CardTitle className="text-base font-bold text-primary">
                <h2>Tickets by Service Category</h2>
              </CardTitle>
              <CardDescription className="text-xs">
                Live volume distribution across active student request categories.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ChartContainer config={chartConfig} className="aspect-auto h-52 w-full sm:h-60">
                <BarChart data={categoryBreakdown} margin={{ top: 8, right: 8, left: 0, bottom: 8 }}>
                  <CartesianGrid vertical={false} strokeDasharray="3 3" />
                  <XAxis
                    dataKey="category"
                    tickLine={false}
                    axisLine={false}
                    fontSize={12}
                    tickFormatter={(v: string) => (v.length > 12 ? `${v.slice(0, 11)}…` : v)}
                  />
                  <YAxis width={32} allowDecimals={false} tickLine={false} axisLine={false} fontSize={12} />
                  <ChartTooltip content={<ChartTooltipContent />} />
                  <Bar dataKey="count" fill="var(--color-count)" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ChartContainer>
            </CardContent>
          </Card>

          <Card className="min-w-0 bg-card lg:col-span-5">
            <CardHeader className="border-b border-border pb-3">
              <CardTitle className="text-base font-bold text-primary">
                <h2>Queue Status &amp; Workload</h2>
              </CardTitle>
              <CardDescription className="text-xs">
                {pendingActionCount} pending review out of {requests.length} total tickets.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              <ul className="divide-y divide-border">
                {statusBreakdown.map((item) => (
                  <li key={item.status} className="space-y-1.5 px-4 py-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-primary sm:text-sm">
                        {item.status}
                      </span>
                      <span className="shrink-0 font-mono text-xs font-bold text-primary tabular-nums">
                        {item.count} ({item.pct}%)
                      </span>
                    </div>
                    <Progress value={item.count > 0 ? Math.max(6, item.pct) : 0} className="h-1.5" />
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Ice-Blue Filter Well */}
      <div className="rounded-lg border border-border bg-muted p-3 sm:p-4">
        <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-center">
          <div className="w-full lg:max-w-sm">
            <InputGroup className="h-11 bg-background md:h-10">
              <InputGroupInput
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter by ref ID, matric, student, or title..."
                aria-label="Filter staff ticket queue"
                className="text-base placeholder:text-[13px] sm:placeholder:text-sm md:text-sm"
              />
              {searchQuery && (
                <InputGroupAddon align="inline-end" className="py-0 pr-1">
                  <InputGroupButton
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => setSearchQuery("")}
                    aria-label="Clear queue search"
                    className="size-9 cursor-pointer md:size-8"
                  >
                    <XIcon className="size-4" aria-hidden="true" />
                  </InputGroupButton>
                </InputGroupAddon>
              )}
            </InputGroup>
          </div>

          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter tickets by status">
            {["ALL", ...REQUEST_STATUSES].map((status) => {
              const active = statusFilter === status
              return (
                <Button
                  key={status}
                  type="button"
                  variant={active ? "default" : "outline"}
                  size="sm"
                  aria-pressed={active}
                  className={
                    active
                      ? "min-h-11 cursor-pointer gap-1.5 px-3 text-xs font-semibold md:h-9 md:min-h-0"
                      : "min-h-11 cursor-pointer gap-1.5 bg-background px-3 text-xs font-medium text-primary md:h-9 md:min-h-0"
                  }
                  onClick={() => setStatusFilter(status)}
                >
                  <span>{status === "ALL" ? "All" : status}</span>
                  <span className="font-mono text-xs tabular-nums">
                    {countForStatus(status)}
                  </span>
                </Button>
              )
            })}
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <Empty className="border border-border bg-card py-10 sm:py-14">
          <EmptyHeader>
            <EmptyTitle className="text-base font-semibold text-primary">
              No matching tickets in the queue
            </EmptyTitle>
            <EmptyDescription className="text-sm">
              Adjust your search term or status filter to inspect other student requests.
            </EmptyDescription>
          </EmptyHeader>
          {(statusFilter !== "ALL" || searchQuery) && (
            <EmptyContent>
              <Button
                type="button"
                variant="outline"
                className="h-9 px-4 text-xs font-medium sm:h-10 sm:text-sm"
                onClick={() => {
                  setStatusFilter("ALL")
                  setSearchQuery("")
                }}
              >
                Reset Queue Filters
              </Button>
            </EmptyContent>
          )}
        </Empty>
      ) : (
        <>
          <ItemGroup className="gap-2.5 md:hidden">
            {filtered.map((item) => (
              <Item
                key={item.id}
                variant="outline"
                className="w-full cursor-pointer bg-card p-3.5 text-left transition-colors hover:bg-muted/50 focus-visible:outline-2 focus-visible:outline-ring"
                render={<button type="button" onClick={() => openReview(item)} />}
              >
                <ItemContent className="min-w-0 gap-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-primary tabular-nums">
                      {item.reference_code}
                    </span>
                    <RequestStatusBadge status={item.status} />
                  </div>
                  <ItemTitle className="text-sm font-semibold text-primary">{item.title}</ItemTitle>
                  <ItemDescription className="text-xs text-muted-foreground">
                    {item.student?.full_name ?? "Student"} (
                    <span className="font-mono">
                      {item.student?.matric_no ?? item.student_id.slice(0, 8)}
                    </span>
                    ) · {item.category}
                  </ItemDescription>
                </ItemContent>
              </Item>
            ))}
          </ItemGroup>

          <Card className="hidden overflow-hidden bg-card p-0 md:block">
            <CardContent className="p-0">
              <Table>
                <TableHeader className="bg-muted">
                  <TableRow>
                    <TableHead className="h-10 pl-4 font-mono text-xs font-semibold text-primary">
                      Ref ID
                    </TableHead>
                    <TableHead className="h-10 text-xs font-semibold text-primary">Student</TableHead>
                    <TableHead className="h-10 text-xs font-semibold text-primary">Request</TableHead>
                    <TableHead className="h-10 text-xs font-semibold text-primary">Status</TableHead>
                    <TableHead className="h-10 pr-4 text-right text-xs font-semibold text-primary">
                      Review
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((item) => (
                    <TableRow
                      key={item.id}
                      className="cursor-pointer"
                      onClick={() => openReview(item)}
                    >
                      <TableCell className="pl-4 font-mono text-xs font-semibold text-primary tabular-nums">
                        {item.reference_code}
                      </TableCell>
                      <TableCell>
                        <p className="text-sm font-semibold text-primary">
                          {item.student?.full_name ?? "Student"}
                        </p>
                        <p className="font-mono text-xs text-muted-foreground">
                          {item.student?.matric_no ?? item.student_id.slice(0, 8)}
                        </p>
                      </TableCell>
                      <TableCell className="max-w-xs">
                        <div className="flex items-center gap-2">
                          <span className="truncate text-sm font-semibold text-primary">
                            {item.title}
                          </span>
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
                        <Badge
                          variant="outline"
                          className="mt-1 bg-muted px-2 py-0.5 text-xs text-accent-foreground"
                        >
                          {item.category}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <RequestStatusBadge status={item.status} />
                      </TableCell>
                      <TableCell
                        className="pr-4 text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          aria-label={`Inspect request ${item.reference_code}`}
                          className="h-8 cursor-pointer px-3 text-xs font-medium text-primary"
                          onClick={() => openReview(item)}
                        >
                          Inspect
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </>
      )}

      {/* Ticket Inspection & Decision Sheet */}
      <Sheet open={Boolean(selected)} onOpenChange={(open) => !open && setSelected(null)}>
        <SheetContent
          className="flex h-dvh w-full flex-col overflow-hidden p-0 sm:max-w-lg"
          closeButtonClassName="top-2 right-2 size-11 text-white hover:bg-white/15 hover:text-white md:top-2.5 md:right-2.5 md:size-9"
        >
          {selected && (
            <>
              <SheetHeader className="shrink-0 border-b border-white/15 bg-[#102A43] py-3.5 pr-14 pl-5 text-left text-white dark:bg-[#081320]">
                <div className="mb-2 flex items-center gap-1.5">
                  <Button
                    type="button"
                    variant="outline"
                    size="xs"
                    disabled={selectedIndex <= 0}
                    onClick={() => stepReview(-1)}
                    aria-label="Previous ticket"
                    className="min-h-9 cursor-pointer gap-1 border-white/30 bg-white/10 px-2.5 text-white hover:bg-white/20 hover:text-white md:h-7 md:min-h-0"
                  >
                    <CaretLeftIcon className="size-3.5" aria-hidden="true" />
                    Prev
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="xs"
                    disabled={selectedIndex < 0 || selectedIndex >= filtered.length - 1}
                    onClick={() => stepReview(1)}
                    aria-label="Next ticket"
                    className="min-h-9 cursor-pointer gap-1 border-white/30 bg-white/10 px-2.5 text-white hover:bg-white/20 hover:text-white md:h-7 md:min-h-0"
                  >
                    Next
                    <CaretRightIcon className="size-3.5" aria-hidden="true" />
                  </Button>
                  {selectedIndex >= 0 && (
                    <span className="ml-1 font-mono text-xs text-[#64B5F6] tabular-nums">
                      {selectedIndex + 1} / {filtered.length}
                    </span>
                  )}
                </div>

                <SheetTitle className="text-base font-bold text-white">
                  {selected.title}
                </SheetTitle>
                <SheetDescription className="space-y-0.5 text-xs text-white/80">
                  <span className="block font-mono text-[#64B5F6]">
                    {selected.reference_code} · {selected.category}
                  </span>
                  <span className="block">
                    Submitted by {selected.student?.full_name ?? "Student"} (
                    {selected.student?.matric_no ?? "ID"})
                  </span>
                </SheetDescription>
              </SheetHeader>

              <ScrollArea className="min-h-0 flex-1">
                <div className="space-y-5 px-5 py-5">
                  <div className="space-y-1.5 border-b border-border pb-4">
                    <p className="text-xs font-bold text-primary uppercase">Student Description</p>
                    <p className="whitespace-pre-wrap text-sm leading-relaxed text-foreground">
                      {selected.description}
                    </p>
                  </div>

                  {selected.attachment_name && (
                    <div className="space-y-2 border-b border-border pb-4">
                      <p className="text-xs font-bold text-primary uppercase">Supporting File</p>
                      <Item variant="outline" className="justify-between bg-muted/40 p-3">
                        <ItemContent className="min-w-0">
                          <ItemTitle className="truncate text-sm font-semibold text-primary">
                            {selected.attachment_name}
                          </ItemTitle>
                          <ItemDescription className="font-mono text-xs text-muted-foreground">
                            Private bucket · logged 60s signed link
                          </ItemDescription>
                        </ItemContent>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="min-h-11 shrink-0 cursor-pointer gap-1.5 bg-background px-3 text-xs font-medium text-primary md:h-8 md:min-h-0"
                          onClick={() => void handleSignedDownload(selected.id)}
                          disabled={downloading}
                        >
                          {downloading ? (
                            <Spinner className="size-3.5" />
                          ) : (
                            <DownloadSimpleIcon className="size-3.5" aria-hidden="true" />
                          )}
                          <span>Open File</span>
                        </Button>
                      </Item>
                      {lastSignedUrl && signedSecondsLeft > 0 && (
                        <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-muted/60 px-3 py-2 text-xs">
                          <span className="inline-flex items-center gap-1.5 font-mono font-semibold text-primary tabular-nums">
                            <ClockIcon className="size-3.5" aria-hidden="true" />
                            Expires in {signedSecondsLeft}s
                          </span>
                          <a
                            href={lastSignedUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-semibold text-primary hover:text-secondary hover:underline"
                          >
                            Open direct link
                            <ArrowSquareOutIcon className="size-3.5" aria-hidden="true" />
                          </a>
                        </div>
                      )}
                      {signedExpired && !lastSignedUrl && (
                        <p className="text-xs text-warning">
                          Temporary 60-second link expired. Select Open File to generate a new link.
                        </p>
                      )}
                    </div>
                  )}

                  <form onSubmit={handleUpdate} className="space-y-4">
                    <Field>
                      <FieldLabel htmlFor="admin-status" className="text-xs font-semibold text-primary">
                        Decision Status
                      </FieldLabel>
                      <Select
                        items={STATUS_ITEMS}
                        value={nextStatus}
                        onValueChange={(val) => {
                          if (val) {
                            setNextStatus(val as RequestStatus)
                            setNoteError(null)
                          }
                        }}
                      >
                        <SelectTrigger
                          id="admin-status"
                          aria-label="Decision Status"
                          className="h-11 w-full text-sm md:h-10"
                        >
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {REQUEST_STATUSES.map((st) => (
                            <SelectItem key={st} value={st}>
                              {st}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </Field>

                    <Field>
                      <FieldLabel htmlFor="staff-note" className="text-xs font-semibold text-primary">
                        Officer Remarks{nextStatus === "Rejected" ? " (Required for Rejection)" : ""}
                      </FieldLabel>
                      <Textarea
                        id="staff-note"
                        value={staffNote}
                        onChange={(e) => {
                          setStaffNote(e.target.value)
                          if (noteError && e.target.value.trim().length >= 5) {
                            setNoteError(null)
                          }
                        }}
                        rows={4}
                        aria-invalid={Boolean(noteError)}
                        aria-describedby={noteError ? "staff-note-error" : undefined}
                        placeholder={
                          nextStatus === "Rejected"
                            ? "Explain clearly why the request is rejected so the student knows what to correct."
                            : "Record verification remarks visible to the student."
                        }
                        className="text-base md:text-sm"
                      />
                      {noteError && <FieldError id="staff-note-error">{noteError}</FieldError>}
                    </Field>

                    <Button
                      type="submit"
                      className="h-11 w-full cursor-pointer text-sm font-semibold"
                      disabled={saving}
                    >
                      {saving ? <Spinner className="size-4" /> : "Save Decision"}
                    </Button>
                  </form>
                </div>
              </ScrollArea>
            </>
          )}
        </SheetContent>
      </Sheet>
    </div>
  )
}
