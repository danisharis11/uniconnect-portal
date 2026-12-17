import Link from "next/link"

import { Button } from "@/components/ui/button"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
} from "@/components/ui/empty"

export default function NotFound() {
  return (
    <div className="flex min-h-[60dvh] items-center justify-center px-4 py-8 sm:min-h-[70dvh] sm:py-16">
      <Empty className="max-w-md border border-border bg-card px-4 py-8 sm:px-6 sm:py-12">
        <EmptyHeader>
          <h1 data-slot="empty-title" className="font-heading text-lg font-bold text-primary">
            Page Not Found (404)
          </h1>
          <EmptyDescription className="text-xs sm:text-sm">
            The portal page or service request link you requested does not exist or cannot be
            accessed.
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <div className="flex flex-wrap justify-center gap-2">
            <Button
              className="min-h-11 px-4 text-xs font-medium md:h-9 md:min-h-0 sm:text-sm"
              render={<Link href="/dashboard" />}
              nativeButton={false}
            >
              Student Dashboard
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
