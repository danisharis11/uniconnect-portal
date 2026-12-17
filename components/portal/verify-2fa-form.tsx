"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { ArrowLeftIcon, ClockIcon } from "@phosphor-icons/react"
import { cn } from "cn"
import { toast } from "sonner"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSeparator,
  InputOTPSlot,
} from "@/components/ui/input-otp"
import { Label } from "@/components/ui/label"
import { Spinner } from "@/components/ui/spinner"

interface PendingChallenge {
  challengeId: string
  recipientMasked: string
  deliveryMode: "resend" | "dev-console"
  devPreviewCode: string | null
  createdAt?: number
}

const CHALLENGE_TTL_SECONDS = 300
const subscribeStorage = () => () => {}

function readPendingRaw(): string | null {
  if (typeof window === "undefined") return null
  return window.sessionStorage.getItem("uc_pending_2fa")
}

function formatCountdown(seconds: number): string {
  const mins = Math.floor(seconds / 60)
  const secs = seconds % 60
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`
}

export function Cancel2FASignOutButton() {
  const router = useRouter()
  const [signingOut, setSigningOut] = React.useState(false)

  async function handleSignOut() {
    if (signingOut) return
    setSigningOut(true)
    try {
      sessionStorage.removeItem("uc_pending_2fa")
      await fetch("/api/auth/logout", { method: "POST" })
      toast.info("Signed out safely")
      router.push("/login")
      router.refresh()
    } catch {
      toast.error("Unable to sign out right now")
    } finally {
      setSigningOut(false)
    }
  }

  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      disabled={signingOut}
      onClick={() => void handleSignOut()}
      className="min-h-11 shrink-0 cursor-pointer gap-1 px-2.5 text-xs text-primary sm:gap-1.5 sm:px-3 sm:text-sm md:h-9 md:min-h-0"
    >
      <ArrowLeftIcon className="size-4" aria-hidden="true" />
      <span>{signingOut ? "Signing out..." : "Cancel & Sign Out"}</span>
    </Button>
  )
}

export function Verify2FAForm() {
  const router = useRouter()
  const rawChallenge = React.useSyncExternalStore(subscribeStorage, readPendingRaw, () => null)
  const challenge = React.useMemo<PendingChallenge | null>(() => {
    if (!rawChallenge) return null
    try {
      return JSON.parse(rawChallenge) as PendingChallenge
    } catch {
      return null
    }
  }, [rawChallenge])

  const [code, setCode] = React.useState("")
  const [error, setError] = React.useState<string | null>(null)
  const [verifying, setVerifying] = React.useState(false)
  const [signingOut, setSigningOut] = React.useState(false)
  const [secondsLeft, setSecondsLeft] = React.useState<number>(CHALLENGE_TTL_SECONDS)

  React.useEffect(() => {
    if (!challenge) return
    const startedAt = challenge.createdAt ?? Date.now()

    const tick = () => {
      const elapsed = Math.floor((Date.now() - startedAt) / 1000)
      setSecondsLeft(Math.max(0, CHALLENGE_TTL_SECONDS - elapsed))
    }

    tick()
    const timer = window.setInterval(tick, 1000)
    return () => window.clearInterval(timer)
  }, [challenge])

  async function handleCancelAndLogout() {
    setSigningOut(true)
    try {
      sessionStorage.removeItem("uc_pending_2fa")
      await fetch("/api/auth/logout", { method: "POST" })
      toast.info("Signed out safely")
      router.push("/login")
      router.refresh()
    } catch {
      toast.error("Unable to sign out right now")
    } finally {
      setSigningOut(false)
    }
  }

  async function handleVerify(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!challenge) {
      setError("No active verification challenge found. Please sign in again.")
      return
    }
    if (code.trim().length !== 6) {
      setError("Please enter all 6 digits of your verification code.")
      return
    }
    setError(null)
    setVerifying(true)

    try {
      const res = await fetch("/api/auth/verify-2fa", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ challengeId: challenge.challengeId, code: code.trim() }),
      })
      const data = await res.json()

      if (!res.ok) {
        setError(data.error ?? "Invalid verification code")
        return
      }

      sessionStorage.removeItem("uc_pending_2fa")
      toast.success("Admin 2FA verified")
      router.push(data.redirectTo ?? "/admin")
      router.refresh()
    } catch {
      setError("Unable to verify code right now.")
    } finally {
      setVerifying(false)
    }
  }

  if (!challenge) {
    return (
      <Card className="w-full max-w-md border-border bg-card">
        <CardHeader className="space-y-1 border-b border-border pb-3 sm:space-y-1.5 sm:pb-4">
          <CardTitle className="text-lg font-bold text-primary sm:text-xl">
            <h1 className="text-lg font-bold text-primary sm:text-xl">Staff Verification</h1>
          </CardTitle>
          <CardDescription className="text-xs sm:text-sm">
            Your 2FA challenge session is missing or expired. Sign in again to receive a fresh
            6-digit email code.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-2.5 pt-2 sm:pt-4">
          <Button
            type="button"
            className="h-11 w-full cursor-pointer text-sm font-semibold"
            onClick={() => void handleCancelAndLogout()}
            disabled={signingOut}
          >
            {signingOut ? <Spinner className="size-4" /> : "Restart Sign-In for New Code"}
          </Button>
          <Button
            variant="outline"
            className="h-11 w-full text-sm"
            render={<Link href="/" />}
            nativeButton={false}
          >
            Return to Portal Home
          </Button>
        </CardContent>
      </Card>
    )
  }

  const isExpired = secondsLeft === 0

  return (
    <Card className="w-full max-w-md border-border bg-card">
      <CardHeader className="space-y-1 border-b border-border pb-3 sm:space-y-1.5 sm:pb-4">
        <CardTitle className="text-lg font-bold text-primary sm:text-xl">
          <h1 className="text-lg font-bold text-primary sm:text-xl">Verify Staff Sign-In</h1>
        </CardTitle>
        <CardDescription className="text-xs sm:text-sm">
          We sent a 6-digit verification code to{" "}
          <span className="font-mono font-semibold wrap-anywhere text-primary">
            {challenge.recipientMasked}
          </span>
          .
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-3 pt-1 sm:space-y-4 sm:pt-4">
        {challenge.devPreviewCode && (
          <Alert className="border-secondary/40 bg-muted">
            <AlertTitle className="text-xs font-bold text-primary">
              Local Test Verification Code
            </AlertTitle>
            <AlertDescription className="text-xs text-accent-foreground">
              Temporary verification code:{" "}
              <strong className="font-mono text-sm tracking-widest text-primary">
                {challenge.devPreviewCode}
              </strong>
            </AlertDescription>
          </Alert>
        )}

        {error && (
          <Alert id="otp-error" variant="destructive">
            <AlertDescription className="text-xs">{error}</AlertDescription>
          </Alert>
        )}

        {isExpired && (
          <Alert variant="destructive">
            <AlertTitle className="text-xs font-bold">Verification Code Expired</AlertTitle>
            <AlertDescription className="text-xs">
              This 5-minute code has expired. Sign out and sign in again to send a fresh code.
            </AlertDescription>
          </Alert>
        )}

        <form onSubmit={handleVerify} className="space-y-4 sm:space-y-5" noValidate>
          <div className="flex flex-col items-center gap-2.5">
            <Label className="text-xs font-semibold text-primary">
              Enter Your 6-Digit Verification Code
            </Label>

            <InputOTP
              maxLength={6}
              value={code}
              onChange={(val) => setCode(val.replace(/\D/g, "").slice(0, 6))}
              aria-label="6-digit OTP verification code"
              disabled={isExpired}
            >
              <InputOTPGroup>
                <InputOTPSlot index={0} className="size-11 font-mono text-base font-bold" />
                <InputOTPSlot index={1} className="size-11 font-mono text-base font-bold" />
                <InputOTPSlot index={2} className="size-11 font-mono text-base font-bold" />
              </InputOTPGroup>
              <InputOTPSeparator />
              <InputOTPGroup>
                <InputOTPSlot index={3} className="size-11 font-mono text-base font-bold" />
                <InputOTPSlot index={4} className="size-11 font-mono text-base font-bold" />
                <InputOTPSlot index={5} className="size-11 font-mono text-base font-bold" />
              </InputOTPGroup>
            </InputOTP>

            <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
              <span>Maximum 5 failed attempts</span>
              <span aria-hidden="true">·</span>
              <span
                className={cn(
                  "inline-flex items-center gap-1 font-mono font-semibold tabular-nums",
                  isExpired
                    ? "text-destructive"
                    : secondsLeft <= 60
                      ? "text-warning"
                      : "text-primary"
                )}
              >
                <ClockIcon className="size-3.5" aria-hidden="true" />
                {isExpired ? "Expired" : formatCountdown(secondsLeft)}
              </span>
            </div>
          </div>

          <div className="space-y-2">
            {isExpired ? (
              <Button
                type="button"
                className="h-11 w-full cursor-pointer text-sm font-semibold"
                onClick={() => void handleCancelAndLogout()}
                disabled={signingOut}
              >
                {signingOut ? <Spinner className="size-4" /> : "Restart Sign-In for New Code"}
              </Button>
            ) : (
              <Button
                type="submit"
                disabled={verifying || code.length !== 6}
                className="h-11 w-full cursor-pointer text-sm font-semibold"
              >
                {verifying ? <Spinner className="size-4" /> : "Unlock Admin Console"}
              </Button>
            )}

            <Button
              type="button"
              variant="outline"
              className="h-11 w-full cursor-pointer text-xs font-medium sm:text-sm"
              onClick={() => void handleCancelAndLogout()}
              disabled={signingOut}
            >
              {signingOut
                ? <Spinner className="size-4" />
                : "Didn\u2019t receive a code? Sign out & request new"}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  )
}
