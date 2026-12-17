export type UserRole = "student" | "admin"

export type RequestCategory =
  | "Welfare Aid"
  | "Medical Leave"
  | "Academic Appeal"
  | "Document Verification"
  | "IT Account"

export type RequestStatus = "Submitted" | "Under Review" | "Approved" | "Rejected"

export type AuditOutcome = "ALLOWED" | "DENIED" | "FAILED" | "RATE_LIMITED" | "ERROR"

export interface Profile {
  id: string
  full_name: string
  matric_no: string | null
  email: string
  phone: string | null
  programme: string | null
  role: UserRole
  created_at: string
  updated_at: string
}

export interface ServiceRequest {
  id: string
  reference_code: string
  student_id: string
  category: RequestCategory
  title: string
  description: string
  status: RequestStatus
  staff_note: string | null
  attachment_path: string | null
  attachment_name: string | null
  attachment_mime: string | null
  attachment_size: number | null
  created_at: string
  updated_at: string
  student?: Pick<Profile, "full_name" | "matric_no" | "email" | "programme"> | null
}

export type NoticeCategory = "Academic" | "Welfare" | "Security" | "System"

export interface PublicNotice {
  id: string
  title: string
  category: NoticeCategory
  summary: string
  published_at: string
  is_pinned: boolean
}

export interface StudentDirectoryItem {
  id: string
  full_name: string
  matric_no: string | null
  email: string
  phone: string | null
  programme: string | null
  role: UserRole
  created_at: string
  totalRequests: number
  activeRequests: number
  approvedRequests: number
}

export interface StudentActivityItem {
  id: number
  created_at: string
  action: string
  target_id: string | null
  outcome: AuditOutcome
}

export type ChatScopeRole = "guest" | "student" | "admin_unverified" | "admin"

export interface ChatTurn {
  role: "user" | "assistant"
  content: string
}

export interface ChatApiResponse {
  reply: string
  scopeRole: ChatScopeRole
  provider: "groq" | "deterministic-fallback" | "security-guard"
  blockedByPolicy: boolean
  securityNotice?: string | null
  suggestedPrompts?: string[]
}

export interface AuditLogEntry {
  id: number
  created_at: string
  actor_id: string | null
  actor_role: string
  action: string
  target_id: string | null
  outcome: AuditOutcome
  ip_hash: string | null
  metadata: Record<string, unknown>
}

export interface SecurityTriageReport {
  riskLevel: "Low" | "Elevated" | "High"
  summary: string
  findings: Array<{
    pattern: string
    severity: "Low" | "Medium" | "High"
    evidence: string
    recommendedAction: string
  }>
  analyzedEvents: number
  generatedAt: string
  provider: "groq" | "deterministic-fallback"
}

export interface IntakeCheckResult {
  suggestedCategory: RequestCategory
  hasSensitiveWarning: boolean
  warnings: string[]
  guidance: string
  provider: "groq" | "deterministic-fallback"
}
