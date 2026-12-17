"use client"

import * as React from "react"
import { cn } from "cn"

interface TiltCardProps {
  /** Maximum tilt rotation angle in degrees along each axis. */
  maxDeg?: number
  /** CSS 3D perspective distance in pixels. */
  perspective?: number
  /** Whether to render the subtle cursor-tracking specular glass glare overlay. */
  glare?: boolean
  /** Peak opacity of the glare overlay when pointer is active (0..1). */
  glareOpacity?: number
  className?: string
  children: React.ReactNode
}

/**
 * Lightweight, zero-dependency GPU-composited 3D tilt container.
 *
 * - Strictly active on desktop fine-pointer devices (>=1024px) with motion enabled.
 * - Updates CSS custom properties (--tilt-x, --tilt-y, --glare-x, --glare-y, --glare-o)
 *   via requestAnimationFrame (zero React re-renders during pointer movement).
 * - Exposes --glare-x / --glare-y / --glare-o even when glare={false} so inner specular
 *   accents can share the same pointer coordinates.
 */
export function TiltCard({
  maxDeg = 3,
  perspective = 1100,
  glare = true,
  glareOpacity = 0.1,
  className,
  children,
}: TiltCardProps) {
  const rootRef = React.useRef<HTMLDivElement>(null)
  const rafRef = React.useRef<number>(0)
  const settleTimerRef = React.useRef<number>(0)
  const enabledRef = React.useRef(false)
  const stateRef = React.useRef({ tx: 0, ty: 0, gx: 50, gy: 50, active: 0 })

  React.useEffect(() => {
    if (typeof window === "undefined") return
    const pointerMq = window.matchMedia("(min-width: 1024px) and (pointer: fine)")
    const reducedMq = window.matchMedia("(prefers-reduced-motion: reduce)")

    const updateSupport = () => {
      enabledRef.current = pointerMq.matches && !reducedMq.matches
      if (!enabledRef.current && rootRef.current) {
        const el = rootRef.current
        el.style.setProperty("--tilt-x", "0deg")
        el.style.setProperty("--tilt-y", "0deg")
        el.style.setProperty("--glare-o", "0")
      }
    }

    updateSupport()
    pointerMq.addEventListener("change", updateSupport)
    reducedMq.addEventListener("change", updateSupport)
    return () => {
      pointerMq.removeEventListener("change", updateSupport)
      reducedMq.removeEventListener("change", updateSupport)
      if (rafRef.current) window.cancelAnimationFrame(rafRef.current)
      if (settleTimerRef.current) window.clearTimeout(settleTimerRef.current)
    }
  }, [])

  function flushVars(durationMs: number) {
    const el = rootRef.current
    if (!el) return
    const { tx, ty, gx, gy, active } = stateRef.current
    el.style.transitionDuration = `${durationMs}ms`
    el.style.setProperty("--tilt-x", `${tx}deg`)
    el.style.setProperty("--tilt-y", `${ty}deg`)
    el.style.setProperty("--glare-x", `${gx}%`)
    el.style.setProperty("--glare-y", `${gy}%`)
    el.style.setProperty("--glare-o", String(active))
  }

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (e.pointerType !== "mouse" || !enabledRef.current) return
    const el = rootRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    if (rect.width <= 0 || rect.height <= 0) return

    const px = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width))
    const py = Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height))
    const nx = px * 2 - 1
    const ny = py * 2 - 1

    stateRef.current = {
      tx: Number((-ny * maxDeg).toFixed(2)),
      ty: Number((nx * maxDeg).toFixed(2)),
      gx: Number((px * 100).toFixed(1)),
      gy: Number((py * 100).toFixed(1)),
      active: 1,
    }

    if (settleTimerRef.current) {
      window.clearTimeout(settleTimerRef.current)
      settleTimerRef.current = 0
    }
    el.style.willChange = "transform"

    if (!rafRef.current) {
      rafRef.current = window.requestAnimationFrame(() => {
        rafRef.current = 0
        flushVars(75)
      })
    }
  }

  function handlePointerLeave() {
    if (rafRef.current) {
      window.cancelAnimationFrame(rafRef.current)
      rafRef.current = 0
    }
    stateRef.current = {
      tx: 0,
      ty: 0,
      gx: stateRef.current.gx,
      gy: stateRef.current.gy,
      active: 0,
    }
    flushVars(500)
    if (settleTimerRef.current) window.clearTimeout(settleTimerRef.current)
    settleTimerRef.current = window.setTimeout(() => {
      if (rootRef.current) rootRef.current.style.willChange = ""
      settleTimerRef.current = 0
    }, 520)
  }

  return (
    <div
      ref={rootRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className={cn(
        "relative transition-transform duration-500 ease-out [transform:perspective(var(--tilt-p))_rotateX(var(--tilt-x))_rotateY(var(--tilt-y))] motion-reduce:transform-none!",
        className
      )}
      style={
        {
          "--tilt-p": `${perspective}px`,
          "--tilt-x": "0deg",
          "--tilt-y": "0deg",
          "--glare-x": "50%",
          "--glare-y": "50%",
          "--glare-o": "0",
        } as React.CSSProperties
      }
    >
      {children}
      {glare && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-10 hidden rounded-[inherit] transition-opacity duration-300 motion-reduce:hidden lg:block"
          style={{
            opacity: `calc(var(--glare-o) * ${glareOpacity})`,
            background:
              "radial-gradient(360px circle at var(--glare-x) var(--glare-y), rgba(232, 244, 253, 0.92), rgba(100, 181, 246, 0.28) 38%, transparent 72%)",
          }}
        />
      )}
    </div>
  )
}
