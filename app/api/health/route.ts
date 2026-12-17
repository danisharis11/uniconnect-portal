import { NextResponse } from "next/server"

import {
  getGroqApiKeys,
  getServerEnv,
  isSupabaseConfigured,
  isSupabaseServiceConfigured,
} from "@/lib/env"
import { createServerSupabase } from "@/lib/supabase/server"

export async function GET() {
  const publicReady = isSupabaseConfigured()
  const serviceReady = isSupabaseServiceConfigured()

  let authReachable = false
  let schemaReady = false
  let resendConfigured = false
  let groqConfigured = false
  let groqKeyCount = 0

  if (publicReady) {
    try {
      const env = getServerEnv()
      const groqKeys = getGroqApiKeys()
      resendConfigured = Boolean(env.RESEND_API_KEY)
      groqKeyCount = groqKeys.length
      groqConfigured = groqKeyCount > 0

      const authRes = await fetch(`${env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/settings`, {
        headers: { apikey: env.NEXT_PUBLIC_SUPABASE_ANON_KEY },
        cache: "no-store",
      })
      authReachable = authRes.ok

      const supabase = await createServerSupabase()
      const { error } = await supabase
        .from("public_notices")
        .select("id")
        .limit(1)
      schemaReady = !error
    } catch {
      authReachable = false
    }
  }

  return NextResponse.json({
    status: publicReady && authReachable ? "connected" : "pending_setup",
    supabasePublicConfigured: publicReady,
    supabaseServiceConfigured: serviceReady,
    supabaseAuthReachable: authReachable,
    databaseSchemaReady: schemaReady,
    resendConfigured,
    groqConfigured,
    groqKeyCount,
  })
}
