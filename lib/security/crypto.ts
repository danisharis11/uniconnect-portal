import "server-only"
import crypto from "node:crypto"

import { getServerEnv } from "@/lib/env"

function getHmacKey(): string {
  const env = getServerEnv()
  if (env.SESSION_HMAC_SECRET) {
    return env.SESSION_HMAC_SECRET
  }
  const seed = env.SUPABASE_SERVICE_ROLE_KEY ?? env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  return crypto
    .createHash("sha256")
    .update(`uniconnect-hmac:${seed}`)
    .digest("hex")
}

export function generateOtpCode(): string {
  return crypto.randomInt(100000, 1000000).toString()
}

export function generateSalt(): string {
  return crypto.randomBytes(16).toString("hex")
}

export function hashOtp(code: string, salt: string): string {
  return crypto.createHash("sha256").update(`${salt}:${code}`).digest("hex")
}

export function verifyOtpHash(code: string, salt: string, expectedHash: string): boolean {
  const actual = Buffer.from(hashOtp(code, salt), "hex")
  const expected = Buffer.from(expectedHash, "hex")
  if (actual.length !== expected.length) {
    return false
  }
  return crypto.timingSafeEqual(actual, expected)
}

export function hashIdentifier(raw: string): string {
  return crypto
    .createHmac("sha256", getHmacKey())
    .update(raw.trim().toLowerCase())
    .digest("hex")
    .slice(0, 32)
}

interface Admin2FAPayload {
  sub: string
  exp: number
}

export function signAdmin2FAToken(userId: string, ttlSeconds = 60 * 60 * 4): string {
  const payload: Admin2FAPayload = {
    sub: userId,
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  }
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url")
  const signature = crypto
    .createHmac("sha256", getHmacKey())
    .update(encoded)
    .digest("base64url")
  return `${encoded}.${signature}`
}

export function verifyAdmin2FAToken(token: string | undefined, expectedUserId: string): boolean {
  if (!token) {
    return false
  }
  const parts = token.split(".")
  if (parts.length !== 2) {
    return false
  }
  const [encoded, signature] = parts
  const expectedSig = crypto
    .createHmac("sha256", getHmacKey())
    .update(encoded)
    .digest("base64url")

  const sigBuf = Buffer.from(signature)
  const expBuf = Buffer.from(expectedSig)
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return false
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as Admin2FAPayload
    return parsed.sub === expectedUserId && parsed.exp > Math.floor(Date.now() / 1000)
  } catch {
    return false
  }
}

export function detectFileSignature(bytes: Uint8Array): "application/pdf" | "image/png" | "image/jpeg" | null {
  if (bytes.length < 4) {
    return null
  }
  // PDF: %PDF
  if (bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46) {
    return "application/pdf"
  }
  // PNG: 89 50 4E 47
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    return "image/png"
  }
  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg"
  }
  return null
}
