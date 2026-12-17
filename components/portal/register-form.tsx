"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { CheckCircleIcon, CircleIcon, EyeIcon, EyeSlashIcon } from "@phosphor-icons/react"
import { cn } from "cn"
import { toast } from "sonner"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group"
import { Spinner } from "@/components/ui/spinner"

const MATRIC_REGEX = /^[A-Z]{2}\d{6}$/

export function RegisterForm() {
  const router = useRouter()
  const [fullName, setFullName] = React.useState("")
  const [matricNo, setMatricNo] = React.useState("")
  const [email, setEmail] = React.useState("")
  const [programme, setProgramme] = React.useState("")
  const [password, setPassword] = React.useState("")
  const [showPassword, setShowPassword] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string>>({})
  const [submitting, setSubmitting] = React.useState(false)

  const passwordChecks = [
    { label: "12+ chars", met: password.length >= 12 },
    { label: "Uppercase", met: /[A-Z]/.test(password) },
    { label: "Lowercase", met: /[a-z]/.test(password) },
    { label: "Digit", met: /\d/.test(password) },
    { label: "Symbol", met: /[^A-Za-z0-9]/.test(password) },
  ]
  const passwordValid = passwordChecks.every((rule) => rule.met)

  function clearFieldError(field: string) {
    setFieldErrors((prev) => {
      if (!prev[field]) return prev
      const next = { ...prev }
      delete next[field]
      return next
    })
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError(null)

    const nextErrors: Record<string, string> = {}
    if (fullName.trim().length < 2) {
      nextErrors.fullName = "Enter your full name."
    }
    if (!MATRIC_REGEX.test(matricNo.trim().toUpperCase())) {
      nextErrors.matricNo = "Use 2 uppercase letters followed by 6 digits (e.g., AI260115)."
    }
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      nextErrors.email = "Enter a valid university email address."
    }
    if (programme.trim().length < 3) {
      nextErrors.programme = "Enter your academic programme."
    }
    if (!passwordValid) {
      nextErrors.password = "Meet all five password security requirements below."
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors)
      setError("Please review the highlighted fields before creating your account.")
      return
    }
    setFieldErrors({})

    setSubmitting(true)

    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: fullName.trim(),
          matric_no: matricNo.trim().toUpperCase(),
          email: email.trim(),
          programme: programme.trim(),
          password,
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        setError(data.error ?? "Unable to register account")
        return
      }

      toast.success(
        data.emailVerificationRequired
          ? "Account created. Verify your email, then sign in."
          : "Student account registered"
      )
      router.push(data.redirectTo ?? "/login")
      router.refresh()
    } catch {
      setError("Network error while creating account.")
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Card className="w-full max-w-lg border-border bg-card">
      <CardHeader className="space-y-1 border-b border-border pb-3 sm:space-y-1.5 sm:pb-4">
        <CardTitle className="text-lg font-bold text-primary sm:text-xl">
          <h1 className="text-lg font-bold text-primary sm:text-xl">
            Create UTHM Student Account
          </h1>
        </CardTitle>
        <CardDescription className="text-xs sm:text-sm">
          Register your student services account to submit applications and attach private
          supporting documents.
        </CardDescription>
      </CardHeader>

      <CardContent className="pt-1 sm:pt-4">
        {error && (
          <Alert id="register-error" variant="destructive" className="mb-3 sm:mb-4">
            <AlertTitle className="text-xs font-bold">Check Your Details</AlertTitle>
            <AlertDescription className="text-xs">{error}</AlertDescription>
          </Alert>
        )}

        <form onSubmit={handleSubmit} className="space-y-3 sm:space-y-4" noValidate>
          <div className="grid gap-3 sm:grid-cols-2 sm:gap-4">
            <Field>
              <FieldLabel htmlFor="reg-name" className="text-xs font-semibold text-primary">
                Full Name
              </FieldLabel>
              <Input
                id="reg-name"
                required
                autoComplete="name"
                value={fullName}
                onChange={(e) => {
                  setFullName(e.target.value)
                  clearFieldError("fullName")
                }}
                placeholder="e.g., Nur Aisyah binti Ismail"
                aria-invalid={Boolean(fieldErrors.fullName)}
                aria-describedby={fieldErrors.fullName ? "reg-name-error" : undefined}
                className="h-11 text-base md:text-sm"
              />
              {fieldErrors.fullName && (
                <FieldError id="reg-name-error">{fieldErrors.fullName}</FieldError>
              )}
            </Field>

            <Field>
              <FieldLabel htmlFor="reg-matric" className="text-xs font-semibold text-primary">
                Matric Number
              </FieldLabel>
              <Input
                id="reg-matric"
                required
                maxLength={8}
                value={matricNo}
                onChange={(e) => {
                  setMatricNo(e.target.value.toUpperCase())
                  clearFieldError("matricNo")
                }}
                placeholder="AI260115"
                aria-invalid={Boolean(fieldErrors.matricNo)}
                aria-describedby={
                  fieldErrors.matricNo ? "reg-matric-hint reg-matric-error" : "reg-matric-hint"
                }
                className="h-11 font-mono text-base uppercase md:text-sm"
              />
              <FieldDescription id="reg-matric-hint" className="text-xs">
                2 uppercase letters + 6 digits (e.g., AI260115).
              </FieldDescription>
              {fieldErrors.matricNo && (
                <FieldError id="reg-matric-error">{fieldErrors.matricNo}</FieldError>
              )}
            </Field>
          </div>

          <Field>
            <FieldLabel htmlFor="reg-email" className="text-xs font-semibold text-primary">
              University Email
            </FieldLabel>
            <Input
              id="reg-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value)
                clearFieldError("email")
              }}
              placeholder="ai260115@student.uthm.edu.my"
              aria-invalid={Boolean(fieldErrors.email)}
              aria-describedby={fieldErrors.email ? "reg-email-error" : undefined}
              className="h-11 text-base md:text-sm"
            />
            {fieldErrors.email && (
              <FieldError id="reg-email-error">{fieldErrors.email}</FieldError>
            )}
          </Field>

          <Field>
            <FieldLabel htmlFor="reg-programme" className="text-xs font-semibold text-primary">
              Programme
            </FieldLabel>
            <Input
              id="reg-programme"
              required
              value={programme}
              onChange={(e) => {
                setProgramme(e.target.value)
                clearFieldError("programme")
              }}
              placeholder="e.g., Bachelor of Computer Science (Information Security)"
              aria-invalid={Boolean(fieldErrors.programme)}
              aria-describedby={fieldErrors.programme ? "reg-programme-error" : undefined}
              className="h-11 text-base md:text-sm"
            />
            {fieldErrors.programme && (
              <FieldError id="reg-programme-error">{fieldErrors.programme}</FieldError>
            )}
          </Field>

          <Field>
            <FieldLabel htmlFor="reg-password" className="text-xs font-semibold text-primary">
              Password
            </FieldLabel>
            <InputGroup className="h-11 bg-background">
              <InputGroupInput
                id="reg-password"
                type={showPassword ? "text" : "password"}
                required
                autoComplete="new-password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value)
                  clearFieldError("password")
                }}
                placeholder="Minimum 12 characters"
                aria-describedby={
                  fieldErrors.password ? "reg-password-rules reg-password-error" : "reg-password-rules"
                }
                aria-invalid={Boolean(fieldErrors.password)}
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

            {fieldErrors.password && (
              <FieldError id="reg-password-error">{fieldErrors.password}</FieldError>
            )}

            <ul
              id="reg-password-rules"
              className="flex flex-wrap gap-x-3 gap-y-1 pt-1 text-xs text-muted-foreground"
            >
              {passwordChecks.map((rule) => (
                <li
                  key={rule.label}
                  className={cn(
                    "inline-flex items-center gap-1 transition-colors",
                    rule.met ? "font-semibold text-success" : "text-muted-foreground"
                  )}
                >
                  {rule.met ? (
                    <CheckCircleIcon className="size-3.5 shrink-0" weight="bold" aria-hidden="true" />
                  ) : (
                    <CircleIcon className="size-3.5 shrink-0 opacity-60" aria-hidden="true" />
                  )}
                  <span>{rule.label}</span>
                </li>
              ))}
            </ul>
          </Field>

          <Button
            type="submit"
            disabled={submitting}
            className="h-11 w-full cursor-pointer text-sm font-semibold"
          >
            {submitting ? <Spinner className="size-4" /> : "Create Student Account"}
          </Button>
        </form>

        <p className="mt-4 text-center text-xs text-muted-foreground">
          Already have an account?{" "}
          <Link
            href="/login"
            className="inline-flex min-h-11 items-center font-semibold text-primary underline underline-offset-4 hover:text-secondary md:min-h-0 dark:hover:text-primary/80"
          >
            Sign In
          </Link>
        </p>
      </CardContent>
    </Card>
  )
}
