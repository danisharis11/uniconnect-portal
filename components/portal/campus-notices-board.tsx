"use client"

import * as React from "react"
import Link from "next/link"
import { ArrowRightIcon } from "@phosphor-icons/react"

import { MotionReveal } from "@/components/portal/motion-reveal"
import { StatusBadge } from "@/components/portal/status-badge"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty"
import type { PublicNotice } from "@/lib/types"

function formatNoticeDate(iso: string): string {
  return new Intl.DateTimeFormat("en-MY", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(iso))
}

export function CampusNoticesBoard({
  notices,
  actionHref,
  isSignedIn,
}: {
  notices: PublicNotice[]
  actionHref: string
  isSignedIn: boolean
}) {
  const [selectedCategory, setSelectedCategory] = React.useState<string>("All")

  React.useEffect(() => {
    const onFilterNotice = (e: Event) => {
      const custom = e as CustomEvent<string>
      if (typeof custom.detail === "string") {
        setSelectedCategory(custom.detail)
      }
    }
    window.addEventListener("uc:filter-notice", onFilterNotice)
    return () => window.removeEventListener("uc:filter-notice", onFilterNotice)
  }, [])

  const categories = React.useMemo(() => {
    const unique = Array.from(new Set(notices.map((n) => n.category)))
    return ["All", ...unique]
  }, [notices])

  const filtered = React.useMemo(() => {
    if (selectedCategory === "All") return notices
    return notices.filter((n) => n.category === selectedCategory)
  }, [notices, selectedCategory])

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div className="space-y-0.5 sm:space-y-1">
          <p className="text-xs font-medium text-muted-foreground">
            Official Announcements
          </p>
          <h2 className="text-xl font-bold tracking-tight text-primary sm:text-3xl">
            Campus Notices
          </h2>
        </div>

        <div
          className="flex flex-wrap items-center gap-1.5"
          role="group"
          aria-label="Filter campus notices by category"
        >
          {categories.map((category) => {
            const active = selectedCategory === category
            const count =
              category === "All"
                ? notices.length
                : notices.filter((n) => n.category === category).length
            return (
              <Button
                key={category}
                type="button"
                size="sm"
                variant={active ? "default" : "outline"}
                aria-pressed={active}
                onClick={() => setSelectedCategory(category)}
                className={
                  active
                    ? "min-h-11 cursor-pointer gap-1.5 px-3.5 text-xs font-semibold md:h-9 md:min-h-0 md:px-3"
                    : "min-h-11 cursor-pointer gap-1.5 bg-background px-3.5 text-xs font-medium text-primary md:h-9 md:min-h-0 md:px-3"
                }
              >
                <span>{category}</span>
                <span className="font-mono text-xs tabular-nums">{count}</span>
              </Button>
            )
          })}
        </div>
      </div>

      {filtered.length === 0 ? (
        <Empty className="border border-border bg-card py-10">
          <EmptyHeader>
            <EmptyTitle className="text-base font-semibold text-primary">
              No notices found under {selectedCategory}
            </EmptyTitle>
            <EmptyDescription className="text-sm">
              Reset the category filter to view all active Student Services announcements.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-9 px-4 text-xs font-medium"
              onClick={() => setSelectedCategory("All")}
            >
              Show All Notices
            </Button>
          </EmptyContent>
        </Empty>
      ) : (
        <div className="grid gap-3 sm:gap-5 md:grid-cols-2 lg:gap-6">
          {filtered.map((notice, index) => {
            const isActionable =
              notice.category === "Welfare" || notice.category === "Academic"

            return (
              <MotionReveal key={notice.id} delayMs={index * 45} className="h-full">
                <Card className="flex h-full flex-col justify-between bg-card transition-all duration-200 hover:-translate-y-0.5 hover:ring-secondary hover:shadow-md motion-reduce:hover:translate-y-0">
                  <div>
                    <CardHeader className="pb-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge
                            variant="outline"
                            className="border-border bg-muted px-2 py-0.5 text-xs font-medium text-accent-foreground"
                          >
                            {notice.category}
                          </Badge>
                          {notice.is_pinned && (
                            <StatusBadge
                              tone="success"
                              label="Pinned"
                              className="py-0.5 text-xs"
                            />
                          )}
                        </div>
                        <time
                          dateTime={notice.published_at}
                          className="inline-flex items-center gap-1 font-mono text-xs text-muted-foreground tabular-nums"
                        >
                          {formatNoticeDate(notice.published_at)}
                        </time>
                      </div>
                      <CardTitle className="pt-1.5 text-base font-bold text-primary">
                        {notice.title}
                      </CardTitle>
                    </CardHeader>

                    <CardContent>
                      <p className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
                        {notice.summary}
                      </p>
                    </CardContent>
                  </div>

                  {isActionable && (
                    <CardFooter className="border-t border-border bg-muted/35 py-2 md:py-3">
                      <Link
                        href={actionHref}
                        className="inline-flex min-h-11 items-center gap-1.5 text-xs font-semibold text-primary hover:text-secondary hover:underline md:min-h-0 sm:text-sm"
                      >
                        <span>{isSignedIn ? "Open Dashboard" : "Sign In to Apply"}</span>
                        <ArrowRightIcon className="size-3.5" aria-hidden="true" />
                      </Link>
                    </CardFooter>
                  )}
                </Card>
              </MotionReveal>
            )
          })}
        </div>
      )}
    </div>
  )
}
