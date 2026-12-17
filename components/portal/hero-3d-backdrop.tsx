"use client"

import * as React from "react"
import { cn } from "cn"

interface Hero3DBackdropProps {
  className?: string
}

type WebGLCapability = "none" | "software" | "hardware"

function detectWebGLCapability(): WebGLCapability {
  try {
    if (typeof window === "undefined" || typeof document === "undefined") return "none"

    const hwProbe = document.createElement("canvas")
    const hwCtx =
      hwProbe.getContext("webgl2", { failIfMajorPerformanceCaveat: true }) ||
      hwProbe.getContext("webgl", { failIfMajorPerformanceCaveat: true })
    if (hwCtx) {
      hwCtx.getExtension("WEBGL_lose_context")?.loseContext()
      return "hardware"
    }

    const swProbe = document.createElement("canvas")
    const swCtx = swProbe.getContext("webgl2") || swProbe.getContext("webgl")
    if (swCtx) {
      swCtx.getExtension("WEBGL_lose_context")?.loseContext()
      return "software"
    }

    return "none"
  } catch {
    return "none"
  }
}

function createSeededRandom(seed: number) {
  let state = seed >>> 0
  return () => {
    state = (1664525 * state + 1013904223) >>> 0
    return state / 4294967296
  }
}

/**
 * Parametric flat silk-glass ribbon wave vertex shader.
 * Evaluates true finite-difference tangents (dP/dx x dP/dy) so Fresnel
 * reflections & specular bands glide seamlessly across every folded ridge.
 */
const SILK_WAVE_VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uSpeed;
  uniform float uPhase;
  uniform float uAmp;
  uniform float uFreqX;
  uniform float uFreqY;
  uniform float uTwist;
  uniform vec2 uPointer;
  uniform float uPointerActive;

  varying vec3 vNormal;
  varying vec3 vViewDir;
  varying vec2 vUv;
  varying float vElevation;
  varying float vRippleGlow;

  vec3 deformPoint(vec2 p) {
    float t = uTime * uSpeed + uPhase;

    // Multi-harmonic architectural silk fold (calm, sweeping, non-chaotic)
    float w1 = sin(p.x * uFreqX + t) * cos(p.y * uFreqY - t * 0.42);
    float w2 = sin(p.x * (uFreqX * 1.65) - p.y * (uFreqY * 0.85) - t * 0.68) * 0.42;
    float w3 = cos(p.x * (uFreqX * 0.58) + p.y * (uFreqY * 1.45) + t * 0.36) * 0.34;
    float elev = (w1 + w2 + w3) * uAmp;

    // Gentle cursor-reactive micro ripple along the silk sheet
    vec2 pointerWorld = vec2(uPointer.x * 8.5, uPointer.y * 2.4);
    float dist = length(p - pointerWorld);
    float envelope = exp(-dist * dist * 0.14) * uPointerActive;
    elev += sin(dist * 2.15 - uTime * 2.4) * envelope * 0.22;

    // Gentle longitudinal arch + ribbon twist
    float twistAngle = sin(p.x * 0.24 + t * 0.32) * uTwist;
    float cy = cos(twistAngle);
    float sy = sin(twistAngle);
    float ry = p.y * cy - elev * sy;
    float rz = p.y * sy + elev * cy;

    // Soft diagonal sweep lifting smoothly from lower-left toward right stage
    float arch = sin(p.x * 0.16 - 0.55) * 0.48;
    return vec3(p.x, ry + arch, rz);
  }

  void main() {
    vUv = uv;
    vec2 base = position.xy;

    vec3 p0 = deformPoint(base);
    float eps = 0.04;
    vec3 px = deformPoint(base + vec2(eps, 0.0));
    vec3 py = deformPoint(base + vec2(0.0, eps));

    vec3 analyticalNormal = normalize(cross(px - p0, py - p0));
    vElevation = p0.z;

    vec2 pointerWorld = vec2(uPointer.x * 8.5, uPointer.y * 2.4);
    float pDist = length(base - pointerWorld);
    vRippleGlow = exp(-pDist * pDist * 0.11) * uPointerActive;

    vec4 mvPosition = modelViewMatrix * vec4(p0, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    vNormal = normalize(normalMatrix * analyticalNormal);
    vViewDir = normalize(-mvPosition.xyz);
  }
`

const SILK_WAVE_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uOpacity;
  uniform float uContourDensity;
  uniform float uContourStrength;
  uniform float uEdgeRimStrength;
  uniform vec3 uColorDeep;
  uniform vec3 uColorRoyal;
  uniform vec3 uColorIce;
  uniform vec3 uColorHighlight;

  varying vec3 vNormal;
  varying vec3 vViewDir;
  varying vec2 vUv;
  varying float vElevation;
  varying float vRippleGlow;

  void main() {
    vec3 N = normalize(vNormal);
    if (!gl_FrontFacing) {
      N = -N;
    }
    vec3 V = normalize(vViewDir);

    float ndotv = clamp(dot(N, V), 0.0, 1.0);
    float fresnelSoft = pow(1.0 - ndotv, 1.9);
    float fresnelSharp = pow(1.0 - ndotv, 4.4);

    // Three balanced studio lights strictly in UTHM cool blue spectrum
    vec3 keyLight = normalize(vec3(0.46, 0.74, 0.56));
    vec3 sweepLight = normalize(vec3(-0.58, 0.34, 0.62));
    vec3 underLight = normalize(vec3(0.24, -0.76, 0.52));

    vec3 H1 = normalize(keyLight + V);
    vec3 H2 = normalize(sweepLight + V);
    vec3 H3 = normalize(underLight + V);

    float specSharp = pow(max(dot(N, H1), 0.0), 46.0);
    float specBroad = pow(max(dot(N, H1), 0.0), 8.5);
    float specSweep = pow(max(dot(N, H2), 0.0), 14.0);
    float specUnder = pow(max(dot(N, H3), 0.0), 18.0);

    // Subtle internal glass flow caustic
    float flow = 0.5 + 0.5 * sin(vUv.x * 12.56637 + vUv.y * 6.28318 - uTime * 0.34);

    // Crisp hairline architectural silk contours along the curved sheet
    float ribbonLineRaw = abs(fract(vUv.y * uContourDensity + 0.5) - 0.5);
    float ribbonLines = 1.0 - smoothstep(0.0, 0.048, ribbonLineRaw);

    float topoRaw = abs(fract(vElevation * 2.15 + vUv.x * 1.4 - uTime * 0.04) - 0.5);
    float topoLines = 1.0 - smoothstep(0.0, 0.032, topoRaw);
    float contour = (ribbonLines * 0.72 + topoLines * 0.38) * (0.28 + fresnelSoft * 0.92 + specBroad * 0.45);

    // Feather sheet ends smoothly & add luminous polished-glass edges along vUv.y borders
    float fadeX = smoothstep(0.0, 0.14, vUv.x) * smoothstep(1.0, 0.86, vUv.x);
    float fadeY = smoothstep(0.0, 0.11, vUv.y) * smoothstep(1.0, 0.89, vUv.y);
    float edgeBandBottom = smoothstep(0.0, 0.055, vUv.y) * (1.0 - smoothstep(0.055, 0.15, vUv.y));
    float edgeBandTop = smoothstep(1.0, 0.945, vUv.y) * (1.0 - smoothstep(0.945, 0.85, vUv.y));
    float glassBladeRim = (edgeBandBottom + edgeBandTop) * uEdgeRimStrength;

    // Softly elevate luminance from calm left (text zone) toward rich right/center stage
    float horizontalLift = mix(0.46, 1.16, smoothstep(0.08, 0.78, vUv.x));

    // Strictly UTHM Navy (#102A43) -> Royal (#1976D2) -> Ice (#64B5F6) -> Glass Highlight (#E8F4FD)
    vec3 col = mix(uColorDeep, uColorRoyal, clamp(0.24 + flow * 0.48 + fresnelSoft * 0.46, 0.0, 1.0));
    col = mix(col, uColorIce, clamp(fresnelSoft * 0.62 + specBroad * 0.34 + vRippleGlow * 0.24, 0.0, 1.0));
    col += uColorIce * (specSweep * 0.34 + specUnder * 0.24 + contour * uContourStrength * 0.85 + vRippleGlow * 0.22);
    col += uColorHighlight * (specSharp * 0.78 + fresnelSharp * 0.54 + glassBladeRim * 0.62 + contour * uContourStrength * 0.28 + vRippleGlow * (0.14 + fresnelSoft * 0.26));

    float alpha = (
      0.065 +
      fresnelSoft * 0.38 +
      fresnelSharp * 0.32 +
      specBroad * 0.14 +
      specSharp * 0.28 +
      glassBladeRim * 0.46 +
      contour * uContourStrength * 0.34 +
      vRippleGlow * 0.14
    ) * fadeX * fadeY * horizontalLift * uOpacity;

    gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.88));
  }
`

const ARC_VERTEX_SHADER = /* glsl */ `
  varying float vAngle;
  varying float vDepth;

  void main() {
    vAngle = atan(position.y, position.x);
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    vDepth = clamp((-mvPosition.z - 5.5) / 8.0, 0.0, 1.0);
  }
`

const ARC_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uPulseSpeed;
  uniform float uPhase;
  uniform float uBaseAlpha;
  uniform vec3 uColorRoyal;
  uniform vec3 uColorIce;
  uniform vec3 uColorHighlight;

  varying float vAngle;
  varying float vDepth;

  void main() {
    float crest = pow(0.5 + 0.5 * sin(vAngle * 2.0 + uTime * uPulseSpeed + uPhase), 5.0);
    float shimmer = pow(0.5 + 0.5 * cos(vAngle - uTime * (uPulseSpeed * 0.55) + uPhase * 1.4), 7.0);
    float light = clamp(crest * 0.78 + shimmer * 0.52, 0.0, 1.0);

    vec3 col = mix(uColorRoyal, uColorIce, 0.48 + light * 0.52);
    col = mix(col, uColorHighlight, light * 0.62);

    float depthFade = mix(1.0, 0.38, vDepth);
    float alpha = clamp((uBaseAlpha + light * 0.42) * depthFade, 0.0, 0.76);
    gl_FragColor = vec4(col, alpha);
  }
`

const PARTICLES_VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uPixelRatio;

  attribute float aSize;
  attribute float aPhase;
  attribute float aSpeed;
  attribute float aTint;

  varying float vAlpha;
  varying float vTint;

  void main() {
    vec3 pos = position;
    pos.y += sin(uTime * aSpeed + aPhase) * 0.24;
    pos.x += cos(uTime * (aSpeed * 0.68) + aPhase * 1.31) * 0.18;
    pos.z += sin(uTime * (aSpeed * 0.52) + aPhase * 0.77) * 0.12;

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    float depthScale = 10.6 / max(2.0, -mvPosition.z);
    gl_PointSize = clamp(aSize * uPixelRatio * depthScale, 2.4, 18.0);

    vAlpha = 0.55 + 0.45 * sin(uTime * (aSpeed * 1.35) + aPhase * 2.05);
    vTint = aTint;
  }
`

const PARTICLES_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uColorRoyal;
  uniform vec3 uColorIce;
  uniform vec3 uColorHighlight;

  varying float vAlpha;
  varying float vTint;

  void main() {
    float dist = length(gl_PointCoord - vec2(0.5));
    if (dist > 0.5) discard;

    // Soft luminous optical bokeh with gentle crisp center
    float core = pow(1.0 - dist * 2.0, 2.6);
    float halo = smoothstep(0.5, 0.0, dist) * 0.42;
    float intensity = clamp(core * 1.15 + halo, 0.0, 1.0);

    vec3 col = mix(uColorRoyal, uColorIce, smoothstep(0.0, 0.55, vTint));
    col = mix(col, uColorHighlight, smoothstep(0.55, 1.0, vTint) * 0.72 + core * 0.45);

    gl_FragColor = vec4(col, intensity * vAlpha * 0.92);
  }
`

/**
 * Offline-safe, desktop-only custom Three.js + GLSL architectural Hero backdrop
 * featuring three layered flat silk-glass ribbon waves, two wide contour arcs,
 * and soft bokeh micro-nodes in UTHM's navy palette.
 *
 * - Zero <canvas> nodes and 0 KB of Three.js loaded on viewports < 1024px
 *   or when prefers-reduced-motion: reduce is active.
 * - Composition adapts proportionally to the max-w-7xl (1280px) content grid
 *   so 1440px, 1920px, and ultrawide displays stay balanced.
 * - Auto-pauses requestAnimationFrame when scrolled off-screen or tab hidden.
 */
export function Hero3DBackdrop({ className }: Hero3DBackdropProps) {
  const containerRef = React.useRef<HTMLDivElement>(null)
  const canvasRef = React.useRef<HTMLCanvasElement>(null)
  const [canMountCanvas, setCanMountCanvas] = React.useState(false)
  const [webglReady, setWebglReady] = React.useState(false)

  // Gate desktop >=1024px + motion-safe so mobile/tablet stay at canvasCount = 0
  React.useEffect(() => {
    if (typeof window === "undefined") return
    const desktopMq = window.matchMedia("(min-width: 1024px)")
    const reducedMq = window.matchMedia("(prefers-reduced-motion: reduce)")

    const updateEligibility = () => {
      const eligible = desktopMq.matches && !reducedMq.matches
      setCanMountCanvas(eligible)
      if (!eligible) setWebglReady(false)
    }

    updateEligibility()
    desktopMq.addEventListener("change", updateEligibility)
    reducedMq.addEventListener("change", updateEligibility)
    return () => {
      desktopMq.removeEventListener("change", updateEligibility)
      reducedMq.removeEventListener("change", updateEligibility)
    }
  }, [])

  // Subtle 60fps desktop pointer spotlight via CSS custom properties (zero React re-renders)
  React.useEffect(() => {
    const container = containerRef.current
    if (!container || typeof window === "undefined") return

    const desktopMq = window.matchMedia("(min-width: 1024px) and (pointer: fine)")
    const reducedMq = window.matchMedia("(prefers-reduced-motion: reduce)")
    const hostSection = container.closest("section") ?? container
    let rafId = 0
    let targetX = 72
    let targetY = 52
    let listening = false

    const applySpotlight = () => {
      rafId = 0
      container.style.setProperty("--spot-x", `${targetX.toFixed(1)}%`)
      container.style.setProperty("--spot-y", `${targetY.toFixed(1)}%`)
    }

    const handleMove = (e: PointerEvent) => {
      const rect = hostSection.getBoundingClientRect()
      if (rect.width <= 0 || rect.height <= 0) return
      targetX = Math.min(100, Math.max(0, ((e.clientX - rect.left) / rect.width) * 100))
      targetY = Math.min(100, Math.max(0, ((e.clientY - rect.top) / rect.height) * 100))
      if (!rafId) rafId = window.requestAnimationFrame(applySpotlight)
    }

    const syncListener = () => {
      const shouldListen = desktopMq.matches && !reducedMq.matches
      if (shouldListen && !listening) {
        hostSection.addEventListener("pointermove", handleMove, { passive: true })
        listening = true
      } else if (!shouldListen && listening) {
        hostSection.removeEventListener("pointermove", handleMove)
        listening = false
        if (rafId) {
          window.cancelAnimationFrame(rafId)
          rafId = 0
        }
        container.style.setProperty("--spot-x", "72%")
        container.style.setProperty("--spot-y", "52%")
      }
    }

    syncListener()
    desktopMq.addEventListener("change", syncListener)
    reducedMq.addEventListener("change", syncListener)

    return () => {
      desktopMq.removeEventListener("change", syncListener)
      reducedMq.removeEventListener("change", syncListener)
      if (listening) hostSection.removeEventListener("pointermove", handleMove)
      if (rafId) window.cancelAnimationFrame(rafId)
    }
  }, [])

  // Lazy-load Vanilla Three.js scene strictly on eligible desktop sessions
  React.useEffect(() => {
    if (!canMountCanvas || typeof window === "undefined") return
    const container = containerRef.current
    const canvas = canvasRef.current
    if (!container || !canvas) return

    const capability = detectWebGLCapability()
    if (capability === "none") return

    const hostSection = container.closest("section") ?? container
    let cancelled = false
    let cleanupScene: (() => void) | null = null

    const initScene = async () => {
      try {
        const {
          AdditiveBlending,
          BufferAttribute,
          BufferGeometry,
          Color,
          DoubleSide,
          Group,
          Mesh,
          NormalBlending,
          PerspectiveCamera,
          PlaneGeometry,
          Points,
          Scene,
          ShaderMaterial,
          TorusGeometry,
          Vector2,
          WebGLRenderer,
        } = await import("three")

        if (cancelled) return

        const maxDpr = capability === "hardware" ? 1.75 : 1.0
        const getEffectiveDpr = () => Math.min(window.devicePixelRatio || 1, maxDpr)

        const renderer = new WebGLRenderer({
          canvas,
          antialias: true,
          alpha: true,
          powerPreference: "high-performance",
        })
        renderer.setClearColor(0x000000, 0)
        renderer.setPixelRatio(getEffectiveDpr())

        const scene = new Scene()
        const camera = new PerspectiveCamera(40, 16 / 9, 0.1, 80)
        camera.position.set(0, 0.15, 9.6)

        const parallaxGroup = new Group()
        scene.add(parallaxGroup)

        // Full-bleed ribbon group scales horizontally to span even 1920px/2560px ultrawide cleanly
        const ribbonsGroup = new Group()
        parallaxGroup.add(ribbonsGroup)

        // Focal arc & micro-node group stays locked proportionally to the max-w-7xl (1280px) grid
        const focalGroup = new Group()
        parallaxGroup.add(focalGroup)

        // UTHM corporate color uniforms (strictly navy / royal blue / ice blue / crisp glass highlight)
        const colorDeep = new Color("#102A43")
        const colorRoyal = new Color("#1976D2")
        const colorIce = new Color("#64B5F6")
        const colorHighlight = new Color("#E8F4FD")

        const sharedPointer = new Vector2(0, 0)

        const segX = capability === "hardware" ? 156 : 96
        const segY = capability === "hardware" ? 36 : 24

        // 1A. Primary Silk-Glass Ribbon — sweeps diagonally from calm low-left across center gap to right flank
        const primaryGeo = new PlaneGeometry(24, 3.85, segX, segY)
        const primaryMat = new ShaderMaterial({
          vertexShader: SILK_WAVE_VERTEX_SHADER,
          fragmentShader: SILK_WAVE_FRAGMENT_SHADER,
          uniforms: {
            uTime: { value: 0 },
            uSpeed: { value: 0.34 },
            uPhase: { value: 0.7 },
            uAmp: { value: 0.72 },
            uFreqX: { value: 0.34 },
            uFreqY: { value: 0.62 },
            uTwist: { value: 0.34 },
            uPointer: { value: sharedPointer },
            uPointerActive: { value: 0 },
            uOpacity: { value: 0.94 },
            uContourDensity: { value: 14.0 },
            uContourStrength: { value: 0.44 },
            uEdgeRimStrength: { value: 0.92 },
            uColorDeep: { value: colorDeep },
            uColorRoyal: { value: colorRoyal },
            uColorIce: { value: colorIce },
            uColorHighlight: { value: colorHighlight },
          },
          transparent: true,
          depthWrite: false,
          side: DoubleSide,
          blending: NormalBlending,
        })
        const primaryMesh = new Mesh(primaryGeo, primaryMat)
        primaryMesh.position.set(0.4, -0.58, 0.25)
        primaryMesh.rotation.set(-0.62, -0.09, 0.16)
        primaryMesh.renderOrder = 2
        ribbonsGroup.add(primaryMesh)

        // 1B. Secondary Counter-Flowing Frosted Glass Ribbon — softer upper-mid wave for rich depth
        const secondaryGeo = new PlaneGeometry(25, 3.15, Math.floor(segX * 0.85), Math.floor(segY * 0.8))
        const secondaryMat = new ShaderMaterial({
          vertexShader: SILK_WAVE_VERTEX_SHADER,
          fragmentShader: SILK_WAVE_FRAGMENT_SHADER,
          uniforms: {
            uTime: { value: 0 },
            uSpeed: { value: -0.24 },
            uPhase: { value: 2.85 },
            uAmp: { value: 0.64 },
            uFreqX: { value: 0.29 },
            uFreqY: { value: 0.56 },
            uTwist: { value: -0.28 },
            uPointer: { value: sharedPointer },
            uPointerActive: { value: 0 },
            uOpacity: { value: 0.72 },
            uContourDensity: { value: 10.0 },
            uContourStrength: { value: 0.32 },
            uEdgeRimStrength: { value: 0.68 },
            uColorDeep: { value: colorDeep },
            uColorRoyal: { value: colorRoyal },
            uColorIce: { value: colorIce },
            uColorHighlight: { value: colorHighlight },
          },
          transparent: true,
          depthWrite: false,
          side: DoubleSide,
          blending: NormalBlending,
        })
        const secondaryMesh = new Mesh(secondaryGeo, secondaryMat)
        secondaryMesh.position.set(0.8, 0.45, -1.75)
        secondaryMesh.rotation.set(-0.46, 0.11, 0.11)
        secondaryMesh.renderOrder = 1
        ribbonsGroup.add(secondaryMesh)

        // 1C. Lower Horizon Contour Wave — unifies left hero floor with right portal stage
        const horizonGeo = new PlaneGeometry(27, 5.2, Math.floor(segX * 0.8), Math.floor(segY * 0.75))
        const horizonMat = new ShaderMaterial({
          vertexShader: SILK_WAVE_VERTEX_SHADER,
          fragmentShader: SILK_WAVE_FRAGMENT_SHADER,
          uniforms: {
            uTime: { value: 0 },
            uSpeed: { value: 0.2 },
            uPhase: { value: 4.4 },
            uAmp: { value: 0.46 },
            uFreqX: { value: 0.26 },
            uFreqY: { value: 0.48 },
            uTwist: { value: 0.08 },
            uPointer: { value: sharedPointer },
            uPointerActive: { value: 0 },
            uOpacity: { value: 0.64 },
            uContourDensity: { value: 18.0 },
            uContourStrength: { value: 0.58 },
            uEdgeRimStrength: { value: 0.42 },
            uColorDeep: { value: colorDeep },
            uColorRoyal: { value: colorRoyal },
            uColorIce: { value: colorIce },
            uColorHighlight: { value: colorHighlight },
          },
          transparent: true,
          depthWrite: false,
          side: DoubleSide,
          blending: NormalBlending,
        })
        const horizonMesh = new Mesh(horizonGeo, horizonMat)
        horizonMesh.position.set(0.0, -2.35, -0.75)
        horizonMesh.rotation.set(-1.12, 0.03, 0.06)
        horizonMesh.renderOrder = 0
        ribbonsGroup.add(horizonMesh)

        // 2. Two Ultra-Fine Architectural Sweeping Arcs anchored proportionally to max-w-7xl right stage
        const arcInnerGeo = new TorusGeometry(3.85, 0.011, 10, 180)
        const arcInnerMat = new ShaderMaterial({
          vertexShader: ARC_VERTEX_SHADER,
          fragmentShader: ARC_FRAGMENT_SHADER,
          uniforms: {
            uTime: { value: 0 },
            uPulseSpeed: { value: 0.36 },
            uPhase: { value: 0.9 },
            uBaseAlpha: { value: 0.13 },
            uColorRoyal: { value: colorRoyal },
            uColorIce: { value: colorIce },
            uColorHighlight: { value: colorHighlight },
          },
          transparent: true,
          depthWrite: false,
          blending: AdditiveBlending,
        })
        const arcInnerMesh = new Mesh(arcInnerGeo, arcInnerMat)
        arcInnerMesh.scale.set(1.36, 0.68, 1.0)
        arcInnerMesh.rotation.set(0.92, -0.26, 0.24)
        arcInnerMesh.position.set(-0.35, -0.35, -1.1)
        arcInnerMesh.renderOrder = 3
        focalGroup.add(arcInnerMesh)

        const arcOuterGeo = new TorusGeometry(5.1, 0.009, 10, 200)
        const arcOuterMat = new ShaderMaterial({
          vertexShader: ARC_VERTEX_SHADER,
          fragmentShader: ARC_FRAGMENT_SHADER,
          uniforms: {
            uTime: { value: 0 },
            uPulseSpeed: { value: -0.26 },
            uPhase: { value: 2.7 },
            uBaseAlpha: { value: 0.085 },
            uColorRoyal: { value: colorRoyal },
            uColorIce: { value: colorIce },
            uColorHighlight: { value: colorHighlight },
          },
          transparent: true,
          depthWrite: false,
          blending: AdditiveBlending,
        })
        const arcOuterMesh = new Mesh(arcOuterGeo, arcOuterMat)
        arcOuterMesh.scale.set(1.32, 0.56, 1.0)
        arcOuterMesh.rotation.set(-0.84, 0.28, -0.14)
        arcOuterMesh.position.set(-0.6, -0.1, -2.0)
        arcOuterMesh.renderOrder = 3
        focalGroup.add(arcOuterMesh)

        // 3. Soft Luminous Bokeh Micro-Nodes (~56 points along the diagonal wave flow)
        const particleCount = 56
        const rand = createSeededRandom(20261209)
        const positions = new Float32Array(particleCount * 3)
        const sizes = new Float32Array(particleCount)
        const phases = new Float32Array(particleCount)
        const speeds = new Float32Array(particleCount)
        const tints = new Float32Array(particleCount)

        for (let i = 0; i < particleCount; i++) {
          // Concentrate gently across open center gap & right flanks, sparse toward far-left
          const u = Math.pow(rand(), 0.72) // skewed slightly right
          const x = -5.4 + u * 9.8
          const diagonalCenterY = -1.35 + u * 2.15
          const ySpread = (rand() - 0.5) * 4.2
          const y = Math.max(-2.95, Math.min(2.65, diagonalCenterY + ySpread))
          const z = -2.2 + rand() * 3.4

          positions[i * 3] = x
          positions[i * 3 + 1] = y
          positions[i * 3 + 2] = z

          sizes[i] = 3.2 + Math.pow(rand(), 1.65) * 7.8
          phases[i] = rand() * Math.PI * 2
          speeds[i] = 0.22 + rand() * 0.36
          tints[i] = rand()
        }

        const particlesGeo = new BufferGeometry()
        particlesGeo.setAttribute("position", new BufferAttribute(positions, 3))
        particlesGeo.setAttribute("aSize", new BufferAttribute(sizes, 1))
        particlesGeo.setAttribute("aPhase", new BufferAttribute(phases, 1))
        particlesGeo.setAttribute("aSpeed", new BufferAttribute(speeds, 1))
        particlesGeo.setAttribute("aTint", new BufferAttribute(tints, 1))

        const particlesMat = new ShaderMaterial({
          vertexShader: PARTICLES_VERTEX_SHADER,
          fragmentShader: PARTICLES_FRAGMENT_SHADER,
          uniforms: {
            uTime: { value: 0 },
            uPixelRatio: { value: getEffectiveDpr() },
            uColorRoyal: { value: colorRoyal },
            uColorIce: { value: colorIce },
            uColorHighlight: { value: colorHighlight },
          },
          transparent: true,
          depthWrite: false,
          blending: AdditiveBlending,
        })

        const particlesPoints = new Points(particlesGeo, particlesMat)
        particlesPoints.renderOrder = 4
        focalGroup.add(particlesPoints)

        // Lock focal framing proportionally to max-w-7xl (1280px) so 1440px, 1920px & ultrawide stay balanced
        const updateLayout = (width: number, height: number) => {
          if (width <= 0 || height <= 0) return
          const dpr = getEffectiveDpr()
          renderer.setPixelRatio(dpr)
          renderer.setSize(width, height, false)
          particlesMat.uniforms.uPixelRatio.value = dpr

          const aspect = width / height
          camera.aspect = aspect
          camera.updateProjectionMatrix()

          const vFovRad = (camera.fov * Math.PI) / 180
          const visibleHeight = 2 * Math.tan(vFovRad / 2) * camera.position.z
          const visibleWidth = visibleHeight * aspect

          // Expand flat silk waves across full viewport width on 1920px / 2560px ultrawide screens
          const spanScaleX = Math.max(0.95, visibleWidth / 16.2)
          const spanScaleY = Math.min(1.08, Math.max(0.88, visibleHeight / 6.9))
          ribbonsGroup.scale.set(spanScaleX, spanScaleY, 1.0)

          // Anchor arcs + bokeh relative to the 1280px max-w-7xl content container (right 5-col stage)
          const contentRatio = Math.min(width, 1280) / width
          const contentVisibleWidth = visibleWidth * contentRatio
          focalGroup.position.x = contentVisibleWidth * 0.255
          focalGroup.position.y = -0.05
          const focalScale = Math.min(1.06, Math.max(0.78, contentVisibleWidth / 13.4))
          focalGroup.scale.setScalar(focalScale)
        }

        const rect = container.getBoundingClientRect()
        updateLayout(rect.width || window.innerWidth, rect.height || 660)

        // Gentle pointer parallax capped safely at ~8-10 deg so text stays calm & readable
        const MAX_TILT_X = 0.14
        const MAX_TILT_Y = 0.175
        let targetPointerX = 0
        let targetPointerY = 0
        let targetPointerActive = 0
        let smoothPointerX = 0
        let smoothPointerY = 0
        let smoothPointerActive = 0

        // Scroll-linked 3D depth parallax (0 = top of Hero, 1 = scrolled past Hero)
        let targetScroll = 0
        let smoothScroll = 0
        let scrollListenerAttached = false

        const measureScrollProgress = () => {
          const bounds = hostSection.getBoundingClientRect()
          if (bounds.height <= 0) {
            targetScroll = 0
            return
          }
          targetScroll = Math.max(0, Math.min(1, -bounds.top / bounds.height))
        }

        const handlePointerMove = (e: PointerEvent) => {
          const bounds = hostSection.getBoundingClientRect()
          if (bounds.width <= 0 || bounds.height <= 0) return
          const nx = ((e.clientX - bounds.left) / bounds.width) * 2 - 1
          const ny = ((e.clientY - bounds.top) / bounds.height) * 2 - 1
          targetPointerX = Math.max(-1, Math.min(1, nx))
          targetPointerY = Math.max(-1, Math.min(1, ny))
          targetPointerActive = 1
        }

        const handlePointerLeave = () => {
          targetPointerX = 0
          targetPointerY = 0
          targetPointerActive = 0
        }

        // Lifecycle & auto-pause state
        let isIntersecting = true
        let isPageVisible = document.visibilityState === "visible"
        let contextLost = false
        let rafId = 0
        let lastTimestamp = 0
        let elapsed = 2.4 // Balanced, sweeping initial ribbon fold on frame 0

        const syncScrollListener = () => {
          const shouldListen = !cancelled && isIntersecting
          if (shouldListen && !scrollListenerAttached) {
            window.addEventListener("scroll", measureScrollProgress, { passive: true })
            scrollListenerAttached = true
            measureScrollProgress()
          } else if (!shouldListen && scrollListenerAttached) {
            window.removeEventListener("scroll", measureScrollProgress)
            scrollListenerAttached = false
          }
        }

        const applyFrame = (time: number, dt: number) => {
          const lerpFactor = dt > 0 ? 1 - Math.exp(-dt * 2.8) : 1
          const scrollLerp = dt > 0 ? 1 - Math.exp(-dt * 5.2) : 1
          smoothPointerX += (targetPointerX - smoothPointerX) * lerpFactor
          smoothPointerY += (targetPointerY - smoothPointerY) * lerpFactor
          smoothPointerActive += (targetPointerActive - smoothPointerActive) * lerpFactor
          smoothScroll += (targetScroll - smoothScroll) * scrollLerp

          sharedPointer.set(smoothPointerX, -smoothPointerY)

          primaryMat.uniforms.uTime.value = time
          primaryMat.uniforms.uPointerActive.value = smoothPointerActive
          secondaryMat.uniforms.uTime.value = time
          secondaryMat.uniforms.uPointerActive.value = smoothPointerActive * 0.65
          horizonMat.uniforms.uTime.value = time
          horizonMat.uniforms.uPointerActive.value = smoothPointerActive * 0.55
          arcInnerMat.uniforms.uTime.value = time
          arcOuterMat.uniforms.uTime.value = time
          particlesMat.uniforms.uTime.value = time

          // Subtle independent depth motion
          arcInnerMesh.rotation.z = 0.24 + time * 0.045
          arcOuterMesh.rotation.z = -0.14 - time * 0.032
          secondaryMesh.position.y = 0.45 + Math.sin(time * 0.22) * 0.14

          // Layered pointer + scroll-linked 3D depth parallax
          camera.position.y = 0.15 - smoothScroll * 0.82
          camera.position.z = 9.6 + smoothScroll * 0.65
          parallaxGroup.rotation.y = smoothPointerX * MAX_TILT_Y
          parallaxGroup.rotation.x = smoothPointerY * MAX_TILT_X
          ribbonsGroup.rotation.x = smoothScroll * 0.14
          ribbonsGroup.position.x = smoothPointerX * 0.18
          ribbonsGroup.position.y = -smoothPointerY * 0.12 + smoothScroll * 0.28
          focalGroup.position.y = -0.05 + smoothScroll * 0.42
          particlesPoints.position.x = smoothPointerX * 0.34
          particlesPoints.position.y = -smoothPointerY * 0.22
          particlesPoints.position.z = smoothScroll * 0.55

          renderer.render(scene, camera)
        }

        const tick = (now: number) => {
          rafId = 0
          if (cancelled || contextLost || !isIntersecting || !isPageVisible) return

          const dt = lastTimestamp > 0 ? Math.min((now - lastTimestamp) / 1000, 0.05) : 0.016
          lastTimestamp = now
          elapsed += dt

          applyFrame(elapsed, dt)
          rafId = window.requestAnimationFrame(tick)
        }

        const syncLoop = () => {
          const shouldRun = !cancelled && !contextLost && isIntersecting && isPageVisible
          if (shouldRun && !rafId) {
            lastTimestamp = 0
            rafId = window.requestAnimationFrame(tick)
          } else if (!shouldRun && rafId) {
            window.cancelAnimationFrame(rafId)
            rafId = 0
            lastTimestamp = 0
          }
        }

        const resizeObserver = new ResizeObserver((entries) => {
          const entry = entries[0]
          if (!entry || cancelled || contextLost) return
          updateLayout(entry.contentRect.width, entry.contentRect.height)
          if (!rafId) renderer.render(scene, camera)
        })
        resizeObserver.observe(container)

        const intersectionObserver = new IntersectionObserver(
          (entries) => {
            isIntersecting = Boolean(entries[0]?.isIntersecting)
            syncScrollListener()
            syncLoop()
          },
          { threshold: 0.01 }
        )
        intersectionObserver.observe(hostSection)
        syncScrollListener()

        const handleVisibilityChange = () => {
          isPageVisible = document.visibilityState === "visible"
          syncLoop()
        }

        const handleContextLost = (event: Event) => {
          event.preventDefault()
          contextLost = true
          syncLoop()
          if (!cancelled) setWebglReady(false)
        }

        const handleContextRestored = () => {
          if (cancelled) return
          contextLost = false
          applyFrame(elapsed, 0)
          setWebglReady(true)
          syncLoop()
        }

        hostSection.addEventListener("pointermove", handlePointerMove, { passive: true })
        hostSection.addEventListener("pointerleave", handlePointerLeave, { passive: true })
        document.addEventListener("visibilitychange", handleVisibilityChange)
        canvas.addEventListener("webglcontextlost", handleContextLost)
        canvas.addEventListener("webglcontextrestored", handleContextRestored)

        // Render initial frame immediately and fade in smoothly
        applyFrame(elapsed, 0)
        if (!cancelled) {
          setWebglReady(true)
          syncLoop()
        }

        cleanupScene = () => {
          if (rafId) {
            window.cancelAnimationFrame(rafId)
            rafId = 0
          }
          resizeObserver.disconnect()
          intersectionObserver.disconnect()
          if (scrollListenerAttached) {
            window.removeEventListener("scroll", measureScrollProgress)
            scrollListenerAttached = false
          }
          hostSection.removeEventListener("pointermove", handlePointerMove)
          hostSection.removeEventListener("pointerleave", handlePointerLeave)
          document.removeEventListener("visibilitychange", handleVisibilityChange)
          canvas.removeEventListener("webglcontextlost", handleContextLost)
          canvas.removeEventListener("webglcontextrestored", handleContextRestored)

          primaryGeo.dispose()
          primaryMat.dispose()
          secondaryGeo.dispose()
          secondaryMat.dispose()
          horizonGeo.dispose()
          horizonMat.dispose()
          arcInnerGeo.dispose()
          arcInnerMat.dispose()
          arcOuterGeo.dispose()
          arcOuterMat.dispose()
          particlesGeo.dispose()
          particlesMat.dispose()
          renderer.dispose()
        }
      } catch {
        if (!cancelled) setWebglReady(false)
      }
    }

    void initScene()

    return () => {
      cancelled = true
      if (cleanupScene) {
        try {
          cleanupScene()
        } catch {
          // Ignore WebGL disposal errors during unmount
        }
        cleanupScene = null
      }
      setWebglReady(false)
    }
  }, [canMountCanvas])

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute inset-0 overflow-hidden select-none",
        className
      )}
      style={
        {
          "--spot-x": "72%",
          "--spot-y": "52%",
        } as React.CSSProperties
      }
    >
      {/* 1. Deep UTHM Navy Multi-Stop Canvas */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(135deg, #071322 0%, #0B1929 45%, #102A43 82%, #0D2944 100%)",
        }}
      />

      {/* 2. Layered Ambient Blue Glass Glow (strictly UTHM Navy / Blue / Sky) */}
      <div
        className="absolute -top-24 right-0 h-112 w-136 rounded-full blur-3xl"
        style={{
          background:
            "radial-gradient(circle, rgba(25, 118, 210, 0.28) 0%, rgba(100, 181, 246, 0.1) 48%, transparent 74%)",
        }}
      />
      <div
        className="absolute -bottom-36 left-1/4 h-104 w-128 rounded-full blur-3xl"
        style={{
          background:
            "radial-gradient(circle, rgba(15, 76, 129, 0.34) 0%, rgba(25, 118, 210, 0.1) 52%, transparent 74%)",
        }}
      />

      {/* 3. Fine Architectural Grid (softly masked toward edges) */}
      <div
        className="absolute inset-0 opacity-60"
        style={{
          backgroundImage:
            "linear-gradient(to right, rgba(100, 181, 246, 0.07) 1px, transparent 1px), linear-gradient(to bottom, rgba(100, 181, 246, 0.07) 1px, transparent 1px)",
          backgroundSize: "52px 52px",
          maskImage:
            "radial-gradient(ellipse 88% 80% at 68% 52%, #000 18%, rgba(0,0,0,0.4) 56%, transparent 92%)",
          WebkitMaskImage:
            "radial-gradient(ellipse 88% 80% at 68% 52%, #000 18%, rgba(0,0,0,0.4) 56%, transparent 92%)",
        }}
      />

      {/* 4. Fallback SVG Orbital Rings (fades fully to opacity-0 when live 3D WebGL is active) */}
      <svg
        viewBox="0 0 800 800"
        fill="none"
        className={cn(
          "absolute top-1/2 -right-28 hidden h-208 w-208 -translate-y-1/2 transition-opacity duration-700 lg:block",
          webglReady ? "opacity-0" : "opacity-100"
        )}
      >
        <circle cx="400" cy="400" r="190" stroke="#64B5F6" strokeOpacity="0.16" strokeWidth="1" />
        <circle
          cx="400"
          cy="400"
          r="275"
          stroke="#64B5F6"
          strokeOpacity="0.11"
          strokeWidth="1"
          strokeDasharray="6 10"
        />
        <circle cx="400" cy="400" r="365" stroke="#1976D2" strokeOpacity="0.18" strokeWidth="1" />
        <ellipse
          cx="400"
          cy="400"
          rx="340"
          ry="130"
          transform="rotate(-18 400 400)"
          stroke="#64B5F6"
          strokeOpacity="0.13"
          strokeWidth="1"
        />
      </svg>

      {/* 5. Desktop Interactive Pointer Spotlight (60fps CSS variable, motion-safe) */}
      <div
        className="absolute inset-0 hidden motion-reduce:hidden lg:block"
        style={{
          background:
            "radial-gradient(520px circle at var(--spot-x) var(--spot-y), rgba(100, 181, 246, 0.12), rgba(25, 118, 210, 0.03) 44%, transparent 68%)",
        }}
      />

      {/* 6. Live Custom Three.js + GLSL Silk-Glass Waves Canvas (Desktop >=1024px & motion-safe ONLY) */}
      {canMountCanvas && (
        <canvas
          ref={canvasRef}
          className={cn(
            "pointer-events-none absolute inset-0 h-full w-full transition-opacity duration-700",
            webglReady ? "opacity-100" : "opacity-0"
          )}
        />
      )}

      {/* 7. Subtle Top & Bottom Glass Rim Lines */}
      <div className="absolute inset-x-0 top-0 h-px bg-linear-to-r from-transparent via-[#64B5F6]/30 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 h-px bg-linear-to-r from-transparent via-[#64B5F6]/25 to-transparent" />
    </div>
  )
}
