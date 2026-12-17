"use client"

import * as React from "react"
import { ChatCircleTextIcon, ShieldCheckIcon, ShieldWarningIcon } from "@phosphor-icons/react"
import { cn } from "cn"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group"
import { ScrollArea } from "@/components/ui/scroll-area"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { Spinner } from "@/components/ui/spinner"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import type { ChatApiResponse, ChatScopeRole, ChatTurn } from "@/lib/types"

interface UiChatMessage {
  id: string
  role: "user" | "assistant"
  content: string
  provider?: ChatApiResponse["provider"]
  blockedByPolicy?: boolean
  securityNotice?: string | null
}

function renderInlineFormatting(text: string): React.ReactNode[] {
  const tokens = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g)
  return tokens.map((token, idx) => {
    if (token.startsWith("**") && token.endsWith("**") && token.length > 4) {
      return (
        <strong key={idx} className="font-semibold">
          {token.slice(2, -2)}
        </strong>
      )
    }
    if (token.startsWith("`") && token.endsWith("`") && token.length > 2) {
      return (
        <code
          key={idx}
          className="rounded-sm bg-background/80 px-1 py-0.5 font-mono text-xs text-primary"
        >
          {token.slice(1, -1)}
        </code>
      )
    }
    return <span key={idx}>{token}</span>
  })
}

function getScopeMeta(scopeRole: ChatScopeRole): {
  badge: string
  description: string
  greeting: string
  starters: string[]
} {
  if (scopeRole === "admin") {
    return {
      badge: "Staff Operations",
      description:
        "Summarizes ticket queues, student counts, campus notices, and recent audit activity.",
      greeting:
        "Welcome to UniConnect Staff Support. Ask about the current ticket queue, recent audit activity, or managing campus notices and student accounts.",
      starters: [
        "Summarize the current ticket queue",
        "Any unusual activity in recent logs?",
        "How do I publish a pinned campus notice?",
      ],
    }
  }
  if (scopeRole === "student") {
    return {
      badge: "Student Account",
      description: "Answers questions about campus notices, services, and your own requests.",
      greeting:
        "Welcome to UniConnect Support. Ask about your request status, editing submitted drafts, attaching supporting files, or current campus notices.",
      starters: [
        "What is the status of my requests?",
        "Which requests can I still edit?",
        "Show the latest campus notices",
      ],
    }
  }
  if (scopeRole === "admin_unverified") {
    return {
      badge: "Public Info",
      description:
        "Complete staff email verification to access queue summaries. Public portal help is available now.",
      greeting:
        "Complete your staff email verification to unlock operations summaries. Until then, ask about campus notices or general portal services.",
      starters: [
        "How does staff email verification work?",
        "Show the latest campus notices",
        "What services are available here?",
      ],
    }
  }
  return {
    badge: "Public Info",
    description:
      "Answers questions about UTHM Student Services, campus notices, and submitting requests.",
    greeting:
      "Welcome to UniConnect Support. Ask about campus notices, service requests, accepted document formats, or registering a student account.",
    starters: [
      "What services can I apply for?",
      "Show the latest campus notices",
      "How do I upload supporting documents?",
    ],
  }
}

export function RoleAssistantDrawer({
  scopeRole,
  showFloatingLauncher = true,
}: {
  scopeRole: ChatScopeRole
  showFloatingLauncher?: boolean
}) {
  const meta = getScopeMeta(scopeRole)
  const [open, setOpen] = React.useState(false)
  const [tooltipOpen, setTooltipOpen] = React.useState(false)
  const suppressTooltipUntilRef = React.useRef(0)
  const [input, setInput] = React.useState("")
  const [sending, setSending] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [messages, setMessages] = React.useState<UiChatMessage[]>([
    {
      id: "welcome",
      role: "assistant",
      content: meta.greeting,
    },
  ])
  const scrollViewportRef = React.useRef<HTMLDivElement>(null)
  const wasOpenRef = React.useRef(false)
  const msgCounterRef = React.useRef(0)

  React.useEffect(() => {
    const onOpenAssist = () => {
      setTooltipOpen(false)
      setOpen(true)
    }
    window.addEventListener("uc:open-assist", onOpenAssist)
    return () => window.removeEventListener("uc:open-assist", onOpenAssist)
  }, [])

  function handleSheetOpenChange(nextOpen: boolean) {
    setOpen(nextOpen)
    setTooltipOpen(false)
    if (!nextOpen) {
      suppressTooltipUntilRef.current = Date.now() + 350
    }
  }

  React.useEffect(() => {
    const justOpened = open && !wasOpenRef.current
    wasOpenRef.current = open
    if (!open) return

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches

    const rafId = window.requestAnimationFrame(() => {
      const vp = scrollViewportRef.current
      if (!vp) return
      if (justOpened && messages.length <= 1 && !sending) {
        vp.scrollTo({ top: 0, behavior: "auto" })
        return
      }
      vp.scrollTo({
        top: vp.scrollHeight,
        behavior: prefersReduced || justOpened ? "auto" : "smooth",
      })
    })
    return () => window.cancelAnimationFrame(rafId)
  }, [open, messages.length, sending])

  function nextMsgId(prefix: "u" | "a"): string {
    msgCounterRef.current += 1
    return `${prefix}-${msgCounterRef.current}`
  }

  function resetChat() {
    if (sending) return
    setError(null)
    setInput("")
    setMessages([{ id: "welcome", role: "assistant", content: meta.greeting }])
  }

  async function sendMessage(text: string) {
    const trimmed = text.trim()
    if (!trimmed || sending) return
    if (trimmed.length > 600) {
      setError("Questions are limited to 600 characters.")
      return
    }

    setError(null)
    const userMsg: UiChatMessage = {
      id: nextMsgId("u"),
      role: "user",
      content: trimmed,
    }
    const history: ChatTurn[] = messages
      .filter((m) => m.id !== "welcome" && !m.blockedByPolicy)
      .slice(-6)
      .map((m) => ({ role: m.role, content: m.content.slice(0, 900) }))

    setMessages((prev) => [...prev, userMsg])
    setInput("")
    setSending(true)

    try {
      const res = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: trimmed, history }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setError(data.error ?? "Support service is temporarily busy. Please try again shortly.")
        return
      }
      const typed = data as ChatApiResponse
      setMessages((prev) => [
        ...prev,
        {
          id: nextMsgId("a"),
          role: "assistant",
          content: typed.reply,
          provider: typed.provider,
          blockedByPolicy: typed.blockedByPolicy,
          securityNotice: typed.securityNotice,
        },
      ])
    } catch {
      setError("Connection interrupted while contacting UniConnect Support.")
    } finally {
      setSending(false)
    }
  }

  return (
    <>
      {showFloatingLauncher && (
        <Tooltip
          open={!open && tooltipOpen}
          onOpenChange={(next) => {
            if (open || Date.now() < suppressTooltipUntilRef.current) {
              setTooltipOpen(false)
              return
            }
            setTooltipOpen(next)
          }}
        >
          <TooltipTrigger
            type="button"
            onClick={() => {
              setTooltipOpen(false)
              setOpen(true)
            }}
            aria-label="Open UniConnect Support chat"
            aria-expanded={open}
            aria-hidden={open}
            tabIndex={open ? -1 : 0}
            className={cn(
              "fixed right-6 bottom-6 z-40 hidden size-12 cursor-pointer items-center justify-center rounded-full border border-[#64B5F6]/30 bg-primary text-primary-foreground shadow-lg shadow-black/20 transition-all duration-200 hover:-translate-y-0.5 hover:bg-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:hover:translate-y-0 md:inline-flex dark:border-[#64B5F6]/40 dark:bg-secondary dark:text-white dark:hover:bg-secondary/90 print:hidden",
              open
                ? "invisible pointer-events-none scale-90 opacity-0"
                : "visible scale-100 opacity-100"
            )}
          >
            <ChatCircleTextIcon className="size-6" weight="fill" aria-hidden="true" />
          </TooltipTrigger>
          <TooltipContent side="left" sideOffset={10}>
            Ask UniConnect Support
          </TooltipContent>
        </Tooltip>
      )}

      <Sheet open={open} onOpenChange={handleSheetOpenChange}>
        <SheetContent
          side="right"
          className="inset-x-0 top-auto right-0 bottom-0 left-0 flex h-[88dvh] w-full max-w-none flex-col overflow-hidden rounded-t-xl border-t border-l-0 p-0 sm:max-w-none max-md:[@media(max-height:500px)]:h-[96dvh] max-md:data-starting-style:translate-x-0 max-md:data-starting-style:translate-y-10 max-md:data-ending-style:translate-x-0 max-md:data-ending-style:translate-y-10 md:inset-y-0 md:top-0 md:right-0 md:bottom-0 md:left-auto md:h-dvh md:max-w-md md:rounded-none md:border-t-0 md:border-l"
          closeButtonClassName="top-2 right-2 size-11 text-white hover:bg-white/15 hover:text-white md:top-2.5 md:right-2.5 md:size-9 [@media(max-height:500px)]:top-1.5"
        >
          <SheetHeader className="shrink-0 border-b border-white/15 bg-[#102A43] py-3 pr-14 pl-4 text-left text-white sm:py-3.5 sm:pr-16 dark:bg-[#081320] [@media(max-height:500px)]:py-2.5">
            <SheetTitle className="text-base font-semibold text-white">
              UniConnect Support Desk
            </SheetTitle>
            <SheetDescription className="text-xs text-white/80 [@media(max-height:500px)]:hidden">
              {meta.description}
            </SheetDescription>
          </SheetHeader>

          <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
            <div className="shrink-0 space-y-1.5 border-b border-border bg-muted px-3.5 py-2 sm:px-4 sm:py-2.5 [@media(max-height:500px)]:py-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-medium text-primary">Scope:</span>
                  <span className="inline-flex items-center rounded-sm border border-border bg-background px-2 py-0.5 font-mono text-xs font-semibold text-primary">
                    {meta.badge}
                  </span>
                </div>
                {messages.length > 1 && (
                  <Button
                    type="button"
                    size="xs"
                    variant="ghost"
                    disabled={sending}
                    onClick={resetChat}
                    className="min-h-10 cursor-pointer px-2.5 text-xs text-muted-foreground hover:text-primary md:min-h-8"
                  >
                    Clear
                  </Button>
                )}
              </div>
            </div>

            <ScrollArea viewportRef={scrollViewportRef} className="min-h-0 flex-1 overflow-hidden">
              <div
                className="flex flex-col gap-3 px-3.5 py-3 sm:gap-4 sm:px-4 sm:py-4"
                aria-live="polite"
              >
                {messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={cn(
                      "flex max-w-[85%] min-w-0 flex-col gap-1.5",
                      msg.role === "user" ? "ml-8 self-end" : "mr-4 self-start"
                    )}
                  >
                    <div
                      className={cn(
                        "rounded-lg px-3.5 py-2.5 text-sm wrap-break-word",
                        msg.role === "user"
                          ? "bg-secondary text-secondary-foreground"
                          : msg.blockedByPolicy
                            ? "border border-warning/35 bg-warning-surface text-foreground"
                            : "border border-border bg-muted text-accent-foreground"
                      )}
                    >
                      {msg.blockedByPolicy && (
                        <p className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-warning">
                          <ShieldWarningIcon
                            className="size-3.5 shrink-0"
                            weight="bold"
                            aria-hidden="true"
                          />
                          Access Restricted
                        </p>
                      )}
                      <p className="leading-relaxed whitespace-pre-line wrap-break-word">
                        {msg.role === "assistant"
                          ? renderInlineFormatting(msg.content)
                          : msg.content}
                      </p>
                    </div>

                    {msg.securityNotice && (
                      <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
                        <ShieldCheckIcon
                          className="mt-0.5 size-3.5 shrink-0 text-primary"
                          aria-hidden="true"
                        />
                        <span>{msg.securityNotice}</span>
                      </p>
                    )}
                  </div>
                ))}

                {sending && (
                  <div className="flex items-center gap-2 self-start rounded-lg border border-border bg-muted px-3.5 py-2.5 text-sm text-accent-foreground">
                    <Spinner className="size-4" />
                    <span>Checking UniConnect records...</span>
                  </div>
                )}

                {messages.length <= 1 && !sending && (
                  <div className="pt-2">
                    <p className="mb-2 text-xs font-medium tracking-wide text-muted-foreground uppercase">
                      Quick Questions
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {meta.starters.map((prompt) => (
                        <button
                          key={prompt}
                          type="button"
                          onClick={() => void sendMessage(prompt)}
                          className="min-h-11 cursor-pointer rounded-md border border-border bg-background px-3 py-2 text-left text-xs text-primary transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring md:min-h-9 md:py-1.5"
                        >
                          {prompt}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </ScrollArea>

            <div className="shrink-0 border-t border-border bg-background p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:p-4 sm:pb-[max(1rem,env(safe-area-inset-bottom))] [@media(max-height:500px)]:p-2.5 [@media(max-height:500px)]:pb-[max(0.625rem,env(safe-area-inset-bottom))]">
              {error && (
                <Alert variant="destructive" className="mb-3">
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  void sendMessage(input)
                }}
                className="space-y-1.5"
              >
                <InputGroup className="h-11 bg-background">
                  <InputGroupInput
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    maxLength={600}
                    placeholder="Ask in EN, BM, or mixed..."
                    aria-label="Ask UniConnect Support"
                    disabled={sending}
                    className="text-base placeholder:text-[13px] sm:placeholder:text-sm md:text-sm"
                  />
                  <InputGroupAddon align="inline-end">
                    <InputGroupButton
                      type="submit"
                      variant="default"
                      size="sm"
                      disabled={sending || input.trim().length < 2}
                      className="h-9 cursor-pointer px-3.5 text-xs font-semibold md:h-8 md:px-3"
                    >
                      Send
                    </InputGroupButton>
                  </InputGroupAddon>
                </InputGroup>
                <div className="flex items-center justify-between text-xs text-muted-foreground [@media(max-height:500px)]:hidden">
                  <span>Avoid sharing IC numbers or passwords.</span>
                  <span className="font-mono tabular-nums">{input.length}/600</span>
                </div>
              </form>
            </div>
          </div>
        </SheetContent>
      </Sheet>
    </>
  )
}
