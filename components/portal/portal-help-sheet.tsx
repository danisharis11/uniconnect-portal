"use client"

import { QuestionIcon } from "@phosphor-icons/react"

import { Button } from "@/components/ui/button"
import { ScrollArea } from "@/components/ui/scroll-area"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet"

export function PortalHelpSheet() {
  return (
    <Sheet>
      <SheetTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-11 shrink-0 cursor-pointer md:size-9"
            aria-label="Open student services guide and security help"
            title="Service guide & help"
          />
        }
      >
        <QuestionIcon className="size-4.5" aria-hidden="true" />
      </SheetTrigger>

      <SheetContent
        side="right"
        className="flex h-dvh w-full flex-col overflow-hidden p-0 sm:max-w-md"
        closeButtonClassName="top-2 right-2 size-11 text-white hover:bg-white/15 hover:text-white md:top-2.5 md:right-2.5 md:size-9"
      >
        <SheetHeader className="shrink-0 border-b border-white/15 bg-[#102A43] py-3 pr-14 pl-4 text-left text-white sm:py-3.5 sm:pr-16 dark:bg-[#081320]">
          <SheetTitle className="text-base font-semibold text-white">
            Student Services Guide
          </SheetTitle>
          <SheetDescription className="text-xs text-white/80">
            Turnaround times, accepted document formats, and sign-in support.
          </SheetDescription>
        </SheetHeader>

        <ScrollArea className="min-h-0 flex-1">
          <div className="divide-y divide-border px-5 py-2 text-sm">
            <section className="space-y-2 py-4">
              <h3 className="text-sm font-bold text-primary">Typical Processing Times</h3>
              <dl className="space-y-1.5 text-xs text-muted-foreground sm:text-sm">
                <div className="flex items-baseline justify-between gap-2">
                  <dt>Medical Leave Verification</dt>
                  <dd className="font-mono text-xs font-semibold text-primary">3 working days</dd>
                </div>
                <div className="flex items-baseline justify-between gap-2">
                  <dt>Financial Aid / Welfare</dt>
                  <dd className="font-mono text-xs font-semibold text-primary">5 working days</dd>
                </div>
                <div className="flex items-baseline justify-between gap-2">
                  <dt>Academic Appeal</dt>
                  <dd className="font-mono text-xs font-semibold text-primary">3–5 working days</dd>
                </div>
                <div className="flex items-baseline justify-between gap-2">
                  <dt>Document Verification</dt>
                  <dd className="font-mono text-xs font-semibold text-primary">2 working days</dd>
                </div>
                <div className="flex items-baseline justify-between gap-2">
                  <dt>IT Account Support</dt>
                  <dd className="font-mono text-xs font-semibold text-primary">1–2 working days</dd>
                </div>
              </dl>
            </section>

            <section className="space-y-2 py-4">
              <h3 className="text-sm font-bold text-primary">Supporting Documents &amp; Privacy</h3>
              <p className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
                Upload PDF, PNG, or JPEG files up to 5 MB. Files stay private in isolated storage
                and open through temporary 60-second signed links.
              </p>
              <p className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
                Avoid typing full IC numbers or passwords in request descriptions. Attach official
                letters or clinic slips as files instead.
              </p>
            </section>

            <section className="space-y-2 py-4">
              <h3 className="text-sm font-bold text-primary">
                Account Lockout &amp; Staff Verification
              </h3>
              <p className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
                Sign-in pauses for 15 minutes after 5 failed attempts. Staff accounts confirm a
                6-digit email verification code before reviewing student requests.
              </p>
            </section>

            <section className="space-y-1.5 py-4">
              <h3 className="text-sm font-bold text-primary">Need Counter Assistance?</h3>
              <p className="text-xs leading-relaxed text-muted-foreground">
                Visit the Student Affairs Office, Level 1 during office hours (Mon–Fri, 8:30 AM –
                4:30 PM) for urgent welfare or academic support.
              </p>
            </section>
          </div>
        </ScrollArea>
      </SheetContent>
    </Sheet>
  )
}
