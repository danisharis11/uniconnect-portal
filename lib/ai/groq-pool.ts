import "server-only"
import Groq from "groq-sdk"

import { getGroqApiKeys, type GroqKeySlot } from "@/lib/env"

export const GROQ_PRIMARY_MODEL = "qwen/qwen3.8-27b"
export const GROQ_FALLBACK_MODEL = "openai/gpt-oss-20b"

const RATE_LIMIT_COOLDOWN_MS = 30_000
const AUTH_ERROR_COOLDOWN_MS = 5 * 60_000
const REQUEST_TIMEOUT_MS = 12_000

interface PoolState {
  cursor: number
  cooldownUntil: Map<string, number>
  clients: Map<string, Groq>
}

const globalForGroqPool = globalThis as typeof globalThis & {
  __ucGroqPoolState?: PoolState
}

function getPoolState(): PoolState {
  if (!globalForGroqPool.__ucGroqPoolState) {
    globalForGroqPool.__ucGroqPoolState = {
      cursor: 0,
      cooldownUntil: new Map(),
      clients: new Map(),
    }
  }
  return globalForGroqPool.__ucGroqPoolState
}

function getClientForSlot(slot: GroqKeySlot): Groq {
  const state = getPoolState()
  const cacheKey = `${slot.slot}:${slot.apiKey.length}:${slot.apiKey.slice(-6)}`
  let client = state.clients.get(cacheKey)
  if (!client) {
    client = new Groq({ apiKey: slot.apiKey, timeout: REQUEST_TIMEOUT_MS, maxRetries: 0 })
    state.clients.set(cacheKey, client)
  }
  return client
}

function getErrorStatus(err: unknown): number | null {
  if (typeof err === "object" && err !== null && "status" in err) {
    const status = (err as { status?: unknown }).status
    if (typeof status === "number") return status
  }
  return null
}

function stripReasoningBlocks(text: string): string {
  return text.replace(/<think>[\s\S]*?<\/think>/gi, "").trim()
}

function stripJsonCodeFences(text: string): string {
  const trimmed = text.trim()
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i)
  return fenced ? fenced[1].trim() : trimmed
}

function isValidJsonObject(text: string): boolean {
  try {
    const parsed = JSON.parse(text)
    return typeof parsed === "object" && parsed !== null
  } catch {
    return false
  }
}

export interface GroqCompletionRequest {
  messages: Array<{ role: "system" | "user" | "assistant"; content: string }>
  temperature: number
  maxTokens: number
  jsonMode?: boolean
}

export interface GroqCompletionResult {
  content: string
  slot: string
  model: string
  attempts: number
}

/**
 * Executes a Groq chat completion using round-robin key rotation across
 * GROQ_API1, GROQ_API2, ... with automatic failover on 429 / 401 / 5xx / timeout
 * and automatic model fallback if the primary model is unavailable.
 */
export async function runGroqChatCompletion(
  req: GroqCompletionRequest
): Promise<GroqCompletionResult | null> {
  const keys = getGroqApiKeys()
  if (keys.length === 0) {
    return null
  }

  const state = getPoolState()
  const now = Date.now()
  const startIdx = state.cursor % keys.length
  state.cursor = (state.cursor + 1) % Number.MAX_SAFE_INTEGER

  // Build round-robin ring starting at the next cursor slot
  const ordered: GroqKeySlot[] = []
  for (let offset = 0; offset < keys.length; offset++) {
    ordered.push(keys[(startIdx + offset) % keys.length])
  }

  // Prefer healthy slots first; keep cooling-down slots at the tail as last resort
  const ready = ordered.filter((k) => (state.cooldownUntil.get(k.slot) ?? 0) <= now)
  const cooling = ordered
    .filter((k) => (state.cooldownUntil.get(k.slot) ?? 0) > now)
    .sort((a, b) => (state.cooldownUntil.get(a.slot) ?? 0) - (state.cooldownUntil.get(b.slot) ?? 0))
  const candidates = [...ready, ...cooling]

  let attempts = 0

  for (const keySlot of candidates) {
    const client = getClientForSlot(keySlot)
    const modelsToTry = [GROQ_PRIMARY_MODEL, GROQ_FALLBACK_MODEL]

    for (const model of modelsToTry) {
      attempts += 1
      try {
        const completion = await client.chat.completions.create({
          model,
          temperature: req.temperature,
          max_tokens: req.maxTokens,
          ...(req.jsonMode ? { response_format: { type: "json_object" as const } } : {}),
          messages: req.messages,
        })

        const raw = completion.choices[0]?.message?.content
        const stripped = raw ? stripReasoningBlocks(raw) : ""
        const cleaned = req.jsonMode ? stripJsonCodeFences(stripped) : stripped
        const validContent = Boolean(cleaned) && (!req.jsonMode || isValidJsonObject(cleaned))
        if (validContent) {
          state.cooldownUntil.delete(keySlot.slot)
          return {
            content: cleaned,
            slot: keySlot.slot,
            model: completion.model || model,
            attempts,
          }
        }
        // Empty or malformed JSON completion: try fallback model on same key, else next key
        continue
      } catch (err) {
        const status = getErrorStatus(err)

        // Model unavailable or JSON-mode rejection on primary model -> try fallback model on same key
        if (status === 404 || (status === 400 && req.jsonMode)) {
          continue
        }

        // Rate limited -> cool down this key briefly and fail over to next round-robin key
        if (status === 429) {
          state.cooldownUntil.set(keySlot.slot, Date.now() + RATE_LIMIT_COOLDOWN_MS)
          break
        }

        // Auth/permission failure -> cool down this key longer and fail over to next key
        if (status === 401 || status === 403) {
          state.cooldownUntil.set(keySlot.slot, Date.now() + AUTH_ERROR_COOLDOWN_MS)
          break
        }

        // Transient 5xx / network timeout -> fail over to next key immediately
        break
      }
    }
  }

  return null
}

/**
 * Resets round-robin cursor and cooldown table (intended for deterministic tests).
 */
export function resetGroqPoolState(): void {
  const state = getPoolState()
  state.cursor = 0
  state.cooldownUntil.clear()
}
