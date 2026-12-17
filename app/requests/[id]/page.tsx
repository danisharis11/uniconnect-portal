import type { Metadata } from "next"
import Link from "next/link"
import { redirect } from "next/navigation"

import { PortalShell } from "@/components/portal/portal-shell"
import { PrintSlipButton } from "@/components/portal/print-slip-button"
import { RequestDetailEditor } from "@/components/portal/request-detail-editor"
import { RequestDocumentActions } from "@/components/portal/request-document-actions"
import { RequestStepper } from "@/components/portal/request-stepper"
import { RequestStatusBadge } from "@/components/portal/status-badge"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
} from "@/components/ui/empty"
import { Separator } from "@/components/ui/separator"
import { getAuthenticatedContext } from "@/lib/security/authz"
import { createServerSupabase } from "@/lib/supabase/server"
import type { ServiceRequest } from "@/lib/types"
import { uuidParamSchema } from "@/lib/validators/schemas"

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: "Request Details",
}

function formatDetailDate(iso: string): string {
  return new Intl.DateTimeFormat("en-MY", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(iso))
}

export default async function RequestDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const ctx = await getAuthenticatedContext()
  if (!ctx) {
    redirect("/login")
  }

  const { id } = await params
  const isUuid = uuidParamSchema.safeParse(id).success
  const supabase = await createServerSupabase()

  const query = supabase
    .from("service_requests")
    .select(
      "id, reference_code, student_id, category, title, description, status, staff_note, attachment_path, attachment_name, attachment_mime, attachment_size, created_at, updated_at"
    )

  const { data } = await (isUuid
    ? query.eq("id", id)
    : query.eq("reference_code", id.toUpperCase())
  ).maybeSingle()

  const requestItem = data as ServiceRequest | null
  const isAllowed =
    requestItem &&
    (requestItem.student_id === ctx.userId || (ctx.role === "admin" && ctx.isAdmin2FAVerified))

  const backHref = ctx.role === "admin" ? "/admin" : "/dashboard"
  const backLabel = ctx.role === "admin" ? "Staff Queue" : "Service Requests"

  return (
    <PortalShell profile={ctx.profile} isAdmin2FAVerified={ctx.isAdmin2FAVerified}>
      <div className="mx-auto max-w-3xl space-y-4 sm:space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
          <Breadcrumb>
            <BreadcrumbList>
              <BreadcrumbItem>
                <BreadcrumbLink render={<Link href="/" />}>Home</BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbLink render={<Link href={backHref} />}>{backLabel}</BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbPage>
                  {isAllowed && requestItem ? requestItem.reference_code : "Request Details"}
                </BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
          {isAllowed && requestItem && <PrintSlipButton />}
        </div>

        {!isAllowed || !requestItem ? (
          <Empty className="border border-destructive/30 bg-card py-10 sm:py-14">
            <EmptyHeader>
              <h1 data-slot="empty-title" className="font-heading text-lg font-bold text-primary">
                Access Denied — Request Unavailable
              </h1>
              <EmptyDescription className="text-sm">
                This service request does not exist or cannot be accessed with your current
                account.
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <Button
                className="min-h-11 px-4 text-xs font-semibold md:h-10 md:min-h-0 sm:px-5 sm:text-sm"
                render={<Link href={backHref} />}
                nativeButton={false}
              >
                Return to {backLabel}
              </Button>
            </EmptyContent>
          </Empty>
        ) : (
          <Card className="gap-0 overflow-hidden bg-card p-0 shadow-xs">
            {/* UTHM Navy Official Service Request Slip Header */}
            <div className="relative flex flex-wrap items-start justify-between gap-3 overflow-hidden border-b border-dashed border-[#64B5F6]/35 bg-[#102A43] px-4 py-4 text-white sm:px-6 sm:py-5">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-px bg-linear-to-r from-transparent via-[#64B5F6]/50 to-transparent print:hidden"
              />
              <div className="relative z-10 min-w-0 flex-1 space-y-1.5">
                <h1 className="text-lg font-bold tracking-tight text-white sm:text-xl">
                  {requestItem.title}
                </h1>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-xs tabular-nums">
                  <span className="font-semibold text-[#64B5F6]">
                    {requestItem.reference_code}
                  </span>
                  <span aria-hidden="true" className="text-white/50">·</span>
                  <span className="text-white/90">{requestItem.category}</span>
                  <span aria-hidden="true" className="text-white/50">·</span>
                  <span className="text-white/80">
                    Submitted{" "}
                    <time dateTime={requestItem.created_at}>
                      {formatDetailDate(requestItem.created_at)}
                    </time>
                  </span>
                </div>
              </div>
              <RequestStatusBadge status={requestItem.status} className="relative z-10 shrink-0" />
            </div>

              <CardContent className="space-y-5 p-4 sm:p-6">
                <RequestStepper status={requestItem.status} />

                <Separator className="border-dashed" />

                <RequestDetailEditor
                  requestItem={requestItem}
                  isOwner={requestItem.student_id === ctx.userId}
                  canEdit={
                    requestItem.student_id === ctx.userId && requestItem.status === "Submitted"
                  }
                />

                {requestItem.staff_note && (
                  <Alert className="border-secondary/40 bg-muted">
                    <AlertTitle className="text-xs font-bold text-primary">
                      Student Services Officer Remarks
                    </AlertTitle>
                    <AlertDescription className="mt-1 text-xs text-accent-foreground sm:text-sm">
                      {requestItem.staff_note}
                    </AlertDescription>
                  </Alert>
                )}

                <Separator />

                <div className="space-y-3">
                  <h2 className="text-sm font-bold text-primary">Supporting Document</h2>
                  <RequestDocumentActions
                    requestItem={requestItem}
                    canUpload={
                      requestItem.student_id === ctx.userId && requestItem.status === "Submitted"
                    }
                  />
                </div>
              </CardContent>
            </Card>
        )}
      </div>
    </PortalShell>
  )
}
