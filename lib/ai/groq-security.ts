import "server-only"
import { z } from "zod"

import { runGroqChatCompletion } from "@/lib/ai/groq-pool"
import { getGroqApiKeys } from "@/lib/env"
import type {
  AuditLogEntry,
  IntakeCheckResult,
  RequestCategory,
  SecurityTriageReport,
} from "@/lib/types"
import { REQUEST_CATEGORIES } from "@/lib/validators/schemas"

const triageSchema = z.object({
  riskLevel: z.enum(["Low", "Elevated", "High"]),
  summary: z.string().min(10).max(600),
  findings: z
    .array(
      z.object({
        pattern: z.string().min(3).max(160),
        severity: z.enum(["Low", "Medium", "High"]),
        evidence: z.string().min(3).max(320),
        recommendedAction: z.string().min(5).max(320),
      })
    )
    .max(5),
})

const intakeAiSchema = z.object({
  suggestedCategory: z.enum(REQUEST_CATEGORIES),
  warnings: z.array(z.string().min(3).max(220)).max(4),
  guidance: z.string().min(10).max(320),
})

function clampText(value: unknown, maxLen: number): string {
  if (typeof value !== "string") return ""
  const clean = value.replace(/\s+/g, " ").trim()
  if (clean.length <= maxLen) return clean
  const sliced = clean.slice(0, maxLen - 3)
  const lastSpace = sliced.lastIndexOf(" ")
  const cut = lastSpace > maxLen * 0.6 ? sliced.slice(0, lastSpace) : sliced
  return `${cut.replace(/[.,;:\s]+$/, "")}...`
}

function normalizeRiskLevel(value: unknown, fallback: "Low" | "Elevated" | "High"): "Low" | "Elevated" | "High" {
  const v = typeof value === "string" ? value.trim().toLowerCase() : ""
  if (v === "low" || v === "minimal" || v === "normal") return "Low"
  if (v === "elevated" || v === "medium" || v === "moderate") return "Elevated"
  if (v === "high" || v === "critical" || v === "severe") return "High"
  return fallback
}

function normalizeSeverity(value: unknown): "Low" | "Medium" | "High" {
  const v = typeof value === "string" ? value.trim().toLowerCase() : ""
  if (v === "high" || v === "critical" || v === "severe") return "High"
  if (v === "medium" || v === "moderate" || v === "elevated") return "Medium"
  return "Low"
}

function normalizeCategory(value: unknown, fallback: RequestCategory): RequestCategory {
  if (typeof value !== "string") return fallback
  const needle = value.trim().toLowerCase()
  const matched = REQUEST_CATEGORIES.find((c) => c.toLowerCase() === needle)
  return matched ?? fallback
}

function deterministicTriage(logs: AuditLogEntry[]): SecurityTriageReport {
  const deniedCount = logs.filter((l) => l.outcome === "DENIED").length
  const rateLimited = logs.filter((l) => l.outcome === "RATE_LIMITED").length
  const failedOtp = logs.filter(
    (l) => l.action === "auth.verify_2fa" && l.outcome === "FAILED"
  ).length

  const findings: SecurityTriageReport["findings"] = []
  if (deniedCount >= 2) {
    findings.push({
      pattern: "Repeated unauthorised access denials (HTTP 403)",
      severity: deniedCount >= 5 ? "High" : "Medium",
      evidence: `${deniedCount} denied access events recorded across recent logs.`,
      recommendedAction: "Inspect actor UUIDs for IDOR probing or role escalation attempts.",
    })
  }
  if (rateLimited > 0) {
    findings.push({
      pattern: "Login rate limit triggered (HTTP 429)",
      severity: "Medium",
      evidence: `${rateLimited} throttled login attempts recorded.`,
      recommendedAction: "Verify targeted email accounts and confirm password lockout status.",
    })
  }
  if (failedOtp > 0) {
    findings.push({
      pattern: "Failed admin 2FA verification",
      severity: "High",
      evidence: `${failedOtp} invalid 2FA code submissions detected.`,
      recommendedAction: "Confirm with the staff member whether their password may be phished.",
    })
  }

  const riskLevel =
    failedOtp > 0 || deniedCount >= 5
      ? "High"
      : deniedCount > 0 || rateLimited > 0
        ? "Elevated"
        : "Low"

  return {
    riskLevel,
    summary:
      findings.length > 0
        ? `Detected ${findings.length} security pattern(s) across ${logs.length} recent audit events.`
        : `Reviewed ${logs.length} recent audit events with no suspicious spikes detected.`,
    findings,
    analyzedEvents: logs.length,
    generatedAt: new Date().toISOString(),
    provider: "deterministic-fallback",
  }
}

export async function triageAuditLogs(logs: AuditLogEntry[]): Promise<SecurityTriageReport> {
  const baseline = deterministicTriage(logs)

  if (getGroqApiKeys().length === 0 || logs.length === 0) {
    return baseline
  }

  // Only anonymised event counters and metadata are sent externally; zero PII leaves the server.
  const compactEvents = logs.slice(0, 40).map((entry) => ({
    at: entry.created_at,
    role: entry.actor_role,
    action: entry.action,
    outcome: entry.outcome,
    reason: typeof entry.metadata?.reason === "string" ? entry.metadata.reason : null,
  }))

  try {
    const completion = await runGroqChatCompletion({
      temperature: 0.1,
      maxTokens: 1024,
      jsonMode: true,
      messages: [
        {
          role: "system",
          content:
            'You are a university SOC analyst triaging anonymised portal audit logs. Return strictly JSON matching {"riskLevel":"Low"|"Elevated"|"High","summary":"string","findings":[{"pattern":"string","severity":"Low"|"Medium"|"High","evidence":"string","recommendedAction":"string"}]}. Keep findings concise (max 5 findings, under 180 chars per field), factual and grounded only in the supplied events.',
        },
        {
          role: "user",
          content: JSON.stringify({ eventCount: compactEvents.length, events: compactEvents }),
        },
      ],
    })

    if (!completion?.content) {
      return baseline
    }
    const rawJson = JSON.parse(completion.content) as Record<string, unknown>
    const rawFindings = Array.isArray(rawJson.findings) ? rawJson.findings : []
    const normalized = {
      riskLevel: normalizeRiskLevel(rawJson.riskLevel, baseline.riskLevel),
      summary: clampText(rawJson.summary, 600),
      findings: rawFindings
        .slice(0, 5)
        .filter((f): f is Record<string, unknown> => typeof f === "object" && f !== null)
        .map((f) => ({
          pattern: clampText(f.pattern, 160),
          severity: normalizeSeverity(f.severity),
          evidence: clampText(f.evidence, 320),
          recommendedAction: clampText(f.recommendedAction, 320),
        }))
        .filter(
          (f) => f.pattern.length >= 3 && f.evidence.length >= 3 && f.recommendedAction.length >= 5
        ),
    }

    const parsed = triageSchema.safeParse(normalized)
    if (!parsed.success) {
      return baseline
    }

    return {
      ...parsed.data,
      analyzedEvents: compactEvents.length,
      generatedAt: new Date().toISOString(),
      provider: "groq",
    }
  } catch {
    return baseline
  }
}

function deterministicIntakeCheck(title: string, description: string): IntakeCheckResult {
  const combined = `${title} ${description}`
  const lower = combined.toLowerCase()
  const warnings: string[] = []

  if (/\b\d{6}-\d{2}-\d{4}\b/.test(combined) || /\b\d{12}\b/.test(combined)) {
    warnings.push("Possible Malaysian IC number detected. Remove full IC numbers from ticket text.")
  }
  if (/(?:password|passwd|pin\s*code|otp)\s*[:=]/i.test(combined)) {
    warnings.push("Possible password or PIN detected. Never share login credentials in requests.")
  }
  if (/\b(?:\d{4}[\s-]?){3}\d{4}\b/.test(combined)) {
    warnings.push("Possible bank card number detected. Remove payment card details before submitting.")
  }

  let suggestedCategory: RequestCategory = "Welfare Aid"
  if (/medical|mc\b|clinic|hospital|sick|doctor/.test(lower)) {
    suggestedCategory = "Medical Leave"
  } else if (/appeal|grade|exam|defer|course|credit/.test(lower)) {
    suggestedCategory = "Academic Appeal"
  } else if (/transcript|letter|verify|certificate|confirmation/.test(lower)) {
    suggestedCategory = "Document Verification"
  } else if (/login|portal|email|wifi|account|reset/.test(lower)) {
    suggestedCategory = "IT Account"
  }

  return {
    suggestedCategory,
    hasSensitiveWarning: warnings.length > 0,
    warnings,
    guidance:
      warnings.length > 0
        ? "Remove flagged sensitive strings before submitting. Attach official documents via encrypted upload instead."
        : `Ready to submit under ${suggestedCategory}. Attach supporting PDF or image files if applicable.`,
    provider: "deterministic-fallback",
  }
}

export async function checkStudentIntake(
  title: string,
  description: string
): Promise<IntakeCheckResult> {
  const baseline = deterministicIntakeCheck(title, description)

  // Skip external API call when local regex already caught raw PII so sensitive text stays local.
  if (baseline.hasSensitiveWarning || getGroqApiKeys().length === 0) {
    return baseline
  }

  try {
    const completion = await runGroqChatCompletion({
      temperature: 0.1,
      maxTokens: 480,
      jsonMode: true,
      messages: [
        {
          role: "system",
          content: `Classify a university student service request into one of ${REQUEST_CATEGORIES.join(", ")} and flag any accidental sensitive data (passwords, IC numbers, bank numbers). Return strictly JSON: {"suggestedCategory":"...","warnings":["..."],"guidance":"short 1 sentence advice"}.`,
        },
        {
          role: "user",
          content: JSON.stringify({ title, description: description.slice(0, 800) }),
        },
      ],
    })

    if (!completion?.content) {
      return baseline
    }
    const rawJson = JSON.parse(completion.content) as Record<string, unknown>
    const rawWarnings = Array.isArray(rawJson.warnings) ? rawJson.warnings : []
    const normalized = {
      suggestedCategory: normalizeCategory(rawJson.suggestedCategory, baseline.suggestedCategory),
      warnings: rawWarnings
        .slice(0, 4)
        .map((w) => clampText(w, 220))
        .filter((w) => w.length >= 3),
      guidance: clampText(rawJson.guidance, 320),
    }

    const parsed = intakeAiSchema.safeParse(normalized)
    if (!parsed.success) {
      return baseline
    }

    return {
      suggestedCategory: parsed.data.suggestedCategory,
      hasSensitiveWarning: parsed.data.warnings.length > 0,
      warnings: parsed.data.warnings,
      guidance: parsed.data.guidance,
      provider: "groq",
    }
  } catch {
    return baseline
  }
}
