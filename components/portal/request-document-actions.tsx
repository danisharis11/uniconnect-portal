"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import {
  ArrowSquareOutIcon,
  ClockIcon,
  DownloadSimpleIcon,
  EyeIcon,
  FileImageIcon,
  FilePdfIcon,
  LockKeyIcon,
  UploadSimpleIcon,
  XIcon,
} from "@phosphor-icons/react"
import { toast } from "sonner"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Item, ItemContent, ItemDescription, ItemMedia, ItemTitle } from "@/components/ui/item"
import { Progress } from "@/components/ui/progress"
import { Spinner } from "@/components/ui/spinner"
import type { ServiceRequest } from "@/lib/types"

const SIGNED_TTL_SECONDS = 60

export function RequestDocumentActions({
  requestItem,
  canUpload,
}: {
  requestItem: ServiceRequest
  canUpload: boolean
}) {
  const router = useRouter()
  const [issuing, setIssuing] = React.useState(false)
  const [uploading, setUploading] = React.useState(false)
  const [activeSignedUrl, setActiveSignedUrl] = React.useState<string | null>(null)
  const [showPreview, setShowPreview] = React.useState(false)
  const [linkExpired, setLinkExpired] = React.useState(false)
  const [linkSecondsLeft, setLinkSecondsLeft] = React.useState(0)
  const [liveAnnouncement, setLiveAnnouncement] = React.useState("")

  const hasActiveLink = Boolean(activeSignedUrl)

  React.useEffect(() => {
    if (!hasActiveLink) return
    const timer = window.setInterval(() => {
      setLinkSecondsLeft((prev) => {
        if (prev === 16) {
          setLiveAnnouncement("Temporary document link expires in 15 seconds.")
        }
        if (prev <= 1) {
          setActiveSignedUrl(null)
          setShowPreview(false)
          setLinkExpired(true)
          setLiveAnnouncement("Temporary 60-second document link expired.")
          return 0
        }
        return prev - 1
      })
    }, 1000)
    return () => window.clearInterval(timer)
  }, [hasActiveLink])

  async function issueSignedUrl(mode: "preview" | "download") {
    setIssuing(true)
    setLinkExpired(false)
    try {
      const res = await fetch(`/api/documents/${requestItem.id}/signed-url`)
      const data = await res.json()
      if (!res.ok || !data.signedUrl) {
        toast.error(data.error ?? "Unable to issue signed link")
        return
      }
      const signedUrl = data.signedUrl as string
      setActiveSignedUrl(signedUrl)
      setLinkSecondsLeft(SIGNED_TTL_SECONDS)
      setLiveAnnouncement("Temporary 60-second document link ready.")

      const isPdfDoc = requestItem.attachment_mime === "application/pdf"
      if (mode === "preview" && !isPdfDoc) {
        setShowPreview(true)
        toast.success("Temporary 60-second preview ready")
      } else {
        setShowPreview(false)
        toast.success(
          isPdfDoc
            ? "Opening PDF via temporary 60-second link"
            : "Opening temporary 60-second download link"
        )
        window.open(signedUrl, "_blank", "noopener,noreferrer")
      }
    } catch {
      toast.error("Failed to request signed document URL")
    } finally {
      setIssuing(false)
    }
  }

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setUploading(true)
    try {
      const formData = new FormData()
      formData.append("requestId", requestItem.id)
      formData.append("file", file)
      const res = await fetch("/api/documents/upload", { method: "POST", body: formData })
      const data = await res.json()
      if (!res.ok) {
        toast.error(data.error ?? "Upload rejected")
        return
      }
      setActiveSignedUrl(null)
      setShowPreview(false)
      setLinkSecondsLeft(0)
      toast.success(`Uploaded ${data.attachment.name}`)
      router.refresh()
    } catch {
      toast.error("Network error during upload")
    } finally {
      setUploading(false)
      e.target.value = ""
    }
  }

  if (requestItem.attachment_name) {
    const isImage = requestItem.attachment_mime?.startsWith("image/")
    const isPdf = requestItem.attachment_mime === "application/pdf"
    const progressPct = Math.max(
      0,
      Math.min(100, Math.round((linkSecondsLeft / SIGNED_TTL_SECONDS) * 100))
    )

    return (
      <div className="space-y-3">
        <div className="sr-only" aria-live="polite" aria-atomic="true">
          {liveAnnouncement}
        </div>

        <Item variant="outline" className="justify-between bg-background p-3 sm:p-3.5">
          <div className="flex min-w-0 items-center gap-3">
            <ItemMedia
              variant="icon"
              className="size-9 rounded-md border border-border bg-muted text-primary"
            >
              {isImage ? (
                <FileImageIcon className="size-5" aria-hidden="true" />
              ) : (
                <FilePdfIcon className="size-5" aria-hidden="true" />
              )}
            </ItemMedia>
            <ItemContent className="min-w-0">
              <ItemTitle className="truncate text-sm font-semibold text-primary">
                {requestItem.attachment_name}
              </ItemTitle>
              <ItemDescription className="font-mono text-xs text-muted-foreground tabular-nums">
                {requestItem.attachment_mime} ·{" "}
                {requestItem.attachment_size
                  ? `${Math.max(1, Math.round(requestItem.attachment_size / 1024))} KB`
                  : "Private file"}
              </ItemDescription>
            </ItemContent>
          </div>

          <div className="flex flex-wrap items-center gap-2 print:hidden">
            {isPdf ? (
              <Button
                type="button"
                size="sm"
                className="min-h-11 cursor-pointer gap-1.5 px-3.5 text-xs font-semibold md:h-9 md:min-h-0"
                onClick={() =>
                  activeSignedUrl && linkSecondsLeft > 0
                    ? window.open(activeSignedUrl, "_blank", "noopener,noreferrer")
                    : void issueSignedUrl("preview")
                }
                disabled={issuing}
              >
                {issuing ? (
                  <Spinner className="size-3.5" />
                ) : (
                  <ArrowSquareOutIcon className="size-3.5" aria-hidden="true" />
                )}
                <span>Open PDF (60s)</span>
              </Button>
            ) : (
              <>
                <Button
                  type="button"
                  size="sm"
                  className="min-h-11 cursor-pointer gap-1.5 px-3.5 text-xs font-semibold md:h-9 md:min-h-0"
                  onClick={() =>
                    activeSignedUrl && linkSecondsLeft > 0
                      ? setShowPreview((prev) => !prev)
                      : void issueSignedUrl("preview")
                  }
                  disabled={issuing}
                >
                  {issuing ? (
                    <Spinner className="size-3.5" />
                  ) : (
                    <EyeIcon className="size-3.5" aria-hidden="true" />
                  )}
                  <span>{showPreview && activeSignedUrl ? "Hide Preview" : "Preview"}</span>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="min-h-11 cursor-pointer gap-1.5 px-3.5 text-xs font-medium text-primary md:h-9 md:min-h-0"
                  onClick={() => void issueSignedUrl("download")}
                  disabled={issuing}
                >
                  <DownloadSimpleIcon className="size-3.5" aria-hidden="true" />
                  <span>Download</span>
                </Button>
              </>
            )}

            {canUpload && (
              <label className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-md border border-border bg-background px-3.5 text-xs font-medium text-primary transition-colors focus-within:border-ring focus-within:ring-2 focus-within:ring-ring hover:bg-muted md:h-9 md:min-h-0">
                {uploading ? (
                  <Spinner className="size-3.5" />
                ) : (
                  <UploadSimpleIcon className="size-3.5" aria-hidden="true" />
                )}
                <span>{uploading ? "Replacing..." : "Replace File"}</span>
                <input
                  type="file"
                  accept="application/pdf,image/png,image/jpeg"
                  className="sr-only"
                  onChange={handleFileSelect}
                  disabled={uploading}
                />
              </label>
            )}
          </div>
        </Item>

        {activeSignedUrl && linkSecondsLeft > 0 && (
          <div className="space-y-2.5 rounded-lg border border-border bg-muted/60 p-3.5 text-xs print:hidden">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-mono font-semibold text-primary tabular-nums">
                <ClockIcon className="size-3.5 text-secondary dark:text-primary" aria-hidden="true" />
                Temporary link expires in {linkSecondsLeft}s
              </span>
              <div className="flex items-center gap-3">
                <a
                  href={activeSignedUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-10 items-center gap-1 font-semibold text-primary hover:text-secondary hover:underline md:min-h-0"
                >
                  Open in new tab
                  <ArrowSquareOutIcon className="size-3.5" aria-hidden="true" />
                </a>
                {showPreview && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    onClick={() => setShowPreview(false)}
                    className="min-h-10 cursor-pointer gap-1 px-2 text-xs text-muted-foreground md:h-7 md:min-h-0"
                  >
                    <XIcon className="size-3.5" aria-hidden="true" />
                    Close
                  </Button>
                )}
              </div>
            </div>

            <Progress value={progressPct} className="h-1.5" />

            {showPreview && isImage && (
              <div className="pt-1.5">
                <div className="overflow-hidden rounded-md border border-border bg-background p-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={activeSignedUrl}
                    alt={`Supporting document ${requestItem.attachment_name}`}
                    className="mx-auto max-h-96 w-auto rounded-sm object-contain"
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {linkExpired && !activeSignedUrl && (
          <Alert className="border-warning/35 bg-warning-surface text-foreground print:hidden">
            <AlertDescription className="text-xs text-foreground">
              Your temporary 60-second link has expired. Select {isPdf ? "Open PDF (60s)" : "Preview or Download"} to issue a new signed link.
            </AlertDescription>
          </Alert>
        )}
      </div>
    )
  }

  return (
    <div className="flex flex-col justify-between gap-3 rounded-lg border border-border bg-muted/40 p-3.5 sm:flex-row sm:items-center">
      <div className="flex items-center gap-2 text-xs text-muted-foreground sm:text-sm">
        <LockKeyIcon className="size-4 shrink-0 text-primary" aria-hidden="true" />
        <span>No supporting file attached to this request.</span>
      </div>

      {canUpload && (
        <label className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-md border border-border bg-background px-3.5 text-xs font-semibold text-primary transition-colors focus-within:border-ring focus-within:ring-2 focus-within:ring-ring hover:bg-muted md:h-9 md:min-h-0 print:hidden">
          {uploading ? <Spinner className="size-3.5" /> : <UploadSimpleIcon className="size-3.5" aria-hidden="true" />}
          <span>{uploading ? "Uploading..." : "Attach PDF / Image"}</span>
          <input
            type="file"
            accept="application/pdf,image/png,image/jpeg"
            className="sr-only"
            onChange={handleFileSelect}
            disabled={uploading}
          />
        </label>
      )}
    </div>
  )
}
