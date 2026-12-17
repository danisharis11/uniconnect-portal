"use client"

import * as React from "react"
import { cn } from "cn"

interface MotionRevealProps {
  /** Optional stagger delay in milliseconds once the element enters the viewport. */
  delayMs?: number
  className?: string
  children: React.ReactNode
}

/**
 * SSR-safe, LCP-safe, GPU-composited scroll reveal wrapper using IntersectionObserver.
 *
 * - Default SSR state is visible (opacity-100) so content is never trapped invisible.
 * - Only elements strictly below the viewport on mount animate once from translateY(14px).
 * - Immediately bypassed when prefers-reduced-motion: reduce is active.
 */
export function MotionReveal({ delayMs = 0, className, children }: MotionRevealProps) {
  const ref = React.useRef<HTMLDivElement>(null)

  React.useEffect(() => {
    const el = ref.current
    if (!el || typeof window === "undefined") return
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    if (typeof IntersectionObserver === "undefined") return

    const rect = el.getBoundingClientRect()
    // Already above or inside viewport on mount — leave visible immediately
    if (rect.top < window.innerHeight * 0.96) return

    el.dataset.reveal = "pending"

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          el.dataset.reveal = "shown"
          observer.disconnect()
        }
      },
      { threshold: 0.02, rootMargin: "0px 0px -20px 0px" }
    )
    observer.observe(el)

    return () => {
      observer.disconnect()
      if (el.dataset.reveal === "pending") {
        el.dataset.reveal = "shown"
      }
    }
  }, [])

  return (
    <div
      ref={ref}
      className={cn(
        "transition-[transform,opacity] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] data-[reveal=pending]:translate-y-3.5 data-[reveal=pending]:opacity-0 data-[reveal=shown]:translate-y-0 data-[reveal=shown]:opacity-100 motion-reduce:translate-y-0! motion-reduce:opacity-100!",
        className
      )}
      style={delayMs > 0 ? { transitionDelay: `${delayMs}ms` } : undefined}
    >
      {children}
    </div>
  )
}

interface AnimatedCounterProps {
  value: number
  durationMs?: number
  className?: string
}

/**
 * Smooth cubic ease-out number count-up triggered once on viewport entry.
 * Renders the final value immediately on SSR, when value <= 1, or under reduced motion.
 */
export function AnimatedCounter({
  value,
  durationMs = 420,
  className,
}: AnimatedCounterProps) {
  const spanRef = React.useRef<HTMLSpanElement>(null)

  React.useEffect(() => {
    const el = spanRef.current
    if (!el || typeof window === "undefined") return
    const target = Math.max(0, Math.round(value))
    if (target <= 1) {
      el.textContent = String(target)
      return
    }
    if (
      window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
      typeof IntersectionObserver === "undefined"
    ) {
      el.textContent = String(target)
      return
    }

    let rafId = 0
    let started = false

    const startCount = () => {
      if (started) return
      started = true
      const startTime = performance.now()
      const step = (now: number) => {
        const progress = Math.min(1, (now - startTime) / Math.max(120, durationMs))
        const eased = 1 - Math.pow(1 - progress, 3)
        el.textContent = String(Math.round(eased * target))
        if (progress < 1) {
          rafId = window.requestAnimationFrame(step)
        } else {
          el.textContent = String(target)
          rafId = 0
        }
      }
      el.textContent = "0"
      rafId = window.requestAnimationFrame(step)
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          observer.disconnect()
          startCount()
        }
      },
      { threshold: 0.25 }
    )
    observer.observe(el)

    return () => {
      observer.disconnect()
      if (rafId) window.cancelAnimationFrame(rafId)
      el.textContent = String(target)
    }
  }, [value, durationMs])

  return (
    <span ref={spanRef} aria-label={String(value)} className={className}>
      {value}
    </span>
  )
}
