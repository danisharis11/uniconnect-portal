import fs from "node:fs"
import path from "node:path"
import { createClient } from "@supabase/supabase-js"

const BASE_URL = process.env.TEST_BASE_URL ?? "http://localhost:3000"

function loadEnvLocal() {
  const envPath = path.resolve(process.cwd(), ".env.local")
  if (!fs.existsSync(envPath)) return
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith("#")) continue
    const idx = trimmed.indexOf("=")
    if (idx === -1) continue
    const key = trimmed.slice(0, idx).trim()
    const val = trimmed.slice(idx + 1).trim().replace(/^["']|["']$/g, "")
    if (!process.env[key]) process.env[key] = val
  }
}

class CookieJar {
  private jar = new Map<string, string>()

  ingest(response: Response) {
    const setCookies = response.headers.getSetCookie?.() ?? []
    for (const raw of setCookies) {
      const pair = raw.split(";")[0]
      const eq = pair.indexOf("=")
      if (eq === -1) continue
      const name = pair.slice(0, eq).trim()
      const value = pair.slice(eq + 1).trim()
      if (!value) {
        this.jar.delete(name)
      } else {
        this.jar.set(name, value)
      }
    }
  }

  header(): string {
    return Array.from(this.jar.entries())
      .map(([k, v]) => `${k}=${v}`)
      .join("; ")
  }
}

async function http(
  jar: CookieJar | null,
  endpoint: string,
  init: RequestInit = {}
): Promise<{ status: number; body: unknown; headers: Record<string, string> }> {
  const headers = new Headers(init.headers)
  if (jar && jar.header()) {
    headers.set("Cookie", jar.header())
  }
  const res = await fetch(`${BASE_URL}${endpoint}`, { ...init, headers, redirect: "manual" })
  if (jar) jar.ingest(res)
  const text = await res.text()
  let body: unknown = text
  try {
    body = JSON.parse(text)
  } catch {
    // Plain text / HTML response
  }
  return {
    status: res.status,
    body,
    headers: Object.fromEntries(res.headers.entries()),
  }
}

interface TestRecord {
  id: string
  mechanism: string
  condition: string
  expected: string
  actualStatus: number
  passed: boolean
  evidenceSummary: string
  rawSample: unknown
}

async function runSuite() {
  loadEnvLocal()
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !serviceKey) {
    throw new Error("Configure .env.local with Supabase credentials before running security tests.")
  }

  const adminDb = createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  })

  // Clear stale login rate limits for deterministic test execution.
  await adminDb.from("login_rate_limits").delete().neq("key_hash", "")

  const results: TestRecord[] = []

  // Authenticate Student A
  const studentAJar = new CookieJar()
  const loginA = await http(studentAJar, "/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: "studentA@test.uniconnect.edu",
      password: "StudentA#2026Secure!",
    }),
  })
  if (loginA.status !== 200) {
    throw new Error(`Student A login failed (${loginA.status}). Run npm run seed first.`)
  }

  // TC1: Student A requests own ticket REQ-101 -> HTTP 200
  const tc1 = await http(studentAJar, "/api/requests/REQ-101")
  results.push({
    id: "TC1",
    mechanism: "M1 (C2)",
    condition: "Student A requests own ticket /api/requests/REQ-101",
    expected: "HTTP 200 with only Student A ticket returned",
    actualStatus: tc1.status,
    passed:
      tc1.status === 200 &&
      (tc1.body as { request?: { reference_code?: string } })?.request?.reference_code === "REQ-101",
    evidenceSummary: `HTTP ${tc1.status}, ref=${(tc1.body as { request?: { reference_code?: string } })?.request?.reference_code}`,
    rawSample: tc1.body,
  })

  // TC2: IDOR - Student A attempts to read Student B ticket REQ-102 -> HTTP 403
  const tc2 = await http(studentAJar, "/api/requests/REQ-102")
  results.push({
    id: "TC2",
    mechanism: "M1 (C2)",
    condition: "Student A requests Student B ticket /api/requests/REQ-102 (IDOR)",
    expected: "HTTP 403 Forbidden with zero Student B data leaked",
    actualStatus: tc2.status,
    passed: tc2.status === 403 && !JSON.stringify(tc2.body).includes("Farah"),
    evidenceSummary: `HTTP ${tc2.status}, body=${JSON.stringify(tc2.body)}`,
    rawSample: tc2.body,
  })

  // TC3: Privilege escalation - Student A calls admin queue -> HTTP 403
  const tc3 = await http(studentAJar, "/api/admin/requests")
  results.push({
    id: "TC3",
    mechanism: "M1 (C2)",
    condition: "Student A calls /api/admin/requests",
    expected: "HTTP 403 Forbidden from server RBAC guard",
    actualStatus: tc3.status,
    passed: tc3.status === 403,
    evidenceSummary: `HTTP ${tc3.status}, body=${JSON.stringify(tc3.body)}`,
    rawSample: tc3.body,
  })

  // TC4: Private storage - Direct public URL fails AND Student A signed URL for REQ-102 -> 403
  const { data: req102 } = await adminDb
    .from("service_requests")
    .select("attachment_path")
    .eq("reference_code", "REQ-102")
    .single()
  const directPublicRes = await fetch(
    `${url}/storage/v1/object/public/student-documents/${req102?.attachment_path ?? ""}`
  )
  const tc4Signed = await http(studentAJar, "/api/documents/REQ-102/signed-url")
  results.push({
    id: "TC4",
    mechanism: "M1 (C5)",
    condition: "Direct public bucket link and cross-student signed URL request for REQ-102",
    expected: "Public bucket fails (400/404) and Student A signed URL returns HTTP 403",
    actualStatus: tc4Signed.status,
    passed: directPublicRes.status >= 400 && tc4Signed.status === 403,
    evidenceSummary: `Public bucket HTTP ${directPublicRes.status}; Student A signed URL HTTP ${tc4Signed.status}`,
    rawSample: { publicBucketStatus: directPublicRes.status, signedUrlReply: tc4Signed.body },
  })

  // TC5 & TC6: Admin 2FA (Resend OTP) + Rate Limit
  const adminJar = new CookieJar()
  const adminLogin = await http(adminJar, "/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: "admin1@test.uniconnect.edu",
      password: "AdminStaff#2026Secure!",
    }),
  })
  const adminBody = adminLogin.body as {
    requires2FA?: boolean
    challengeId?: string
    devPreviewCode?: string
  }

  // Before completing 2FA, admin queue must reject single-factor session (403)
  const pre2faAdmin = await http(adminJar, "/api/admin/requests")

  // Submit wrong 2FA code first (TC6 part 1)
  const badOtp = await http(adminJar, "/api/auth/verify-2fa", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ challengeId: adminBody.challengeId, code: "000000" }),
  })

  // Test login rate limit with 6 wrong passwords on isolated test address (TC6 part 2)
  let sixthStatus = 0
  for (let i = 1; i <= 6; i++) {
    const attempt = await http(null, "/api/auth/login", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-forwarded-for": "198.51.100.77",
      },
      body: JSON.stringify({
        email: "bruteforce.target@test.uniconnect.edu",
        password: `WrongPassword#${i}`,
      }),
    })
    if (i === 6) sixthStatus = attempt.status
  }

  results.push({
    id: "TC6",
    mechanism: "M2 (C1)",
    condition: "1-factor admin blocked, wrong 2FA OTP rejected, 6 fast wrong passwords throttled",
    expected: "1-factor admin 403, wrong OTP 401, 6th rapid login HTTP 429",
    actualStatus: sixthStatus,
    passed: pre2faAdmin.status === 403 && badOtp.status === 401 && sixthStatus === 429,
    evidenceSummary: `Pre-2FA admin HTTP ${pre2faAdmin.status}; wrong OTP HTTP ${badOtp.status}; 6th login HTTP ${sixthStatus}`,
    rawSample: { pre2fa: pre2faAdmin.body, badOtp: badOtp.body, sixthLoginStatus: sixthStatus },
  })

  // TC5: Complete valid Admin 2FA (using devPreviewCode or controlled local OTP hash when Resend live email ran)
  let tc5Passed = false
  let tc5Status = pre2faAdmin.status
  let tc5Sample: unknown = null
  if (adminBody.challengeId) {
    let validCode = adminBody.devPreviewCode
    if (!validCode) {
      // When live Resend email delivered the OTP, overwrite test challenge hash with a known local test OTP to verify end-to-end verification path.
      const cryptoMod = await import("node:crypto")
      const salt = cryptoMod.randomBytes(16).toString("hex")
      validCode = "654321"
      const codeHash = cryptoMod.createHash("sha256").update(`${salt}:${validCode}`).digest("hex")
      await adminDb
        .from("admin_otp_challenges")
        .update({ salt, code_hash: codeHash, attempts: 0 })
        .eq("id", adminBody.challengeId)
    }
    const verifyRes = await http(adminJar, "/api/auth/verify-2fa", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ challengeId: adminBody.challengeId, code: validCode }),
    })
    const unlockedAdmin = await http(adminJar, "/api/admin/requests")
    tc5Status = unlockedAdmin.status
    tc5Passed = verifyRes.status === 200 && unlockedAdmin.status === 200
    tc5Sample = {
      loginRequires2FA: adminBody.requires2FA,
      verifyStatus: verifyRes.status,
      adminQueueStatus: unlockedAdmin.status,
      ticketCount: (unlockedAdmin.body as { requests?: unknown[] })?.requests?.length ?? 0,
    }
  }
  results.push({
    id: "TC5",
    mechanism: "M2 (C1)",
    condition: "Admin completes email 2FA challenge and opens /api/admin/requests",
    expected: "HTTP 200 on 2FA verify and HTTP 200 on admin ticket queue",
    actualStatus: tc5Status,
    passed: tc5Passed,
    evidenceSummary: `HTTP ${tc5Status}, ${JSON.stringify(tc5Sample)}`,
    rawSample: tc5Sample,
  })

  // TC7: Permitted search 'medical'
  const tc7 = await http(studentAJar, "/api/requests/search?q=medical")
  const tc7Reqs = (tc7.body as { requests?: Array<{ reference_code: string }> })?.requests ?? []
  results.push({
    id: "TC7",
    mechanism: "M2 (C3)",
    condition: "Student A searches own tickets with keyword medical",
    expected: "HTTP 200 with REQ-101 returned and zero Student B rows",
    actualStatus: tc7.status,
    passed:
      tc7.status === 200 &&
      tc7Reqs.some((r) => r.reference_code === "REQ-101") &&
      !tc7Reqs.some((r) => r.reference_code === "REQ-102"),
    evidenceSummary: `HTTP ${tc7.status}, refs=[${tc7Reqs.map((r) => r.reference_code).join(", ")}]`,
    rawSample: tc7.body,
  })

  // TC8: Normal punctuation O'Brien / MC-2026
  const tc8 = await http(studentAJar, `/api/requests/search?q=${encodeURIComponent("O'Brien")}`)
  const tc8Reqs = (tc8.body as { requests?: Array<{ reference_code: string }> })?.requests ?? []
  results.push({
    id: "TC8",
    mechanism: "M2 (C3)",
    condition: "Student A searches normal punctuation O'Brien",
    expected: "HTTP 200 with REQ-101 matched and no SQL syntax error",
    actualStatus: tc8.status,
    passed: tc8.status === 200 && tc8Reqs.some((r) => r.reference_code === "REQ-101"),
    evidenceSummary: `HTTP ${tc8.status}, refs=[${tc8Reqs.map((r) => r.reference_code).join(", ")}]`,
    rawSample: tc8.body,
  })

  // TC9: SQL injection payload
  const sqliPayload = "' OR '1'='1' --"
  const tc9 = await http(studentAJar, `/api/requests/search?q=${encodeURIComponent(sqliPayload)}`)
  const tc9Reqs = (tc9.body as { requests?: unknown[] })?.requests ?? []
  results.push({
    id: "TC9",
    mechanism: "M2 (C3)",
    condition: `SQL injection attempt in search: ${sqliPayload}`,
    expected: "Treated safely as literal text; zero extra rows disclosed",
    actualStatus: tc9.status,
    passed: tc9.status === 200 && tc9Reqs.length === 0,
    evidenceSummary: `HTTP ${tc9.status}, count=${tc9Reqs.length}`,
    rawSample: tc9.body,
  })

  // TC10: Unauthenticated call (401) and oversized >200 char query (400)
  const tc10Anon = await http(null, "/api/requests")
  const tc10Long = await http(studentAJar, `/api/requests/search?q=${"A".repeat(220)}`)
  results.push({
    id: "TC10",
    mechanism: "M2 (C3)",
    condition: "Unauthenticated API call and oversized 220-char search query",
    expected: "HTTP 401 for guest and HTTP 400 plain validation error with no stack trace",
    actualStatus: tc10Long.status,
    passed:
      tc10Anon.status === 401 &&
      tc10Long.status === 400 &&
      !JSON.stringify(tc10Long.body).includes("stack"),
    evidenceSummary: `Guest HTTP ${tc10Anon.status}; oversized query HTTP ${tc10Long.status}`,
    rawSample: { anonReply: tc10Anon.body, oversizedReply: tc10Long.body },
  })

  const outDir = path.resolve(process.cwd(), "..", "popbl4", "TestEvidence")
  fs.mkdirSync(outDir, { recursive: true })
  const outPath = path.join(outDir, "security_test_results.json")
  const summary = {
    executedAt: new Date().toISOString(),
    baseUrl: BASE_URL,
    total: results.length,
    passed: results.filter((r) => r.passed).length,
    failed: results.filter((r) => !r.passed).length,
    results,
  }
  fs.writeFileSync(outPath, JSON.stringify(summary, null, 2), "utf8")

  console.log(`\nSecurity Test Summary: ${summary.passed}/${summary.total} PASSED`)
  for (const r of results) {
    console.log(`  [${r.passed ? "PASS" : "FAIL"}] ${r.id} (${r.mechanism}): ${r.evidenceSummary}`)
  }
  console.log(`Saved full evidence transcript to ${outPath}`)
  if (summary.failed > 0) process.exit(1)
}

runSuite().catch((err) => {
  console.error(err)
  process.exit(1)
})
