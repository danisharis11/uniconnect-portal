import "server-only"
import { Resend } from "resend"

import { getServerEnv } from "@/lib/env"

export interface OtpDispatchResult {
  delivered: boolean
  mode: "resend" | "dev-console"
  recipientMasked: string
  devPreviewCode?: string
}

function maskEmail(email: string): string {
  const [local, domain] = email.split("@")
  if (!local || !domain) {
    return "***"
  }
  const visible = local.slice(0, Math.min(2, local.length))
  return `${visible}***@${domain}`
}

export async function sendAdminOtpEmail(
  accountEmail: string,
  code: string
): Promise<OtpDispatchResult> {
  const env = getServerEnv()
  const targetEmail = env.ADMIN_2FA_OVERRIDE_EMAIL || accountEmail
  const masked = maskEmail(targetEmail)

  if (!env.RESEND_API_KEY) {
    if (process.env.NODE_ENV !== "production") {
      return {
        delivered: true,
        mode: "dev-console",
        recipientMasked: masked,
        devPreviewCode: code,
      }
    }
    throw new Error("Email verification service is unavailable")
  }

  const resend = new Resend(env.RESEND_API_KEY)
  const { error } = await resend.emails.send({
    from: env.RESEND_FROM_EMAIL,
    to: [targetEmail],
    subject: `UniConnect Admin Verification Code: ${code}`,
    html: `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; max-width: 480px; margin: 0 auto; padding: 24px; color: #0f172a; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px;">
        <p style="font-size: 13px; font-weight: 600; color: #1b3b6f; margin: 0 0 8px;">UniConnect Student Services</p>
        <h2 style="font-size: 20px; margin: 0 0 12px;">Admin Sign-In Verification</h2>
        <p style="font-size: 14px; line-height: 1.6; color: #475569; margin: 0 0 20px;">
          Use the one-time code below to unlock the UniConnect Admin Console for <strong>${accountEmail}</strong>. This code expires in 5 minutes.
        </p>
        <div style="font-family: ui-monospace, SFMono-Regular, monospace; font-size: 28px; font-weight: 700; letter-spacing: 0.25em; text-align: center; padding: 16px; background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 10px; color: #0f172a;">
          ${code}
        </div>
        <p style="font-size: 12px; color: #64748b; margin: 20px 0 0;">
          If you did not request this sign-in, change your password immediately and alert the Lead System Administrator.
        </p>
      </div>
    `,
  })

  if (error) {
    throw new Error(`Failed to send verification email: ${error.message}`)
  }

  return {
    delivered: true,
    mode: "resend",
    recipientMasked: masked,
  }
}
