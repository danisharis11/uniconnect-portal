"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { ArrowClockwiseIcon, DownloadSimpleIcon, XIcon } from "@phosphor-icons/react"
import { cn } from "cn"
import { toast } from "sonner"

import { AuditOutcomeBadge, StatusBadge } from "@/components/portal/status-badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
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
import type { AuditLogEntry, SecurityTriageReport } from "@/lib/types"

function formatTimestamp(iso: string): string {
  return new Intl.DateTimeFormat("en-MY", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).format(new Date(iso))
}

function getSeverityTone(severity: string): "destructive" | "warning" | "success" {
  const normalized = severity.toLowerCase()
  if (normalized === "high" || normalized === "critical") return "destructive"
  if (normalized === "medium" || normalized === "elevated") return "warning"
  return "success"
}

const OUTCOME_LABELS: Record<string, string> = {
  ALL: "All",
  DENIED: "Denied",
  FAILED: "Failed",
  RATE_LIMITED: "Rate Limited",
  ERROR: "Error",
  ALLOWED: "Allowed",
}

function isRequestTargetAction(action: string): boolean {
  return (
    action.startsWith("requests.") ||
    action.startsWith("documents.") ||
    action.startsWith("admin.requests.")
  )
}

export function AuditConsoleClient({
  initialLogs,
}: {
  initialLogs: AuditLogEntry[]
}) {
  const router = useRouter()
  const [refreshing, startRefresh] = React.useTransition()
  const [outcomeFilter, setOutcomeFilter] = React.useState<string>("ALL")
  const [searchQuery, setSearchQuery] = React.useState("")
  const [triage, setTriage] = React.useState<SecurityTriageReport | null>(null)
  const [triageOpen, setTriageOpen] = React.useState(false)
  const [analyzing, setAnalyzing] = React.useState(false)

  const filterOptions = initialLogs.some((l) => l.outcome === "ERROR")
    ? ["ALL", "DENIED", "FAILED", "RATE_LIMITED", "ERROR", "ALLOWED"]
    : ["ALL", "DENIED", "FAILED", "RATE_LIMITED", "ALLOWED"]

  const filtered = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return initialLogs.filter((entry) => {
      if (outcomeFilter !== "ALL" && entry.outcome !== outcomeFilter) return false
      if (!q) return true
      const reason = typeof entry.metadata?.reason === "string" ? entry.metadata.reason : ""
      return [entry.action, entry.actor_role, entry.target_id ?? "", entry.outcome, reason]
        .join(" ")
        .toLowerCase()
        .includes(q)
    })
  }, [initialLogs, outcomeFilter, searchQuery])

  function countForOutcome(outcome: string): number {
    if (outcome === "ALL") return initialLogs.length
    return initialLogs.filter((l) => l.outcome === outcome).length
  }

  const signalSummary = React.useMemo(() => {
    const items = [
      {
        key: "ALLOWED",
        label: "Allowed",
        count: initialLogs.filter((l) => l.outcome === "ALLOWED").length,
        bar: "bg-success",
      },
      {
        key: "DENIED",
        label: "Denied",
        count: initialLogs.filter((l) => l.outcome === "DENIED").length,
        bar: "bg-destructive",
      },
      {
        key: "RATE_LIMITED",
        label: "Rate Limited",
        count: initialLogs.filter((l) => l.outcome === "RATE_LIMITED").length,
        bar: "bg-warning",
      },
      {
        key: "FAILED",
        label: "Failed Sign-In",
        count: initialLogs.filter((l) => l.outcome === "FAILED").length,
        bar: "bg-secondary",
      },
    ]
    const totalTracked = Math.max(
      1,
      items.reduce((sum, i) => sum + i.count, 0)
    )
    return items.map((item) => ({
      ...item,
      pct: Math.round((item.count / totalTracked) * 100),
      widthPct: (item.count / totalTracked) * 100,
    }))
  }, [initialLogs])

  async function runGroqTriage() {
    setTriageOpen(true)
    setAnalyzing(true)
    try {
      const res = await fetch("/api/ai/triage-logs", { method: "POST" })
      const data = await res.json()
      if (!res.ok) {
        toast.error(data.error ?? "Unable to run security triage")
        return
      }
      setTriage(data.report as SecurityTriageReport)
      toast.success("Security triage complete")
    } catch {
      toast.error("Failed to contact AI triage route")
    } finally {
      setAnalyzing(false)
    }
  }

  function handleToggleTriage(open: boolean) {
    setTriageOpen(open)
    if (open && !triage && !analyzing) {
      void runGroqTriage()
    }
  }

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center sm:gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-primary sm:text-2xl">
            Audit Logs &amp; Security Triage
          </h1>
          <p className="text-xs text-muted-foreground sm:text-sm">
            Append-only log of sign-ins, access denials, status decisions, and document downloads.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            className="min-h-11 gap-1.5 bg-background px-3.5 text-xs font-medium text-primary md:h-10 md:min-h-0 sm:text-sm"
            render={<a href="/api/admin/audit/export" />}
            nativeButton={false}
          >
            <DownloadSimpleIcon className="size-4" aria-hidden="true" />
            <span>Export CSV</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="min-h-11 cursor-pointer gap-1.5 bg-background px-3.5 text-xs font-medium text-primary md:h-10 md:min-h-0 sm:text-sm"
            onClick={() => startRefresh(() => router.refresh())}
            disabled={refreshing}
          >
            {refreshing ? (
              <Spinner className="size-3.5" />
            ) : (
              <ArrowClockwiseIcon className="size-4" aria-hidden="true" />
            )}
            <span>Refresh Logs</span>
          </Button>
        </div>
      </div>

      {/* Collapsible Security Triage Card */}
      <Card className="bg-muted/60 py-0">
        <CardContent className="p-3 sm:p-4">
          <Collapsible open={triageOpen} onOpenChange={handleToggleTriage}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-primary">AI Security Log Triage</h2>
                <p className="text-xs text-muted-foreground">
                  Summarizes brute-force patterns, access denials, and recommended actions from
                  current audit logs.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {triage && (
                  <StatusBadge
                    tone={getSeverityTone(triage.riskLevel)}
                    label={`Risk: ${triage.riskLevel}`}
                  />
                )}
                {triageOpen && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    disabled={analyzing}
                    className="min-h-10 cursor-pointer px-2.5 text-xs md:h-8 md:min-h-0"
                    onClick={() => void runGroqTriage()}
                  >
                    Re-run Triage
                  </Button>
                )}
                <CollapsibleTrigger
                  render={
                    <Button
                      type="button"
                      variant={triageOpen ? "outline" : "default"}
                      size="sm"
                      className={cn(
                        "min-h-11 cursor-pointer px-3.5 text-xs font-semibold md:h-9 md:min-h-0",
                        triageOpen && "bg-background text-primary"
                      )}
                    />
                  }
                >
                  {analyzing ? (
                    <Spinner className="size-3.5" />
                  ) : triageOpen ? (
                    "Hide Triage"
                  ) : (
                    "Run Security Triage"
                  )}
                </CollapsibleTrigger>
              </div>
            </div>

            <CollapsibleContent className="mt-4 space-y-3 border-t border-border pt-3">
              {analyzing ? (
                <div className="flex items-center gap-2 text-xs text-primary">
                  <Spinner className="size-4" />
                  <span>Analysing recent audit events...</span>
                </div>
              ) : triage ? (
                <div className="space-y-3" aria-live="polite">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs leading-relaxed text-foreground sm:text-sm">
                      {triage.summary}
                    </p>
                    <span className="font-mono text-xs text-muted-foreground tabular-nums">
                      {triage.analyzedEvents} events reviewed
                    </span>
                  </div>
                  {triage.findings.length > 0 && (
                    <ItemGroup className="gap-2">
                      {triage.findings.map((finding, idx) => (
                        <Item
                          key={`${finding.pattern}-${idx}`}
                          variant="outline"
                          className="bg-background p-3"
                        >
                          <ItemContent className="min-w-0 gap-1">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <ItemTitle className="text-xs font-semibold text-primary sm:text-sm">
                                {finding.pattern}
                              </ItemTitle>
                              <StatusBadge
                                tone={getSeverityTone(finding.severity)}
                                label={finding.severity}
                                mono
                              />
                            </div>
                            <ItemDescription className="text-xs text-muted-foreground">
                              {finding.evidence}
                            </ItemDescription>
                            <p className="text-xs font-semibold text-secondary dark:text-primary">
                              Action: {finding.recommendedAction}
                            </p>
                          </ItemContent>
                        </Item>
                      ))}
                    </ItemGroup>
                  )}
                </div>
              ) : null}
            </CollapsibleContent>
          </Collapsible>
        </CardContent>
      </Card>

      {/* Signal Breakdown Card */}
      {initialLogs.length > 0 && (
        <Card className="bg-card">
          <CardHeader className="pb-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle className="text-base font-bold text-primary">
                <h2>Security Signal Breakdown</h2>
              </CardTitle>
              <span className="font-mono text-xs text-muted-foreground tabular-nums">
                Latest {initialLogs.length} events
              </span>
            </div>
            <CardDescription className="text-xs">
              Select any signal below to filter audit records by outcome.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-muted">
              {signalSummary.map((seg) =>
                seg.count > 0 ? (
                  <button
                    key={seg.key}
                    type="button"
                    aria-label={`Filter by ${seg.label} (${seg.count})`}
                    onClick={() =>
                      setOutcomeFilter(outcomeFilter === seg.key ? "ALL" : seg.key)
                    }
                    className={cn(
                      "h-full cursor-pointer transition-[width,opacity] duration-200 hover:opacity-85",
                      seg.bar
                    )}
                    style={{ width: `${seg.widthPct}%` }}
                    title={`${seg.label}: ${seg.count} (${seg.pct}%)`}
                  />
                ) : null
              )}
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {signalSummary.map((seg) => {
                const active = outcomeFilter === seg.key
                return (
                  <button
                    key={seg.key}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setOutcomeFilter(active ? "ALL" : seg.key)}
                    className={cn(
                      "flex min-h-10 cursor-pointer items-center gap-2 rounded-md border px-2.5 py-1.5 text-left text-xs transition-colors hover:bg-muted/70 md:min-h-8",
                      active ? "border-secondary bg-muted font-semibold" : "border-border bg-background"
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className={cn("size-2.5 shrink-0 rounded-full", seg.bar)}
                    />
                    <span className="truncate text-foreground">{seg.label}</span>
                    <span className="ml-auto font-mono font-bold text-primary tabular-nums">
                      {seg.count}
                    </span>
                  </button>
                )
              })}
            </div>
          </CardContent>
        </Card>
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
                placeholder="Search action, actor role, target, or reason..."
                aria-label="Search audit events"
                className="text-base placeholder:text-[13px] sm:placeholder:text-sm md:text-sm"
              />
              {searchQuery && (
                <InputGroupAddon align="inline-end" className="py-0 pr-1">
                  <InputGroupButton
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => setSearchQuery("")}
                    aria-label="Clear log search"
                    className="size-9 cursor-pointer md:size-8"
                  >
                    <XIcon className="size-4" aria-hidden="true" />
                  </InputGroupButton>
                </InputGroupAddon>
              )}
            </InputGroup>
          </div>

          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter logs by outcome">
            {filterOptions.map((outcome) => {
              const active = outcomeFilter === outcome
              return (
                <Button
                  key={outcome}
                  type="button"
                  variant={active ? "default" : "outline"}
                  size="sm"
                  aria-pressed={active}
                  className={
                    active
                      ? "min-h-11 cursor-pointer gap-1.5 px-3 text-xs font-semibold md:h-9 md:min-h-0"
                      : "min-h-11 cursor-pointer gap-1.5 bg-background px-3 text-xs font-medium text-primary md:h-9 md:min-h-0"
                  }
                  onClick={() => setOutcomeFilter(outcome)}
                >
                  <span>{OUTCOME_LABELS[outcome] ?? outcome}</span>
                  <span className="font-mono text-xs tabular-nums">{countForOutcome(outcome)}</span>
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
              No audit records match this filter
            </EmptyTitle>
            <EmptyDescription className="text-sm">
              Security events appear here as authentication, authorization, and document access
              checks occur.
            </EmptyDescription>
          </EmptyHeader>
          {(outcomeFilter !== "ALL" || searchQuery) && (
            <EmptyContent>
              <Button
                type="button"
                variant="outline"
                className="h-9 px-4 text-xs font-medium sm:h-10 sm:text-sm"
                onClick={() => {
                  setOutcomeFilter("ALL")
                  setSearchQuery("")
                }}
              >
                Reset Filters
              </Button>
            </EmptyContent>
          )}
        </Empty>
      ) : (
        <>
          <ItemGroup className="gap-2.5 md:hidden">
            {filtered.map((entry) => (
              <Item key={entry.id} variant="outline" className="bg-card p-3.5">
                <ItemContent className="min-w-0 gap-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <ItemTitle className="font-mono text-xs font-bold text-primary">
                      {entry.action}
                    </ItemTitle>
                    <AuditOutcomeBadge outcome={entry.outcome} />
                  </div>
                  <ItemDescription className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                    <span className="capitalize">{entry.actor_role}</span>
                    <time dateTime={entry.created_at} className="font-mono tabular-nums">
                      {formatTimestamp(entry.created_at)}
                    </time>
                  </ItemDescription>
                  {(entry.target_id || typeof entry.metadata?.reason === "string") && (
                    <p className="border-t border-border pt-1.5 font-mono text-xs wrap-anywhere text-muted-foreground">
                      {entry.target_id ? (
                        isRequestTargetAction(entry.action) ? (
                          <Link
                            href={`/admin?q=${encodeURIComponent(entry.target_id)}`}
                            className="font-semibold text-primary underline underline-offset-4 hover:text-secondary"
                          >
                            Target: {entry.target_id}
                          </Link>
                        ) : (
                          `Target: ${entry.target_id}`
                        )
                      ) : (
                        ""
                      )}
                      {entry.target_id && typeof entry.metadata?.reason === "string" ? " · " : ""}
                      {typeof entry.metadata?.reason === "string" ? entry.metadata.reason : ""}
                    </p>
                  )}
                </ItemContent>
              </Item>
            ))}
          </ItemGroup>

          <Card className="hidden overflow-hidden border-border bg-card p-0 md:block">
            <CardContent className="p-0">
              <Table>
                <TableHeader className="bg-muted">
                  <TableRow>
                    <TableHead className="h-10 pl-4 font-mono text-xs font-semibold text-primary">
                      Time
                    </TableHead>
                    <TableHead className="h-10 text-xs font-semibold text-primary">Action</TableHead>
                    <TableHead className="h-10 text-xs font-semibold text-primary">
                      Actor Role
                    </TableHead>
                    <TableHead className="h-10 text-xs font-semibold text-primary">Target</TableHead>
                    <TableHead className="h-10 text-xs font-semibold text-primary">
                      Outcome
                    </TableHead>
                    <TableHead className="h-10 pr-4 text-xs font-semibold text-primary">
                      Reason
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((entry) => (
                    <TableRow key={entry.id}>
                      <TableCell className="pl-4 font-mono text-xs text-muted-foreground tabular-nums whitespace-nowrap">
                        <time dateTime={entry.created_at}>{formatTimestamp(entry.created_at)}</time>
                      </TableCell>
                      <TableCell className="font-mono text-xs font-semibold text-primary">
                        {entry.action}
                      </TableCell>
                      <TableCell className="text-xs capitalize text-muted-foreground">
                        {entry.actor_role}
                      </TableCell>
                      <TableCell className="font-mono text-xs text-muted-foreground">
                        {entry.target_id ? (
                          isRequestTargetAction(entry.action) ? (
                            <Link
                              href={`/admin?q=${encodeURIComponent(entry.target_id)}`}
                              className="font-semibold text-primary hover:text-secondary hover:underline"
                            >
                              {entry.target_id}
                            </Link>
                          ) : (
                            entry.target_id
                          )
                        ) : (
                          "-"
                        )}
                      </TableCell>
                      <TableCell>
                        <AuditOutcomeBadge outcome={entry.outcome} />
                      </TableCell>
                      <TableCell className="pr-4 font-mono text-xs text-muted-foreground">
                        {typeof entry.metadata?.reason === "string" ? entry.metadata.reason : "-"}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  )
}
