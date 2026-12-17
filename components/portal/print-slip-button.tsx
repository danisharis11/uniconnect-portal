"use client"

import { PrinterIcon } from "@phosphor-icons/react"

import { Button } from "@/components/ui/button"

export function PrintSlipButton() {
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      className="min-h-11 cursor-pointer gap-1.5 bg-background px-3.5 text-xs font-medium text-primary md:h-9 md:min-h-0 print:hidden"
      onClick={() => window.print()}
    >
      <PrinterIcon className="size-4" aria-hidden="true" />
      <span>Print Slip</span>
    </Button>
  )
}
