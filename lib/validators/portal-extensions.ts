import { z } from "zod"

export const NOTICE_CATEGORIES = [
  "Academic",
  "Welfare",
  "Security",
  "System",
] as const

export const createNoticeSchema = z.object({
  title: z
    .string()
    .trim()
    .min(4, "Notice title must be at least 4 characters")
    .max(160, "Notice title must stay under 160 characters"),
  category: z.enum(NOTICE_CATEGORIES),
  summary: z
    .string()
    .trim()
    .min(10, "Notice summary must be at least 10 characters")
    .max(600, "Notice summary must stay under 600 characters"),
  is_pinned: z.boolean().default(false),
})

export const updateNoticeSchema = z
  .object({
    title: z.string().trim().min(4).max(160).optional(),
    category: z.enum(NOTICE_CATEGORIES).optional(),
    summary: z.string().trim().min(10).max(600).optional(),
    is_pinned: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Provide at least one field to update",
  })

export const chatRequestSchema = z.object({
  message: z
    .string()
    .trim()
    .min(1, "Enter a message")
    .max(600, "Message must stay under 600 characters")
    .refine(
      (value) => !/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/.test(value),
      "Message contains unsupported control characters"
    ),
  history: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().trim().min(1).max(700),
      })
    )
    .max(8)
    .default([]),
})
