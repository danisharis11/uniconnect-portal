"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { PushPinIcon } from "@phosphor-icons/react"
import { cn } from "cn"
import { toast } from "sonner"

import { StatusBadge } from "@/components/portal/status-badge"
import { Alert, AlertDescription } from "@/components/ui/alert"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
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
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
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
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import type { NoticeCategory, PublicNotice } from "@/lib/types"
import { NOTICE_CATEGORIES } from "@/lib/validators/portal-extensions"

const NOTICE_CATEGORY_ITEMS = Object.fromEntries(NOTICE_CATEGORIES.map((c) => [c, c]))

function formatNoticeDate(iso: string): string {
  return new Intl.DateTimeFormat("en-MY", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(iso))
}

export function AdminNoticesClient({
  initialNotices,
}: {
  initialNotices: PublicNotice[]
}) {
  const router = useRouter()
  const [notices, setNotices] = React.useState<PublicNotice[]>(initialNotices)
  const [drawerOpen, setDrawerOpen] = React.useState(false)
  const [editingNotice, setEditingNotice] = React.useState<PublicNotice | null>(null)
  const [deleteTarget, setDeleteTarget] = React.useState<PublicNotice | null>(null)
  const [title, setTitle] = React.useState("")
  const [category, setCategory] = React.useState<NoticeCategory>("Welfare")
  const [summary, setSummary] = React.useState("")
  const [isPinned, setIsPinned] = React.useState(false)
  const [saving, setSaving] = React.useState(false)
  const [busyId, setBusyId] = React.useState<string | null>(null)
  const [formError, setFormError] = React.useState<string | null>(null)

  function openCreate() {
    setEditingNotice(null)
    setTitle("")
    setCategory("Welfare")
    setSummary("")
    setIsPinned(false)
    setFormError(null)
    setDrawerOpen(true)
  }

  function openEdit(notice: PublicNotice) {
    setEditingNotice(notice)
    setTitle(notice.title)
    setCategory(notice.category)
    setSummary(notice.summary)
    setIsPinned(notice.is_pinned)
    setFormError(null)
    setDrawerOpen(true)
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setFormError(null)
    if (title.trim().length < 4 || summary.trim().length < 10) {
      setFormError("Enter a title (4+ chars) and summary (10+ chars).")
      return
    }
    setSaving(true)
    try {
      const endpoint = editingNotice
        ? `/api/admin/notices/${editingNotice.id}`
        : "/api/admin/notices"
      const method = editingNotice ? "PATCH" : "POST"
      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          category,
          summary: summary.trim(),
          is_pinned: isPinned,
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        setFormError(data.error ?? "Unable to save campus notice")
        return
      }
      const saved = data.notice as PublicNotice
      setNotices((prev) => {
        const next = editingNotice
          ? prev.map((item) => (item.id === saved.id ? saved : item))
          : [saved, ...prev]
        return [...next].sort((a, b) => Number(b.is_pinned) - Number(a.is_pinned))
      })
      toast.success(editingNotice ? "Campus notice updated" : "Campus notice published")
      setDrawerOpen(false)
      router.refresh()
    } catch {
      setFormError("Network error while saving notice.")
    } finally {
      setSaving(false)
    }
  }

  async function handleTogglePin(notice: PublicNotice) {
    setBusyId(notice.id)
    try {
      const res = await fetch(`/api/admin/notices/${notice.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_pinned: !notice.is_pinned }),
      })
      const data = await res.json()
      if (!res.ok) {
        toast.error(data.error ?? "Unable to update pin state")
        return
      }
      const updated = data.notice as PublicNotice
      setNotices((prev) =>
        prev
          .map((item) => (item.id === updated.id ? updated : item))
          .sort((a, b) => Number(b.is_pinned) - Number(a.is_pinned))
      )
      toast.success(updated.is_pinned ? "Notice pinned to top" : "Notice unpinned")
      router.refresh()
    } catch {
      toast.error("Failed to update notice")
    } finally {
      setBusyId(null)
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return
    const target = deleteTarget
    setDeleteTarget(null)
    setBusyId(target.id)
    try {
      const res = await fetch(`/api/admin/notices/${target.id}`, { method: "DELETE" })
      const data = await res.json()
      if (!res.ok) {
        toast.error(data.error ?? "Unable to remove notice")
        return
      }
      setNotices((prev) => prev.filter((item) => item.id !== target.id))
      toast.success("Campus notice removed")
      router.refresh()
    } catch {
      toast.error("Failed to remove notice")
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center sm:gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-primary sm:text-2xl">
            Campus Notices Manager
          </h1>
          <p className="text-xs text-muted-foreground sm:text-sm">
            Publish, pin, edit, or remove announcements displayed on the portal home page and
            student dashboard.
          </p>
        </div>
        <Button
          type="button"
          className="min-h-11 cursor-pointer px-4 text-xs font-semibold md:h-10 md:min-h-0 sm:px-5 sm:text-sm"
          onClick={openCreate}
        >
          + Publish Notice
        </Button>
      </div>

      {notices.length === 0 ? (
        <Empty className="border border-border bg-card py-10 sm:py-14">
          <EmptyHeader>
            <EmptyTitle className="text-base font-semibold text-primary">
              No campus notices published yet
            </EmptyTitle>
            <EmptyDescription className="text-sm">
              Publish welfare windows, security alerts, or maintenance notices for UTHM students.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button
              type="button"
              className="h-9 cursor-pointer px-4 text-xs font-semibold sm:h-10 sm:text-sm"
              onClick={openCreate}
            >
              + Publish First Notice
            </Button>
          </EmptyContent>
        </Empty>
      ) : (
        <div className="grid gap-3 sm:gap-4 md:grid-cols-2">
          {notices.map((notice) => {
            const busy = busyId === notice.id
            return (
              <Card
                key={notice.id}
                className={cn(
                  "flex flex-col justify-between border-border bg-card transition-opacity",
                  busy && "pointer-events-none opacity-60"
                )}
              >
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
                          <StatusBadge tone="success" label="Pinned" className="py-0.5 text-xs" />
                        )}
                      </div>
                      <time
                        dateTime={notice.published_at}
                        className="font-mono text-xs text-muted-foreground tabular-nums"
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

                <CardFooter className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-muted/35 py-2.5">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="min-h-11 cursor-pointer gap-1.5 bg-background px-3 text-xs font-medium text-primary md:h-8 md:min-h-0 md:px-2.5"
                    onClick={() => void handleTogglePin(notice)}
                    disabled={busy}
                  >
                    <PushPinIcon className="size-3.5" aria-hidden="true" />
                    <span>{notice.is_pinned ? "Unpin" : "Pin to Top"}</span>
                  </Button>

                  <div className="flex items-center gap-1.5">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="min-h-11 cursor-pointer px-3 text-xs font-medium text-primary md:h-8 md:min-h-0 md:px-2.5"
                      onClick={() => openEdit(notice)}
                      disabled={busy}
                    >
                      Edit
                    </Button>
                    <Button
                      type="button"
                      variant="destructive"
                      size="sm"
                      className="min-h-11 cursor-pointer px-3 text-xs font-medium md:h-8 md:min-h-0 md:px-2.5"
                      onClick={() => setDeleteTarget(notice)}
                      disabled={busy}
                    >
                      Delete
                    </Button>
                  </div>
                </CardFooter>
              </Card>
            )
          })}
        </div>
      )}

      <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
        <SheetContent
          side="right"
          className="flex h-dvh w-full flex-col overflow-hidden p-0 sm:max-w-lg"
          closeButtonClassName="top-2 right-2 size-11 text-white hover:bg-white/15 hover:text-white md:top-2.5 md:right-2.5 md:size-9"
        >
          <SheetHeader className="shrink-0 border-b border-white/15 bg-[#102A43] py-3.5 pr-14 pl-5 text-left text-white dark:bg-[#081320]">
            <SheetTitle className="text-base font-bold text-white">
              {editingNotice ? "Edit Campus Notice" : "Publish Campus Notice"}
            </SheetTitle>
            <SheetDescription className="text-xs text-white/80">
              Published notices appear immediately on the public notice board.
            </SheetDescription>
          </SheetHeader>

          <ScrollArea className="min-h-0 flex-1">
            <form onSubmit={handleSubmit} className="space-y-4 px-5 py-5" noValidate>
              {formError && (
                <Alert variant="destructive">
                  <AlertDescription className="text-xs">{formError}</AlertDescription>
                </Alert>
              )}

              <Field>
                <FieldLabel htmlFor="notice-category" className="text-xs font-semibold text-primary">
                  Category
                </FieldLabel>
                <Select
                  items={NOTICE_CATEGORY_ITEMS}
                  value={category}
                  onValueChange={(val) => {
                    if (val) setCategory(val as NoticeCategory)
                  }}
                >
                  <SelectTrigger
                    id="notice-category"
                    aria-label="Notice category"
                    className="h-10 w-full text-sm"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {NOTICE_CATEGORIES.map((cat) => (
                      <SelectItem key={cat} value={cat}>
                        {cat}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>

              <Field>
                <FieldLabel htmlFor="notice-title" className="text-xs font-semibold text-primary">
                  Title
                </FieldLabel>
                <Input
                  id="notice-title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Semester I Welfare Aid Extension"
                  maxLength={160}
                  required
                  className="h-10 text-base md:text-sm"
                />
              </Field>

              <Field>
                <FieldLabel htmlFor="notice-summary" className="text-xs font-semibold text-primary">
                  Summary
                </FieldLabel>
                <Textarea
                  id="notice-summary"
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  placeholder="Provide clear, non-sensitive campus announcement details..."
                  rows={5}
                  maxLength={600}
                  required
                  className="text-base md:text-sm"
                />
                <FieldDescription className="text-right font-mono text-xs tabular-nums">
                  {summary.length} / 600
                </FieldDescription>
              </Field>

              <div className="flex items-center justify-between gap-3 rounded-md border border-border bg-muted/60 p-3">
                <Label htmlFor="notice-pinned" className="cursor-pointer text-xs font-semibold text-primary">
                  Pin announcement to top of public board
                </Label>
                <Switch
                  id="notice-pinned"
                  checked={isPinned}
                  onCheckedChange={(checked) => setIsPinned(Boolean(checked))}
                />
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-border pt-4">
                <Button
                  type="button"
                  variant="outline"
                  className="h-9 cursor-pointer px-4 text-xs sm:h-10 sm:text-sm"
                  onClick={() => setDrawerOpen(false)}
                  disabled={saving}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  className="h-9 cursor-pointer px-4 text-xs font-semibold sm:h-10 sm:text-sm"
                  disabled={saving}
                >
                  {saving ? (
                    <Spinner className="size-4" />
                  ) : editingNotice ? (
                    "Save Notice"
                  ) : (
                    "Publish Notice"
                  )}
                </Button>
              </div>
            </form>
          </ScrollArea>
        </SheetContent>
      </Sheet>

      <AlertDialog open={Boolean(deleteTarget)} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="text-base font-bold text-primary">
              Remove this campus notice?
            </AlertDialogTitle>
            <AlertDialogDescription className="text-sm">
              <strong>{deleteTarget?.title}</strong> will be removed immediately from the public
              campus notice board and student dashboard.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="min-h-9 text-xs">Keep Notice</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => void handleConfirmDelete()}
              className="min-h-9 text-xs font-semibold"
            >
              Yes, Remove Notice
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
