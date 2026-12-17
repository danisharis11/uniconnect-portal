"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  CheckCircleIcon,
  UploadSimpleIcon,
  WarningCircleIcon,
  XIcon,
} from "@phosphor-icons/react"
import { toast } from "sonner"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Spinner } from "@/components/ui/spinner"
import { Textarea } from "@/components/ui/textarea"
import type { IntakeCheckResult, RequestCategory } from "@/lib/types"
import { MAX_DOCUMENT_BYTES, REQUEST_CATEGORIES } from "@/lib/validators/schemas"

const DRAFT_STORAGE_KEY = "uc_new_request_draft"
const ALLOWED_MIME_TYPES = new Set(["application/pdf", "image/png", "image/jpeg"])
const subscribeDraft = () => () => {}

const CATEGORY_UPLOAD_PROMPT: Record<RequestCategory, string> = {
  "Medical Leave": "Choose a clinic medical certificate slip (PDF or image)",
  "Welfare Aid": "Choose welfare receipts or supporting financial document",
  "Academic Appeal": "Choose an appeal letter or supporting academic record",
  "Document Verification": "Choose a confirmation form or supporting document",
  "IT Account": "Choose a screenshot or supporting account document",
}

function detectLocalPiiWarnings(text: string): string[] {
  const warnings: string[] = []
  if (/\b\d{6}-?\d{2}-?\d{4}\b/.test(text)) {
    warnings.push("Possible MyKad / IC number detected. Remove full IC numbers from text fields.")
  }
  if (/(?:password|kata\s*laluan|pin\s*number|passcode)\s*[:=\-]\s*\S+/i.test(text)) {
    warnings.push("Possible password or PIN disclosure detected. Never share login credentials.")
  }
  if (/\b(?:\d{4}[\s-]?){3}\d{4}\b/.test(text)) {
    warnings.push("Possible 16-digit payment card number detected. Remove card numbers before submitting.")
  }
  return warnings
}

function readDraftRaw(): string | null {
  if (typeof window === "undefined") return null
  try {
    return window.sessionStorage.getItem(DRAFT_STORAGE_KEY)
  } catch {
    return null
  }
}

interface SavedDraft {
  category?: RequestCategory
  title?: string
  description?: string
}

function formatBytes(bytes: number): string {
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
  }
  return `${Math.max(1, Math.round(bytes / 1024))} KB`
}

const CATEGORY_ITEMS = Object.fromEntries(REQUEST_CATEGORIES.map((c) => [c, c]))

export function NewRequestForm({
  initialCategory = "Medical Leave",
}: {
  initialCategory?: RequestCategory
}) {
  const router = useRouter()
  const fileInputRef = React.useRef<HTMLInputElement | null>(null)
  const [category, setCategory] = React.useState<RequestCategory>(initialCategory)
  const [title, setTitle] = React.useState("")
  const [description, setDescription] = React.useState("")
  const [file, setFile] = React.useState<File | null>(null)
  const [fileError, setFileError] = React.useState<string | null>(null)
  const [aiResult, setAiResult] = React.useState<IntakeCheckResult | null>(null)
  const [localPiiWarnings, setLocalPiiWarnings] = React.useState<string[]>([])
  const [piiAcknowledged, setPiiAcknowledged] = React.useState(false)
  const [checkingAi, setCheckingAi] = React.useState(false)
  const [submitStage, setSubmitStage] = React.useState<string | null>(null)
  const [error, setError] = React.useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string>>({})
  const [draftDismissed, setDraftDismissed] = React.useState(false)

  const rawSavedDraft = React.useSyncExternalStore(subscribeDraft, readDraftRaw, () => null)
  const savedDraft = React.useMemo<SavedDraft | null>(() => {
    if (!rawSavedDraft) return null
    try {
      const parsed = JSON.parse(rawSavedDraft) as SavedDraft
      if (!parsed.title?.trim() && !parsed.description?.trim()) return null
      return parsed
    } catch {
      return null
    }
  }, [rawSavedDraft])

  React.useEffect(() => {
    try {
      if (!title.trim() && !description.trim()) {
        return
      }
      window.sessionStorage.setItem(
        DRAFT_STORAGE_KEY,
        JSON.stringify({ category, title, description })
      )
    } catch {
      // Ignore storage quota issues.
    }
  }, [category, title, description])

  const showRestoreBanner =
    Boolean(savedDraft) && !draftDismissed && !title.trim() && !description.trim()

  function restoreDraft() {
    if (!savedDraft) return
    if (savedDraft.category && REQUEST_CATEGORIES.includes(savedDraft.category)) {
      setCategory(savedDraft.category)
    }
    if (typeof savedDraft.title === "string") setTitle(savedDraft.title)
    if (typeof savedDraft.description === "string") setDescription(savedDraft.description)
    setDraftDismissed(true)
    toast.info("Previous draft restored")
  }

  function discardDraft() {
    setDraftDismissed(true)
    try {
      window.sessionStorage.removeItem(DRAFT_STORAGE_KEY)
    } catch {
      // Ignore storage access errors.
    }
  }

  function clearFile() {
    setFile(null)
    setFileError(null)
    if (fileInputRef.current) {
      fileInputRef.current.value = ""
    }
  }

  function handleFileChange(nextFile: File | null) {
    setFileError(null)
    if (!nextFile) {
      setFile(null)
      return
    }
    if (!ALLOWED_MIME_TYPES.has(nextFile.type)) {
      setFile(null)
      setFileError("Unsupported file type. Choose a PDF, PNG, or JPEG document.")
      if (fileInputRef.current) fileInputRef.current.value = ""
      return
    }
    if (nextFile.size > MAX_DOCUMENT_BYTES) {
      setFile(null)
      setFileError(`File is ${formatBytes(nextFile.size)} and exceeds the 5 MB limit.`)
      if (fileInputRef.current) fileInputRef.current.value = ""
      return
    }
    setFile(nextFile)
  }

  function scanLocalPii(nextText = `${title}\n${description}`) {
    const warnings = detectLocalPiiWarnings(nextText)
    setLocalPiiWarnings(warnings)
    return warnings
  }

  async function runPrivacyCheck() {
    setError(null)
    if (title.trim().length < 4 || description.trim().length < 10) {
      setError("Enter a title (4+ characters) and description (10+ characters) before running the check.")
      return
    }
    setCheckingAi(true)
    try {
      const res = await fetch("/api/ai/intake-check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, description }),
      })
      const data = await res.json()
      if (!res.ok) {
        setError(data.error ?? "Unable to run privacy check")
        return
      }
      setAiResult(data.result as IntakeCheckResult)
    } catch {
      setError("Unable to reach privacy assistant.")
    } finally {
      setCheckingAi(false)
    }
  }

  async function submitConfirmedRequest() {
    setSubmitStage("1/2 Creating request...")
    try {
      const createRes = await fetch("/api/requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ category, title: title.trim(), description: description.trim() }),
      })
      const createData = await createRes.json()
      if (!createRes.ok) {
        setError(createData.error ?? "Failed to create service request")
        return
      }

      const createdId = createData.request.id as string
      window.sessionStorage.removeItem(DRAFT_STORAGE_KEY)

      if (file) {
        setSubmitStage("2/2 Verifying & uploading document...")
        const formData = new FormData()
        formData.append("requestId", createdId)
        formData.append("file", file)

        const uploadRes = await fetch("/api/documents/upload", {
          method: "POST",
          body: formData,
        })
        if (!uploadRes.ok) {
          const uploadErr = await uploadRes.json()
          toast.warning(
            `Ticket ${createData.request.reference_code} created, but upload failed: ${uploadErr.error}. You can re-attach the file on the request page.`
          )
          router.push(`/requests/${createdId}`)
          return
        }
      }

      toast.success(`Submitted ${createData.request.reference_code}`)
      router.push(`/requests/${createdId}`)
      router.refresh()
    } catch {
      setError("Network error while submitting request.")
    } finally {
      setSubmitStage(null)
    }
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError(null)

    const nextFieldErrors: Record<string, string> = {}
    if (title.trim().length < 4) {
      nextFieldErrors.title = "Enter a descriptive request title (at least 4 characters)."
    }
    if (description.trim().length < 10) {
      nextFieldErrors.description = "Enter request details (at least 10 characters)."
    }
    if (Object.keys(nextFieldErrors).length > 0) {
      setFieldErrors(nextFieldErrors)
      setError("Please review the highlighted fields before submitting.")
      return
    }
    setFieldErrors({})

    if (file && file.size > MAX_DOCUMENT_BYTES) {
      setFileError("Attached file exceeds the 5 MB limit.")
      return
    }

    const detected = scanLocalPii()
    if (detected.length > 0 && !piiAcknowledged) {
      return
    }

    await submitConfirmedRequest()
  }

  const submitting = submitStage !== null

  return (
    <form onSubmit={handleSubmit} className="space-y-4 sm:space-y-5" noValidate>
      {error && (
        <Alert id="request-form-error" variant="destructive">
          <AlertTitle className="text-xs font-bold">Submission Issue</AlertTitle>
          <AlertDescription className="text-xs">{error}</AlertDescription>
        </Alert>
      )}

      {showRestoreBanner && (
        <Alert className="border-secondary/40 bg-muted">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-medium text-accent-foreground">
              An unsaved draft from this session is available.
            </span>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                size="xs"
                variant="default"
                className="min-h-10 cursor-pointer px-3 text-xs md:h-7 md:min-h-0"
                onClick={restoreDraft}
              >
                Restore Draft
              </Button>
              <Button
                type="button"
                size="xs"
                variant="ghost"
                className="min-h-10 cursor-pointer px-2.5 text-xs md:h-7 md:min-h-0"
                onClick={discardDraft}
              >
                Dismiss
              </Button>
            </div>
          </div>
        </Alert>
      )}

      <div className="grid gap-3 sm:grid-cols-2 sm:gap-4">
        <Field>
          <FieldLabel htmlFor="category" className="text-xs font-semibold text-primary">
            Service Category
          </FieldLabel>
          <Select
            items={CATEGORY_ITEMS}
            value={category}
            onValueChange={(val) => {
              if (val) setCategory(val as RequestCategory)
            }}
          >
            <SelectTrigger id="category" aria-label="Service Category" className="h-11 w-full text-sm md:h-10">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {REQUEST_CATEGORIES.map((cat) => (
                <SelectItem key={cat} value={cat}>
                  {cat}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>

        <Field>
          <FieldLabel htmlFor="title" className="text-xs font-semibold text-primary">
            Request Title
          </FieldLabel>
          <Input
            id="title"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value)
              setPiiAcknowledged(false)
              setFieldErrors((prev) => {
                if (!prev.title) return prev
                const next = { ...prev }
                delete next.title
                return next
              })
            }}
            placeholder="e.g., Medical leave MC-2026 submission"
            maxLength={140}
            aria-invalid={Boolean(fieldErrors.title)}
            aria-describedby={fieldErrors.title ? "title-error" : undefined}
            required
            className="h-11 text-base md:h-10 md:text-sm"
          />
          {fieldErrors.title && <FieldError id="title-error">{fieldErrors.title}</FieldError>}
        </Field>
      </div>

      <Field>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <FieldLabel htmlFor="description" className="text-xs font-semibold text-primary">
            Request Details
          </FieldLabel>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="min-h-10 cursor-pointer gap-1.5 px-3 text-xs font-medium text-primary md:h-8 md:min-h-0"
            onClick={() => void runPrivacyCheck()}
            disabled={checkingAi}
          >
            {checkingAi ? <Spinner className="size-3.5" /> : "Check Privacy & Draft"}
          </Button>
        </div>
        <Textarea
          id="description"
          value={description}
          onChange={(e) => {
            setDescription(e.target.value)
            setPiiAcknowledged(false)
            setFieldErrors((prev) => {
              if (!prev.description) return prev
              const next = { ...prev }
              delete next.description
              return next
            })
          }}
          onBlur={() => scanLocalPii()}
          placeholder="Explain your request clearly. Avoid typing full IC numbers or passwords."
          rows={5}
          maxLength={2000}
          aria-invalid={Boolean(fieldErrors.description)}
          aria-describedby={
            fieldErrors.description ? "description-helper description-error" : "description-helper"
          }
          required
          className="text-base md:text-sm"
        />
        <FieldDescription
          id="description-helper"
          className="flex flex-wrap items-center justify-between gap-2 text-xs"
        >
          <span>
            Automatic on-device privacy check runs before submit. Uploaded files never leave
            UniConnect servers.
          </span>
          <span className="font-mono tabular-nums">{description.length} / 2000</span>
        </FieldDescription>
        {fieldErrors.description && (
          <FieldError id="description-error">{fieldErrors.description}</FieldError>
        )}
      </Field>

      {localPiiWarnings.length > 0 && (
        <Alert className="border-warning/40 bg-warning-surface text-foreground">
          <WarningCircleIcon className="size-4 text-warning" weight="bold" aria-hidden="true" />
          <AlertTitle className="text-xs font-bold text-primary">
            Sensitive Personal Data Detected
          </AlertTitle>
          <AlertDescription className="mt-1 space-y-2.5 text-xs text-foreground">
            <ul className="list-disc space-y-1 pl-4">
              {localPiiWarnings.map((warning) => (
                <li key={warning}>{warning}</li>
              ))}
            </ul>
            <p className="text-muted-foreground">
              For your privacy, attach clinic slips or official IDs as private files below instead
              of typing sensitive numbers in text.
            </p>
            {!piiAcknowledged && (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="min-h-10 cursor-pointer bg-background px-3 text-xs font-semibold text-primary md:h-8 md:min-h-0"
                  onClick={() => {
                    document.getElementById("description")?.focus()
                  }}
                >
                  Keep Editing
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="default"
                  disabled={submitting}
                  className="min-h-10 cursor-pointer px-3 text-xs font-semibold md:h-8 md:min-h-0"
                  onClick={() => {
                    setPiiAcknowledged(true)
                    void submitConfirmedRequest()
                  }}
                >
                  Submit Anyway
                </Button>
              </div>
            )}
          </AlertDescription>
        </Alert>
      )}

      {aiResult && (
        <Alert
          className={
            aiResult.hasSensitiveWarning
              ? "border-warning/35 bg-warning-surface text-foreground"
              : "border-success/35 bg-success-surface text-foreground"
          }
        >
          {aiResult.hasSensitiveWarning ? (
            <WarningCircleIcon className="size-4 text-warning" weight="bold" aria-hidden="true" />
          ) : (
            <CheckCircleIcon className="size-4 text-success" weight="bold" aria-hidden="true" />
          )}
          <AlertTitle className="text-xs font-bold text-primary">
            {aiResult.hasSensitiveWarning ? "Sensitive Information Detected" : "Draft Looks Good"}
          </AlertTitle>
          <AlertDescription className="mt-1 space-y-2 text-xs text-foreground/90">
            <p>{aiResult.guidance}</p>
            {aiResult.warnings.length > 0 && (
              <ul className="list-disc space-y-0.5 pl-4">
                {aiResult.warnings.map((w) => (
                  <li key={w}>{w}</li>
                ))}
              </ul>
            )}
            {aiResult.suggestedCategory && aiResult.suggestedCategory !== category && (
              <div className="flex flex-wrap items-center gap-2 border-t border-border/60 pt-2">
                <span>
                  Suggested category: <strong>{aiResult.suggestedCategory}</strong>
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="xs"
                  className="min-h-10 cursor-pointer bg-background px-3 text-xs font-medium text-primary md:h-7 md:min-h-0"
                  onClick={() => {
                    setCategory(aiResult.suggestedCategory)
                    toast.info(`Category updated to ${aiResult.suggestedCategory}`)
                  }}
                >
                  Apply Suggestion
                </Button>
              </div>
            )}
          </AlertDescription>
        </Alert>
      )}

      <Field>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <FieldLabel htmlFor="attachment" className="text-xs font-semibold text-primary">
            Supporting Document (Optional, PDF / PNG / JPEG up to 5 MB)
          </FieldLabel>
          {file && (
            <Button
              type="button"
              variant="ghost"
              size="xs"
              onClick={clearFile}
              className="min-h-10 cursor-pointer gap-1 px-2.5 text-xs text-destructive hover:text-destructive md:h-7 md:min-h-0"
            >
              <XIcon className="size-3.5" aria-hidden="true" />
              Remove File
            </Button>
          )}
        </div>
        <label
          htmlFor="attachment"
          className="flex min-h-28 cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed border-border bg-muted/45 px-4 py-6 text-center transition-colors focus-within:border-ring focus-within:ring-2 focus-within:ring-ring hover:border-secondary hover:bg-muted/75"
        >
          <UploadSimpleIcon className="size-5 text-primary" aria-hidden="true" />
          <span className="mt-2 max-w-full text-sm font-semibold wrap-anywhere text-primary">
            {file ? file.name : CATEGORY_UPLOAD_PROMPT[category]}
          </span>
          <span className="mt-1 text-xs text-muted-foreground">
            {file
              ? `${formatBytes(file.size)} · Ready to upload`
              : "Private file — visible only to you and assigned Student Services staff"}
          </span>
          <input
            ref={fileInputRef}
            id="attachment"
            type="file"
            accept="application/pdf,image/png,image/jpeg"
            className="sr-only"
            onChange={(e) => handleFileChange(e.target.files?.[0] ?? null)}
          />
        </label>
        {fileError && (
          <p role="alert" className="text-xs font-medium text-destructive">
            {fileError}
          </p>
        )}
      </Field>

      <div className="flex flex-col-reverse gap-2 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-end">
        <Button
          variant="outline"
          className="h-11 w-full cursor-pointer px-4 text-sm sm:w-auto md:h-10"
          render={<Link href="/dashboard" />}
          nativeButton={false}
        >
          Cancel
        </Button>
        <Button
          type="submit"
          className="h-11 w-full cursor-pointer gap-2 px-5 text-sm font-semibold sm:w-auto md:h-10"
          disabled={submitting}
        >
          {submitting ? (
            <>
              <Spinner className="size-4" />
              <span>{submitStage}</span>
            </>
          ) : (
            "Submit Request"
          )}
        </Button>
      </div>
    </form>
  )
}
