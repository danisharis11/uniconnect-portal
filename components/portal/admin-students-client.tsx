"use client"

import * as React from "react"
import Link from "next/link"
import { ArrowRightIcon, XIcon } from "@phosphor-icons/react"

import { AnimatedCounter } from "@/components/portal/motion-reveal"
import { StatusBadge } from "@/components/portal/status-badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card"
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import type { StudentDirectoryItem } from "@/lib/types"

function formatJoinedDate(iso: string): string {
  return new Intl.DateTimeFormat("en-MY", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(iso))
}

export function AdminStudentsClient({
  accounts,
}: {
  accounts: StudentDirectoryItem[]
}) {
  const [roleFilter, setRoleFilter] = React.useState<"all" | "student" | "admin">("all")
  const [searchQuery, setSearchQuery] = React.useState("")

  const studentCount = accounts.filter((a) => a.role === "student").length
  const adminCount = accounts.filter((a) => a.role === "admin").length
  const totalActiveTickets = accounts.reduce((sum, a) => sum + a.activeRequests, 0)

  const filtered = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return accounts.filter((account) => {
      if (roleFilter !== "all" && account.role !== roleFilter) return false
      if (!q) return true
      return [
        account.full_name,
        account.matric_no ?? "",
        account.email,
        account.programme ?? "",
        account.role,
      ]
        .join(" ")
        .toLowerCase()
        .includes(q)
    })
  }, [accounts, roleFilter, searchQuery])

  function resetFilters() {
    setRoleFilter("all")
    setSearchQuery("")
  }

  return (
    <div className="space-y-4 sm:space-y-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-primary sm:text-2xl">
          Student &amp; Staff Directory
        </h1>
        <p className="text-xs text-muted-foreground sm:text-sm">
          Search registered university accounts and inspect their active service request counts.
        </p>
      </div>

      {/* 3 Strict Icon Diet KPI Cards */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 sm:gap-4">
        <Card className="gap-1 bg-card [--card-spacing:--spacing(3)] sm:gap-(--card-spacing) sm:[--card-spacing:--spacing(4)]">
          <CardHeader className="pb-1">
            <CardDescription className="text-xs font-medium">Student Accounts</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="font-mono text-2xl font-bold text-primary tabular-nums sm:text-3xl">
              <AnimatedCounter value={studentCount} />
            </p>
          </CardContent>
        </Card>
        <Card className="gap-1 bg-card [--card-spacing:--spacing(3)] sm:gap-(--card-spacing) sm:[--card-spacing:--spacing(4)]">
          <CardHeader className="pb-1">
            <CardDescription className="text-xs font-medium">Staff / Admin</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="font-mono text-2xl font-bold text-secondary tabular-nums sm:text-3xl dark:text-primary">
              <AnimatedCounter value={adminCount} />
            </p>
          </CardContent>
        </Card>
        <Card className="gap-1 bg-card [--card-spacing:--spacing(3)] sm:gap-(--card-spacing) sm:[--card-spacing:--spacing(4)]">
          <CardHeader className="pb-1">
            <CardDescription className="text-xs font-medium">Active Tickets</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="font-mono text-2xl font-bold text-success tabular-nums sm:text-3xl">
              <AnimatedCounter value={totalActiveTickets} />
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Ice-Blue Filter Well */}
      <div className="rounded-lg border border-border bg-muted p-3 sm:p-4">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div className="w-full sm:max-w-sm">
            <InputGroup className="h-11 bg-background md:h-10">
              <InputGroupInput
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search name, matric no, email, or programme..."
                aria-label="Search student directory"
                className="text-base placeholder:text-[13px] sm:placeholder:text-sm md:text-sm"
              />
              {searchQuery && (
                <InputGroupAddon align="inline-end" className="py-0 pr-1">
                  <InputGroupButton
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => setSearchQuery("")}
                    aria-label="Clear directory search"
                    className="size-9 cursor-pointer md:size-8"
                  >
                    <XIcon className="size-4" aria-hidden="true" />
                  </InputGroupButton>
                </InputGroupAddon>
              )}
            </InputGroup>
          </div>

          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter accounts by role">
            {(["all", "student", "admin"] as const).map((role) => {
              const active = roleFilter === role
              return (
                <Button
                  key={role}
                  type="button"
                  variant={active ? "default" : "outline"}
                  size="sm"
                  aria-pressed={active}
                  className={
                    active
                      ? "min-h-11 cursor-pointer px-3 text-xs font-semibold capitalize md:h-9 md:min-h-0"
                      : "min-h-11 cursor-pointer bg-background px-3 text-xs font-medium text-primary capitalize md:h-9 md:min-h-0"
                  }
                  onClick={() => setRoleFilter(role)}
                >
                  {role === "all" ? `All (${accounts.length})` : role}
                </Button>
              )
            })}
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <Empty className="border border-border bg-card py-10">
          <EmptyHeader>
            <EmptyTitle className="text-base font-semibold text-primary">
              No matching accounts found
            </EmptyTitle>
            <EmptyDescription className="text-sm">
              Try a different search keyword or reset the role filter to view all registered
              accounts.
            </EmptyDescription>
          </EmptyHeader>
          {(roleFilter !== "all" || searchQuery) && (
            <EmptyContent>
              <Button
                type="button"
                variant="outline"
                className="min-h-11 px-4 text-xs font-medium md:h-9 md:min-h-0 sm:text-sm"
                onClick={resetFilters}
              >
                Reset Filters
              </Button>
            </EmptyContent>
          )}
        </Empty>
      ) : (
        <>
          {/* Mobile Card List Fallback */}
          <ItemGroup className="gap-2.5 md:hidden">
            {filtered.map((account) => (
              <Item key={account.id} variant="outline" className="bg-card p-3.5">
                <ItemContent className="min-w-0 gap-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-primary tabular-nums">
                      {account.matric_no ?? "STAFF"}
                    </span>
                    <StatusBadge
                      tone={account.role === "admin" ? "success" : "neutral"}
                      label={account.role === "admin" ? "Admin" : "Student"}
                    />
                  </div>
                  <ItemTitle className="text-sm font-semibold text-primary">
                    {account.full_name}
                  </ItemTitle>
                  <ItemDescription className="font-mono text-xs wrap-anywhere text-muted-foreground">
                    {account.email}
                  </ItemDescription>
                  {account.programme && (
                    <p className="text-xs text-muted-foreground">{account.programme}</p>
                  )}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2">
                    <span className="font-mono text-xs text-muted-foreground tabular-nums">
                      <strong className="text-primary">{account.totalRequests}</strong> tickets
                      {account.activeRequests > 0 ? ` (${account.activeRequests} active)` : ""}
                    </span>
                    {account.totalRequests > 0 && (
                      <Button
                        variant="outline"
                        size="sm"
                        className="min-h-11 gap-1 px-3 text-xs font-medium text-primary"
                        render={
                          <Link
                            href={`/admin?q=${encodeURIComponent(account.matric_no ?? account.full_name)}`}
                          />
                        }
                        nativeButton={false}
                      >
                        <span>View Tickets</span>
                        <ArrowRightIcon className="size-3.5" aria-hidden="true" />
                      </Button>
                    )}
                  </div>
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
                    <TableHead className="h-10 pl-4 text-xs font-semibold text-primary">
                      Account
                    </TableHead>
                    <TableHead className="h-10 font-mono text-xs font-semibold text-primary">
                      Matric / ID
                    </TableHead>
                    <TableHead className="hidden h-10 text-xs font-semibold text-primary lg:table-cell">
                      Programme
                    </TableHead>
                    <TableHead className="h-10 text-xs font-semibold text-primary">Role</TableHead>
                    <TableHead className="h-10 text-right text-xs font-semibold text-primary">
                      Tickets
                    </TableHead>
                    <TableHead className="hidden h-10 text-xs font-semibold text-primary md:table-cell">
                      Joined
                    </TableHead>
                    <TableHead className="h-10 pr-4 text-right text-xs font-semibold text-primary">
                      Queue
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((account) => (
                    <TableRow key={account.id}>
                      <TableCell className="pl-4">
                        <p className="text-sm font-semibold text-primary">{account.full_name}</p>
                        <p className="font-mono text-xs text-muted-foreground">{account.email}</p>
                      </TableCell>
                      <TableCell className="font-mono text-xs font-medium text-primary tabular-nums">
                        {account.matric_no ?? "STAFF"}
                      </TableCell>
                      <TableCell className="hidden max-w-xs truncate text-xs text-muted-foreground lg:table-cell">
                        {account.programme ?? "—"}
                      </TableCell>
                      <TableCell>
                        <StatusBadge
                          tone={account.role === "admin" ? "success" : "neutral"}
                          label={account.role === "admin" ? "Admin" : "Student"}
                        />
                      </TableCell>
                      <TableCell className="text-right font-mono text-xs tabular-nums">
                        <span className="font-semibold text-primary">{account.totalRequests}</span>
                        {account.activeRequests > 0 && (
                          <span className="ml-1 text-warning">({account.activeRequests} active)</span>
                        )}
                      </TableCell>
                      <TableCell className="hidden font-mono text-xs text-muted-foreground tabular-nums md:table-cell">
                        {formatJoinedDate(account.created_at)}
                      </TableCell>
                      <TableCell className="pr-4 text-right">
                        {account.totalRequests > 0 ? (
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-8 gap-1 px-2.5 text-xs font-medium text-primary"
                            render={
                              <Link
                                href={`/admin?q=${encodeURIComponent(account.matric_no ?? account.full_name)}`}
                              />
                            }
                            nativeButton={false}
                          >
                            <span>Tickets</span>
                            <ArrowRightIcon className="size-3.5" aria-hidden="true" />
                          </Button>
                        ) : (
                          <span className="text-xs text-muted-foreground">—</span>
                        )}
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
