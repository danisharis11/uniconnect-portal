"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { EyeIcon, EyeSlashIcon } from "@phosphor-icons/react"
import { toast } from "sonner"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Field, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group"
import { Spinner } from "@/components/ui/spinner"

const DEV_ACCOUNTS = [
  { label: "Student A", email: "studentA@test.uniconnect.edu" },
  { label: "Student B", email: "studentB@test.uniconnect.edu" },
  { label: "Admin 1 (2FA)", email: "admin1@test.uniconnect.edu" },
]

function formatRetryWait(seconds: number): string {
  if (seconds >= 60) {
    const mins = Math.ceil(seconds / 60)
    return `about ${mins} minute${mins === 1 ? "" : "s"}`
  }
  return `${seconds} seconds`
}

export function LoginForm({
  showDevHint,
  nextPath = null,
}: {
  showDevHint: boolean
  nextPath?: string | null
}) {
  const router = useRouter()
  const [email, setEmail] = React.useState("")
  const [password, setPassword] = React.useState("")
  const [showPassword, setShowPassword] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [rateLimitedSeconds, setRateLimitedSeconds] = React.useState<number | null>(null)
  const [submitting, setSubmitting] = React.useState(false)

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError(null)
    setRateLimitedSeconds(null)

    if (!email.trim() || !password) {
      setError("Enter both your university email and password to continue.")
      return
    }

    setSubmitting(true)

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      })
      const data = await res.json()

      if (res.status === 429) {
        setRateLimitedSeconds(data.retryAfterSeconds ?? 900)
        setError(data.error ?? "Too many failed login attempts.")
        return
      }

      if (!res.ok) {
        setError(data.error ?? "Unable to sign in")
        return
      }

      if (data.requires2FA) {
        sessionStorage.setItem(
          "uc_pending_2fa",
          JSON.stringify({
            challengeId: data.challengeId,
            recipientMasked: data.recipientMasked,
            deliveryMode: data.deliveryMode,
            devPreviewCode: data.devPreviewCode ?? null,
            createdAt: Date.now(),
          })
        )
        toast.info(`Verification code sent to ${data.recipientMasked}`)
        router.push("/verify-2fa")
        return
      }

      toast.success("Signed in to UniConnect")
      const target =
        nextPath && nextPath.startsWith("/") && !nextPath.startsWith("//")
          ? nextPath
          : (data.redirectTo ?? "/dashboard")
      router.push(target)
      router.refresh()
    } catch {
      setError("Network error while contacting authentication server.")
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Card className="w-full max-w-md border-border bg-card">
      <CardHeader className="space-y-1 border-b border-border pb-3 sm:space-y-1.5 sm:pb-4">
        <CardTitle className="text-lg font-bold text-primary sm:text-xl">
          <h1 className="text-lg font-bold text-primary sm:text-xl">Sign In to UniConnect</h1>
        </CardTitle>
        <CardDescription className="text-xs sm:text-sm">
          Sign in with your university email to submit service requests and view private documents.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-3 pt-1 sm:space-y-4 sm:pt-4">
        {showDevHint && (
          <Alert className="border-secondary/40 bg-muted">
            <AlertTitle className="text-xs font-bold text-primary">
              Demo Accounts (Click to Fill Email)
            </AlertTitle>
            <AlertDescription className="mt-1 space-y-1 font-mono text-xs text-accent-foreground">
              {DEV_ACCOUNTS.map((acct) => (
                <div key={acct.email} className="flex flex-wrap items-center justify-between gap-1">
                  <span className="text-muted-foreground">{acct.label}:</span>
                  <button
                    type="button"
                    onClick={() => {
                      setEmail(acct.email)
                      setError(null)
                    }}
                    className="cursor-pointer text-left font-medium text-primary underline-offset-2 hover:underline"
                  >
                    {acct.email}
                  </button>
                </div>
              ))}
            </AlertDescription>
          </Alert>
        )}

        {error && (
          <Alert id="login-error" variant="destructive">
            <AlertDescription className="space-y-1 text-xs">
              <p className="font-medium">{error}</p>
              {rateLimitedSeconds !== null && (
                <p>Please wait {formatRetryWait(rateLimitedSeconds)} before trying again.</p>
              )}
            </AlertDescription>
          </Alert>
        )}

        <form onSubmit={handleSubmit} className="space-y-3 sm:space-y-4" noValidate>
          <Field>
            <FieldLabel htmlFor="email" className="text-xs font-semibold text-primary">
              University Email
            </FieldLabel>
            <Input
              id="email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="student@uthm.edu.my"
              aria-invalid={Boolean(error)}
              aria-describedby={error ? "login-error" : undefined}
              className="h-11 text-base md:text-sm"
            />
          </Field>

          <Field>
            <FieldLabel htmlFor="password" className="text-xs font-semibold text-primary">
              Password
            </FieldLabel>
            <InputGroup className="h-11 bg-background">
              <InputGroupInput
                id="password"
                type={showPassword ? "text" : "password"}
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                aria-invalid={Boolean(error)}
                aria-describedby={error ? "login-error" : undefined}
                className="text-base placeholder:text-[13px] sm:placeholder:text-sm md:text-sm"
              />
              <InputGroupAddon align="inline-end" className="py-0 pr-1">
                <InputGroupButton
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  className="size-9 cursor-pointer"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? (
                    <EyeSlashIcon className="size-4" aria-hidden="true" />
                  ) : (
                    <EyeIcon className="size-4" aria-hidden="true" />
                  )}
                </InputGroupButton>
              </InputGroupAddon>
            </InputGroup>
          </Field>

          <Button
            type="submit"
            disabled={submitting}
            className="h-11 w-full cursor-pointer text-sm font-semibold"
          >
            {submitting ? <Spinner className="size-4" /> : "Sign In"}
          </Button>
        </form>

        <p className="pt-1 text-center text-xs text-muted-foreground">
          New student user?{" "}
          <Link
            href="/register"
            className="inline-flex min-h-11 items-center font-semibold text-primary underline underline-offset-4 hover:text-secondary md:min-h-0 dark:hover:text-primary/80"
          >
            Create Student Account
          </Link>
        </p>
      </CardContent>
    </Card>
  )
}
