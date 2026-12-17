"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Field, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"
import type { Profile } from "@/lib/types"

export function ProfileForm({ profile }: { profile: Profile }) {
  const router = useRouter()
  const [fullName, setFullName] = React.useState(profile.full_name)
  const [phone, setPhone] = React.useState(profile.phone ?? "")
  const [programme, setProgramme] = React.useState(profile.programme ?? "")
  const [error, setError] = React.useState<string | null>(null)
  const [saving, setSaving] = React.useState(false)

  const isDirty =
    fullName !== profile.full_name ||
    phone !== (profile.phone ?? "") ||
    programme !== (profile.programme ?? "")

  async function handleSave(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError(null)
    setSaving(true)
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ full_name: fullName, phone, programme }),
      })
      const data = await res.json()
      if (!res.ok) {
        const message = data.error ?? "Unable to save changes"
        setError(message)
        toast.error(message)
        return
      }
      toast.success("Profile updated")
      router.refresh()
    } catch {
      const message = "Network error while updating profile"
      setError(message)
      toast.error(message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={handleSave} className="space-y-3 sm:space-y-4">
      {error && (
        <Alert variant="destructive">
          <AlertDescription className="text-xs">{error}</AlertDescription>
        </Alert>
      )}

      <div className="grid gap-3 sm:grid-cols-2 sm:gap-4">
        <Field>
          <FieldLabel htmlFor="full-name" className="text-xs font-semibold text-primary">
            Full Name
          </FieldLabel>
          <Input
            id="full-name"
            autoComplete="name"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            required
            className="h-11 text-base md:h-10 md:text-sm"
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="matric-no" className="text-xs font-semibold text-primary">
            Matric / Staff ID (Locked)
          </FieldLabel>
          <Input
            id="matric-no"
            value={profile.matric_no ?? ""}
            disabled
            className="h-11 font-mono text-base md:h-10 md:text-sm"
          />
        </Field>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 sm:gap-4">
        <Field>
          <FieldLabel htmlFor="email" className="text-xs font-semibold text-primary">
            University Email (Locked)
          </FieldLabel>
          <Input
            id="email"
            value={profile.email}
            disabled
            className="h-11 font-mono text-base md:h-10 md:text-sm"
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="phone" className="text-xs font-semibold text-primary">
            Phone Number
          </FieldLabel>
          <Input
            id="phone"
            type="tel"
            autoComplete="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="011-23456789"
            className="h-11 font-mono text-base md:h-10 md:text-sm"
          />
        </Field>
      </div>

      <Field>
        <FieldLabel htmlFor="programme" className="text-xs font-semibold text-primary">
          Programme / Unit
        </FieldLabel>
        <Input
          id="programme"
          value={programme}
          onChange={(e) => setProgramme(e.target.value)}
          className="h-11 text-base md:h-10 md:text-sm"
        />
      </Field>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
        <p className="text-xs text-muted-foreground" aria-live="polite">
          {isDirty ? "You have unsaved profile changes." : "All profile changes are saved."}
        </p>
        <Button
          type="submit"
          className="h-11 w-full cursor-pointer px-4 text-xs font-semibold sm:w-auto sm:text-sm md:h-10"
          disabled={saving || !isDirty}
        >
          {saving ? <Spinner className="size-4" /> : "Save Profile"}
        </Button>
      </div>
    </form>
  )
}
