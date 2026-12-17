"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import {
  CheckCircleIcon,
  LockSimpleIcon,
  PencilSimpleIcon,
  WarningCircleIcon,
  XIcon,
} from "@phosphor-icons/react"
import { toast } from "sonner"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"
import { Textarea } from "@/components/ui/textarea"
import type { IntakeCheckResult, ServiceRequest } from "@/lib/types"

export function RequestDetailEditor({
  requestItem,
  canEdit,
  isOwner,
}: {
  requestItem: ServiceRequest
  canEdit: boolean
  isOwner: boolean
}) {
  const router = useRouter()
  const [editing, setEditing] = React.useState(false)
  const [title, setTitle] = React.useState(requestItem.title)
  const [description, setDescription] = React.useState(requestItem.description)
  const [saving, setSaving] = React.useState(false)
  const [checkingPii, setCheckingPii] = React.useState(false)
  const [piiResult, setPiiResult] = React.useState<IntakeCheckResult | null>(null)
  const [error, setError] = React.useState<string | null>(null)

  function openEditor() {
    setTitle(requestItem.title)
    setDescription(requestItem.description)
    setPiiResult(null)
    setError(null)
    setEditing(true)
  }

  async function runPiiCheck() {
    setError(null)
    if (title.trim().length < 4 || description.trim().length < 10) {
      setError("Title must be at least 4 characters and description at least 10 characters.")
      return
    }
    setCheckingPii(true)
    try {
      const res = await fetch("/api/ai/intake-check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, description }),
      })
      const data = await res.json()
      if (!res.ok) {
        setError(data.error ?? "Unable to check draft")
        return
      }
      setPiiResult(data.result as IntakeCheckResult)
    } catch {
      setError("Unable to reach privacy assistant.")
    } finally {
      setCheckingPii(false)
    }
  }

  async function handleSave(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError(null)
    if (title.trim().length < 4 || description.trim().length < 10) {
      setError("Title must be at least 4 characters and description at least 10 characters.")
      return
    }
    setSaving(true)
    try {
      const res = await fetch(`/api/requests/${requestItem.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim(),
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        setError(data.error ?? "Unable to update request")
        return
      }
      toast.success(`Updated ${requestItem.reference_code}`)
      setEditing(false)
      router.refresh()
    } catch {
      setError("Network error while saving changes.")
    } finally {
      setSaving(false)
    }
  }

  if (!editing) {
    return (
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-primary">Description</h2>
          {canEdit ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-8 cursor-pointer gap-1.5 px-3 text-xs font-medium text-primary print:hidden"
              onClick={openEditor}
            >
              <PencilSimpleIcon className="size-3.5" aria-hidden="true" />
              Edit Request
            </Button>
          ) : isOwner ? (
            <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground print:hidden">
              <LockSimpleIcon className="size-3.5 shrink-0" aria-hidden="true" />
              {requestItem.status === "Approved"
                ? "Finalized — request approved"
                : requestItem.status === "Rejected"
                  ? "Finalized — decision recorded"
                  : "Editing locked during officer review"}
            </span>
          ) : null}
        </div>
        <p className="max-w-2xl whitespace-pre-wrap text-sm leading-relaxed text-foreground/90">
          {requestItem.description}
        </p>
      </div>
    )
  }

  return (
    <form onSubmit={handleSave} className="space-y-4 print:hidden" noValidate>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-bold text-primary">Edit Submitted Request</h2>
        <Button
          type="button"
          variant="ghost"
          size="xs"
          onClick={() => setEditing(false)}
          className="h-7 cursor-pointer gap-1 px-2 text-xs text-muted-foreground"
        >
          <XIcon className="size-3.5" aria-hidden="true" />
          Cancel
        </Button>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertDescription className="text-xs">{error}</AlertDescription>
        </Alert>
      )}

      <Field>
        <FieldLabel htmlFor="edit-title" className="text-xs font-semibold text-primary">
          Request Title
        </FieldLabel>
        <Input
          id="edit-title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={140}
          required
          className="h-10 text-base md:text-sm"
        />
      </Field>

      <Field>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <FieldLabel htmlFor="edit-description" className="text-xs font-semibold text-primary">
            Request Details
          </FieldLabel>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-8 cursor-pointer gap-1.5 px-3 text-xs font-medium text-primary"
            onClick={() => void runPiiCheck()}
            disabled={checkingPii}
          >
            {checkingPii ? <Spinner className="size-3.5" /> : "Check Privacy & Draft"}
          </Button>
        </div>
        <Textarea
          id="edit-description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={5}
          maxLength={2000}
          required
          className="text-base md:text-sm"
        />
        <FieldDescription className="text-right font-mono text-xs tabular-nums">
          {description.length} / 2000
        </FieldDescription>
      </Field>

      {piiResult && (
        <Alert
          className={
            piiResult.hasSensitiveWarning
              ? "border-warning/35 bg-warning-surface text-foreground"
              : "border-success/35 bg-success-surface text-foreground"
          }
        >
          {piiResult.hasSensitiveWarning ? (
            <WarningCircleIcon className="size-4 text-warning" weight="bold" aria-hidden="true" />
          ) : (
            <CheckCircleIcon className="size-4 text-success" weight="bold" aria-hidden="true" />
          )}
          <AlertTitle className="text-xs font-bold text-primary">
            {piiResult.hasSensitiveWarning
              ? "Sensitive Information Detected"
              : "Updated Draft Looks Good"}
          </AlertTitle>
          <AlertDescription className="mt-1 space-y-1.5 text-xs text-foreground/90">
            <p>{piiResult.guidance}</p>
            {piiResult.warnings.length > 0 && (
              <ul className="list-disc space-y-0.5 pl-4">
                {piiResult.warnings.map((w) => (
                  <li key={w}>{w}</li>
                ))}
              </ul>
            )}
          </AlertDescription>
        </Alert>
      )}

      <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
        <Button
          type="button"
          variant="outline"
          className="h-9 cursor-pointer px-4 text-xs sm:h-10 sm:text-sm"
          onClick={() => setEditing(false)}
          disabled={saving}
        >
          Cancel
        </Button>
        <Button
          type="submit"
          className="h-9 cursor-pointer gap-2 px-4 text-xs font-semibold sm:h-10 sm:text-sm"
          disabled={saving}
        >
          {saving ? <Spinner className="size-4" /> : "Save Changes"}
        </Button>
      </div>
    </form>
  )
}
