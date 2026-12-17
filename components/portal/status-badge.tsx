import {
  CheckCircleIcon,
  ClockIcon,
  XCircleIcon,
} from "@phosphor-icons/react/dist/ssr"
import { cn } from "cn"

import type { AuditOutcome, RequestStatus } from "@/lib/types"

export type SemanticTone = "success" | "warning" | "destructive" | "neutral"

const TONE_STYLES: Record<SemanticTone, string> = {
  success: "bg-success-surface text-success border-success/25",
  warning: "bg-warning-surface text-warning border-warning/25",
  destructive: "bg-danger-surface text-destructive border-destructive/25",
  neutral: "bg-muted text-accent-foreground border-border",
}

export function StatusBadge({
  tone,
  label,
  mono = false,
  className,
}: {
  tone: SemanticTone
  label: string
  mono?: boolean
  className?: string
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 border px-2 py-0.5 text-xs font-medium whitespace-nowrap",
        mono && "font-mono tracking-[0.02em]",
        TONE_STYLES[tone],
        className
      )}
    >
      {tone === "success" && <CheckCircleIcon className="size-3.5 shrink-0" aria-hidden="true" />}
      {tone === "warning" && <ClockIcon className="size-3.5 shrink-0" aria-hidden="true" />}
      {tone === "destructive" && <XCircleIcon className="size-3.5 shrink-0" aria-hidden="true" />}
      <span>{label}</span>
    </span>
  )
}

export function getRequestStatusTone(status: RequestStatus): SemanticTone {
  if (status === "Approved") return "success"
  if (status === "Under Review") return "warning"
  if (status === "Rejected") return "destructive"
  return "neutral"
}

export function RequestStatusBadge({
  status,
  className,
}: {
  status: RequestStatus
  className?: string
}) {
  return <StatusBadge tone={getRequestStatusTone(status)} label={status} className={className} />
}

export function getAuditOutcomeTone(outcome: AuditOutcome): SemanticTone {
  if (outcome === "ALLOWED") return "success"
  if (outcome === "FAILED") return "warning"
  return "destructive"
}

export function AuditOutcomeBadge({
  outcome,
  className,
}: {
  outcome: AuditOutcome
  className?: string
}) {
  return (
    <StatusBadge
      tone={getAuditOutcomeTone(outcome)}
      label={outcome}
      mono
      className={className}
    />
  )
}
