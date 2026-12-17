import fs from "node:fs"
import path from "node:path"
import { createClient } from "@supabase/supabase-js"

function loadEnvLocal() {
  const envPath = path.resolve(process.cwd(), ".env.local")
  if (!fs.existsSync(envPath)) {
    throw new Error("Missing .env.local. Copy .env.example to .env.local and fill in Supabase credentials.")
  }
  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/)
  for (const line of lines) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith("#")) continue
    const idx = trimmed.indexOf("=")
    if (idx === -1) continue
    const key = trimmed.slice(0, idx).trim()
    const val = trimmed.slice(idx + 1).trim().replace(/^["']|["']$/g, "")
    if (!process.env[key]) {
      process.env[key] = val
    }
  }
}

const MINIMAL_PDF = Buffer.from(
  "%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n3 0 obj<</Type/Page/MediaBox[0 0 300 144]/Parent 2 0 R/Contents 4 0 R>>endobj\n4 0 obj<</Length 56>>stream\nBT /F1 12 Tf 24 80 Td (UniConnect Dummy Medical Slip) Tj ET\nendstream\nendobj\nxref\n0 5\n0000000000 65535 f \n0000000009 00000 n \n0000000056 00000 n \n0000000111 00000 n \n0000000190 00000 n \ntrailer<</Size 5/Root 1 0 R>>\nstartxref\n296\n%%EOF\n",
  "utf8"
)

const DUMMY_USERS = [
  {
    email: "studentA@test.uniconnect.edu",
    password: "StudentA#2026Secure!",
    role: "student" as const,
    full_name: "Aiman Hakim (Dummy Student A)",
    matric_no: "AI269901",
    phone: "011-23456701",
    programme: "Bachelor of Computer Science (Information Security)",
  },
  {
    email: "studentB@test.uniconnect.edu",
    password: "StudentB#2026Secure!",
    role: "student" as const,
    full_name: "Farah Nabila (Dummy Student B)",
    matric_no: "CI269902",
    phone: "011-23456702",
    programme: "Bachelor of Computer Science (Software Engineering)",
  },
  {
    email: "admin1@test.uniconnect.edu",
    password: "AdminStaff#2026Secure!",
    role: "admin" as const,
    full_name: "Pn. Hajar Rahman (Dummy Officer)",
    matric_no: "STF-0041",
    phone: "07-4537000",
    programme: "UniConnect Student Services Unit",
  },
]

async function runSeed() {
  loadEnvLocal()

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !serviceKey) {
    throw new Error("NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required")
  }

  const supabase = createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  })

  const { data: existingList } = await supabase.auth.admin.listUsers()
  const userIds: Record<string, string> = {}

  for (const account of DUMMY_USERS) {
    const existing = existingList?.users.find(
      (u) => u.email?.toLowerCase() === account.email.toLowerCase()
    )

    let userId: string
    if (existing) {
      await supabase.auth.admin.updateUserById(existing.id, {
        password: account.password,
        email_confirm: true,
        app_metadata: { role: account.role },
      })
      userId = existing.id
    } else {
      const { data: created, error } = await supabase.auth.admin.createUser({
        email: account.email,
        password: account.password,
        email_confirm: true,
        app_metadata: { role: account.role },
      })
      if (error || !created.user) {
        throw new Error(`Failed creating ${account.email}: ${error?.message}`)
      }
      userId = created.user.id
    }

    userIds[account.email] = userId

    const { error: profileErr } = await supabase.from("profiles").upsert({
      id: userId,
      full_name: account.full_name,
      matric_no: account.matric_no,
      email: account.email,
      phone: account.phone,
      programme: account.programme,
      role: account.role,
    })
    if (profileErr) {
      throw new Error(`Profile upsert failed for ${account.email}: ${profileErr.message}`)
    }
  }

  const studentAId = userIds["studentA@test.uniconnect.edu"]
  const studentBId = userIds["studentB@test.uniconnect.edu"]

  const filePathA = `${studentAId}/req-101/medical-slip-mc-2026.pdf`
  const filePathB = `${studentBId}/req-102/confidential-medical-slip-b.pdf`

  await supabase.storage
    .from("student-documents")
    .upload(filePathA, MINIMAL_PDF, { contentType: "application/pdf", upsert: true })
  await supabase.storage
    .from("student-documents")
    .upload(filePathB, MINIMAL_PDF, { contentType: "application/pdf", upsert: true })

  interface SeedRequest {
    reference_code: string
    student_id: string
    category: string
    title: string
    description: string
    status: string
    staff_note: string | null
    attachment_path: string | null
    attachment_name: string | null
    attachment_mime: string | null
    attachment_size: number | null
  }

  const sampleRequests: SeedRequest[] = [
    {
      reference_code: "REQ-101",
      student_id: studentAId,
      category: "Medical Leave",
      title: "Medical leave certificate MC-2026 for BIT 21403 lab",
      description:
        "Attached clinic medical slip MC-2026 issued by Dr. O'Brien for two days of excused absence.",
      status: "Under Review",
      staff_note: "Received by Student Services counter. Pending verification.",
      attachment_path: filePathA,
      attachment_name: "medical-slip-mc-2026.pdf",
      attachment_mime: "application/pdf",
      attachment_size: MINIMAL_PDF.byteLength,
    },
    {
      reference_code: "REQ-102",
      student_id: studentBId,
      category: "Welfare Aid",
      title: "Confidential Student B medical assistance appeal",
      description:
        "Private financial assistance application for Student B hospitalisation bill. Must remain invisible to Student A.",
      status: "Submitted",
      staff_note: null,
      attachment_path: filePathB,
      attachment_name: "confidential-medical-slip-b.pdf",
      attachment_mime: "application/pdf",
      attachment_size: MINIMAL_PDF.byteLength,
    },
    {
      reference_code: "REQ-103",
      student_id: studentAId,
      category: "Document Verification",
      title: "Student status verification letter for hostel renewal",
      description:
        "Requesting an official active-enrolment confirmation letter for Semester I 2026/2027 hostel check-in.",
      status: "Approved",
      staff_note: "Letter verified and ready for collection at Student Services desk.",
      attachment_path: null,
      attachment_name: null,
      attachment_mime: null,
      attachment_size: null,
    },
  ]

  for (const item of sampleRequests) {
    const { error } = await supabase
      .from("service_requests")
      .upsert(item, { onConflict: "reference_code" })
    if (error) {
      throw new Error(`Request seed failed (${item.reference_code}): ${error.message}`)
    }
  }

  console.log("Seed completed successfully:")
  console.log("  Student A:", "studentA@test.uniconnect.edu", "/ StudentA#2026Secure!")
  console.log("  Student B:", "studentB@test.uniconnect.edu", "/ StudentB#2026Secure!")
  console.log("  Admin 1:  ", "admin1@test.uniconnect.edu", "/ AdminStaff#2026Secure!")
  console.log("  Requests:  REQ-101 (Student A), REQ-102 (Student B), REQ-103 (Student A)")
}

runSeed().catch((err) => {
  console.error(err)
  process.exit(1)
})
