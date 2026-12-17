"use client"

import Link from "next/link"

import { Button } from "@/components/ui/button"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
} from "@/components/ui/empty"

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  return (
    <div className="flex min-h-[60dvh] items-center justify-center px-4 py-8 sm:min-h-[70dvh] sm:py-16">
      <Empty className="max-w-md border border-border bg-card px-4 py-8 sm:px-6 sm:py-12">
        <EmptyHeader>
          <h1 data-slot="empty-title" className="font-heading text-lg font-bold text-primary">
            Something Went Wrong
          </h1>
          <EmptyDescription className="text-xs sm:text-sm">
            The request could not be completed. Internal technical details are hidden to protect
            system security.
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <div className="flex flex-wrap justify-center gap-2">
            <Button
              type="button"
              className="min-h-11 px-4 text-xs font-medium md:h-9 md:min-h-0 sm:text-sm"
              onClick={() => reset()}
            >
              Try Again
            </Button>
            <Button
              variant="outline"
              className="min-h-11 px-4 text-xs font-medium md:h-9 md:min-h-0 sm:text-sm"
              render={<Link href="/" />}
              nativeButton={false}
            >
              Back to Home
            </Button>
          </div>
        </EmptyContent>
      </Empty>
    </div>
  )
}
