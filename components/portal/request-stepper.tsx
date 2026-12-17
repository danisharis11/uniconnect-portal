import { CheckIcon, XIcon } from "@phosphor-icons/react/dist/ssr"
import { cn } from "cn"

import type { RequestStatus } from "@/lib/types"

const STEPS = [
  { key: "Submitted", label: "Submitted" },
  { key: "Under Review", label: "Under Review" },
  { key: "Decision", label: "Final Decision" },
] as const

function getActiveStep(status: RequestStatus): number {
  if (status === "Submitted") return 0
  if (status === "Under Review") return 1
  return 2
}

export function RequestStepper({ status }: { status: RequestStatus }) {
  const activeStep = getActiveStep(status)
  const isRejected = status === "Rejected"

  return (
    <ol
      className="flex flex-col sm:flex-row sm:items-center sm:gap-4"
      aria-label="Request progress"
    >
      {STEPS.map((step, index) => {
        const isFinalRejected = isRejected && index === 2
        const done = index < activeStep || (index === 2 && activeStep === 2)
        const current = index === activeStep
        const label = index === 2 && activeStep === 2 ? status : step.label

        const stateText = isFinalRejected
          ? "Rejected"
          : done
            ? "Completed"
            : current
              ? "Current stage"
              : "Pending"

        const connectorTone =
          index < activeStep
            ? isRejected && index === 1
              ? "bg-destructive/40"
              : "bg-success/50"
            : "bg-border"

        return (
          <li
            key={step.key}
            aria-current={current ? "step" : undefined}
            className="flex flex-1 flex-col sm:flex-row sm:items-center sm:gap-3"
          >
            <div className="flex items-center gap-3">
              <div
                className={cn(
                  "flex size-8 shrink-0 items-center justify-center rounded-md border text-xs font-bold transition-colors",
                  isFinalRejected
                    ? "border-destructive bg-destructive text-white dark:text-[#0B1929]"
                    : done
                      ? "border-success bg-success text-white dark:text-[#0B1929]"
                      : current
                        ? "border-secondary bg-secondary text-secondary-foreground"
                        : "border-border bg-muted text-muted-foreground"
                )}
              >
                {isFinalRejected ? (
                  <XIcon className="size-4" weight="bold" aria-hidden="true" />
                ) : done ? (
                  <CheckIcon className="size-4" weight="bold" aria-hidden="true" />
                ) : (
                  <span className="font-mono tabular-nums">{index + 1}</span>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p
                  className={cn(
                    "text-sm font-semibold",
                    current || done ? "text-primary" : "text-muted-foreground"
                  )}
                >
                  {label}
                </p>
                <p className="text-xs text-muted-foreground">{stateText}</p>
              </div>
            </div>

            {index < STEPS.length - 1 && (
              <>
                <div
                  className={cn("my-1.5 ml-4 h-5 w-px sm:hidden", connectorTone)}
                  aria-hidden="true"
                />
                <div
                  className={cn("hidden h-px flex-1 sm:block", connectorTone)}
                  aria-hidden="true"
                />
              </>
            )}
          </li>
        )
      })}
    </ol>
  )
}
