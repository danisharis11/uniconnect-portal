import { NextResponse } from "next/server"

import { checkStudentIntake } from "@/lib/ai/groq-security"
import { requireStudentOrAdmin } from "@/lib/security/authz"
import { intakeCheckSchema } from "@/lib/validators/schemas"

export async function POST(request: Request) {
  const guard = await requireStudentOrAdmin(request, "ai.intake_check")
  if (!guard.ok) {
    return guard.response
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: "Invalid request payload" }, { status: 400 })
  }

  const parsed = intakeCheckSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Provide a title and description first" },
      { status: 400 }
    )
  }

  const result = await checkStudentIntake(parsed.data.title, parsed.data.description)
  return NextResponse.json({ result })
}
