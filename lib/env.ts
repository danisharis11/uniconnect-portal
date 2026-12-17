import "server-only"
import { z } from "zod"

function cleanEnvValue(raw: string | undefined): string | undefined {
  if (!raw) return undefined
  const trimmed = raw.trim()
  if (
    !trimmed ||
    /^your-/i.test(trimmed) ||
    /^re_your/i.test(trimmed) ||
    /^gsk_your/i.test(trimmed) ||
    /^replace-with-/i.test(trimmed)
  ) {
    return undefined
  }
  return trimmed
}

export interface GroqKeySlot {
  slot: string
  apiKey: string
}

/**
 * Collects configured Groq API keys in deterministic round-robin order:
 * GROQ_API1, GROQ_API2, ... GROQ_API10 (plus legacy GROQ_API_KEY fallback),
 * removing placeholders and duplicate key values.
 */
export function getGroqApiKeys(): GroqKeySlot[] {
  const slots: GroqKeySlot[] = []
  const seenKeys = new Set<string>()

  // Numbered round-robin slots (GROQ_API1, GROQ_API2, ... GROQ_API10)
  for (let i = 1; i <= 10; i++) {
    const slotName = `GROQ_API${i}`
    const val = cleanEnvValue(process.env[slotName])
    if (val && val.length >= 10 && !seenKeys.has(val)) {
      seenKeys.add(val)
      slots.push({ slot: slotName, apiKey: val })
    }
  }

  // Backwards-compatible single-key fallback if GROQ_API_KEY is also supplied
  const legacyVal = cleanEnvValue(process.env.GROQ_API_KEY)
  if (legacyVal && legacyVal.length >= 10 && !seenKeys.has(legacyVal)) {
    seenKeys.add(legacyVal)
    slots.push({ slot: "GROQ_API_KEY", apiKey: legacyVal })
  }

  return slots
}

const publicEnvSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.string().url(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(20),
})

const optionalServerSchema = z.object({
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(20).optional(),
  RESEND_API_KEY: z.string().min(10).optional(),
  RESEND_FROM_EMAIL: z.string().default("UniConnect Security <onboarding@resend.dev>"),
  ADMIN_2FA_OVERRIDE_EMAIL: z.string().email().optional(),
  GROQ_API_KEY: z.string().min(10).optional(),
  SESSION_HMAC_SECRET: z.string().min(32).optional(),
})

export type PublicSupabaseEnv = z.infer<typeof publicEnvSchema>
export type OptionalServerEnv = z.infer<typeof optionalServerSchema>
export type ServerEnv = PublicSupabaseEnv & OptionalServerEnv & { GROQ_API_KEYS: GroqKeySlot[] }

export function getPublicSupabaseEnv(): PublicSupabaseEnv {
  const parsed = publicEnvSchema.safeParse({
    NEXT_PUBLIC_SUPABASE_URL: cleanEnvValue(process.env.NEXT_PUBLIC_SUPABASE_URL),
    NEXT_PUBLIC_SUPABASE_ANON_KEY: cleanEnvValue(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY),
  })
  if (!parsed.success) {
    const missing = parsed.error.issues.map((i) => i.path.join(".")).join(", ")
    throw new Error(`Missing public Supabase configuration: ${missing}`)
  }
  return parsed.data
}

export function getServerEnv(): ServerEnv {
  const pub = getPublicSupabaseEnv()
  const groqKeys = getGroqApiKeys()
  const opt = optionalServerSchema.parse({
    SUPABASE_SERVICE_ROLE_KEY: cleanEnvValue(process.env.SUPABASE_SERVICE_ROLE_KEY),
    RESEND_API_KEY: cleanEnvValue(process.env.RESEND_API_KEY),
    RESEND_FROM_EMAIL: cleanEnvValue(process.env.RESEND_FROM_EMAIL),
    ADMIN_2FA_OVERRIDE_EMAIL: cleanEnvValue(process.env.ADMIN_2FA_OVERRIDE_EMAIL),
    GROQ_API_KEY: groqKeys[0]?.apiKey,
    SESSION_HMAC_SECRET: cleanEnvValue(process.env.SESSION_HMAC_SECRET),
  })
  return { ...pub, ...opt, GROQ_API_KEYS: groqKeys }
}

export function isSupabaseConfigured(): boolean {
  return Boolean(
    cleanEnvValue(process.env.NEXT_PUBLIC_SUPABASE_URL) &&
      cleanEnvValue(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)
  )
}

export function isSupabaseServiceConfigured(): boolean {
  return Boolean(
    isSupabaseConfigured() && cleanEnvValue(process.env.SUPABASE_SERVICE_ROLE_KEY)
  )
}
