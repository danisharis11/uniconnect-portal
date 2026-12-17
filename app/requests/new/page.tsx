import type { Metadata } from "next"
import Link from "next/link"
import { redirect } from "next/navigation"

import { NewRequestForm } from "@/components/portal/new-request-form"
import { PortalShell } from "@/components/portal/portal-shell"
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { getAuthenticatedContext } from "@/lib/security/authz"
import type { RequestCategory } from "@/lib/types"
import { REQUEST_CATEGORIES } from "@/lib/validators/schemas"

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: "New Service Request",
}

export default async function NewRequestPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string }>
}) {
  const ctx = await getAuthenticatedContext()
  if (!ctx) {
    redirect("/login")
  }

  const resolvedParams = await searchParams
  const rawCategory = resolvedParams.category
  const initialCategory: RequestCategory | undefined =
    rawCategory && REQUEST_CATEGORIES.includes(rawCategory as RequestCategory)
      ? (rawCategory as RequestCategory)
      : undefined

  return (
    <PortalShell profile={ctx.profile} isAdmin2FAVerified={ctx.isAdmin2FAVerified}>
      <div className="mx-auto max-w-3xl space-y-4 sm:space-y-6">
        <Breadcrumb>
          <BreadcrumbList>
            <BreadcrumbItem>
              <BreadcrumbLink render={<Link href="/" />}>Home</BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbLink render={<Link href="/dashboard" />}>Service Requests</BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage>New Request</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>

        <div>
          <h1 className="text-xl font-bold tracking-tight text-primary sm:text-2xl">
            Submit a Service Request
          </h1>
          <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
            Your request and supporting documents stay private and visible only to you and assigned
            Student Services officers.
          </p>
        </div>

        <Card className="bg-card">
          <CardHeader className="border-b border-border pb-3 sm:pb-4">
            <CardTitle className="text-base font-bold text-primary">
              <h2>Application Form</h2>
            </CardTitle>
            <CardDescription className="text-xs sm:text-sm">
              Choose a service category, describe your request, and optionally attach a supporting
              PDF or image file.
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-2 sm:pt-4">
            <NewRequestForm initialCategory={initialCategory} />
          </CardContent>
        </Card>
      </div>
    </PortalShell>
  )
}
