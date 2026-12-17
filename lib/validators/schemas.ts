import { z } from "zod"

export const REQUEST_CATEGORIES = [
  "Welfare Aid",
  "Medical Leave",
  "Academic Appeal",
  "Document Verification",
  "IT Account",
] as const

export const REQUEST_STATUSES = [
  "Submitted",
  "Under Review",
  "Approved",
  "Rejected",
] as const

export const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid university email address").max(160),
  password: z.string().min(1, "Password is required").max(128),
})

export const registerSchema = z.object({
  full_name: z.string().trim().min(2, "Full name is required").max(120),
  matric_no: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{2}\d{6}$/, "Matric number must follow format like AI260115"),
  email: z.string().trim().email("Enter a valid university email").max(160),
  programme: z.string().trim().min(3, "Enter your academic programme").max(120),
  password: z
    .string()
    .min(12, "Password must be at least 12 characters")
    .max(128)
    .regex(/[A-Z]/, "Include at least one uppercase letter")
    .regex(/[a-z]/, "Include at least one lowercase letter")
    .regex(/\d/, "Include at least one number")
    .regex(/[^A-Za-z0-9]/, "Include at least one symbol"),
})

export const verifyOtpSchema = z.object({
  challengeId: z.string().uuid("Invalid verification challenge"),
  code: z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit verification code"),
})

export const createRequestSchema = z.object({
  category: z.enum(REQUEST_CATEGORIES),
  title: z
    .string()
    .trim()
    .min(4, "Title must be at least 4 characters")
    .max(140, "Title must stay under 140 characters"),
  description: z
    .string()
    .trim()
    .min(10, "Provide at least 10 characters describing your request")
    .max(2000, "Description must stay under 2000 characters"),
})

export const updateStudentRequestSchema = z.object({
  title: z.string().trim().min(4).max(140).optional(),
  description: z.string().trim().min(10).max(2000).optional(),
})

export const adminUpdateRequestSchema = z.object({
  status: z.enum(REQUEST_STATUSES),
  staff_note: z.string().trim().max(1000).nullable().optional(),
})

export const updateProfileSchema = z.object({
  full_name: z.string().trim().min(2).max(120),
  phone: z
    .string()
    .trim()
    .regex(/^[0-9+\-\s]{7,20}$/, "Enter a valid phone number")
    .nullable()
    .or(z.literal("")),
  programme: z.string().trim().max(120).nullable().or(z.literal("")),
})

export const searchQuerySchema = z.object({
  q: z
    .string()
    .trim()
    .min(1, "Enter a search keyword")
    .max(200, "Search query cannot exceed 200 characters")
    .refine(
      (value) => !/[\u0000-\u001F\u007F]/.test(value),
      "Search query contains unsupported control characters"
    ),
  status: z.enum(REQUEST_STATUSES).optional(),
})

export const intakeCheckSchema = z.object({
  title: z.string().trim().min(3).max(140),
  description: z.string().trim().min(10).max(2000),
})

export const uuidParamSchema = z.string().uuid("Invalid resource identifier")

export const MAX_DOCUMENT_BYTES = 5 * 1024 * 1024

export const ALLOWED_DOCUMENT_MIMES = new Set([
  "application/pdf",
  "image/png",
  "image/jpeg",
])
