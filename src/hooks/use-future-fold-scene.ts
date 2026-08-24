import { useEffect, useRef, useState } from 'react'

import { createFutureFoldRenderer } from '@/components/ui/future-fold-shader'

export interface UseFutureFoldSceneOptions {
  /** element that owns pointer events and defines the canvas box */
  rootRef: React.RefObject<HTMLElement | null>
  canvasRef: React.RefObject<HTMLCanvasElement | null>
  enabled: boolean
  intensity: number
  speed: number
  reducedMotion: boolean
}

const MAX_PIXEL_RATIO = 1.5
const STILL_TIME = 4.6

/**
 * Owns the render loop, pointer smoothing, hold-to-branch state machine,
 * visibility handling and full teardown for the FutureFold shader.
 * Returns whether WebGL2 is available (false -> caller renders CSS fallback).
 */
export function useFutureFoldScene(options: UseFutureFoldSceneOptions): boolean {
  const { rootRef, canvasRef, enabled, intensity, speed, reducedMotion } = options
  const [supported, setSupported] = useState<boolean | null>(null)

  // Live prop values so the render loop never needs re-creation.
  const propsRef = useRef({ enabled, intensity, speed })
  useEffect(() => {
    propsRef.current = { enabled, intensity, speed }
  })

  const rafRef = useRef<number>(0)
  const inViewRef = useRef(true)
  const documentHiddenRef = useRef(false)

  const stateRef = useRef({
    time: 0,
    targetX: 0,
    targetY: -0.05,
    px: 0,
    py: -0.05,
    vel: 0,
    holding: false,
    down: 0,
    holdX: 0,
    holdY: -0.05,
    holdGrow: 0,
    holdAlpha: 0,
  })

  useEffect(() => {
    const canvas = canvasRef.current
    const root = rootRef.current
    if (!canvas || !root) return

    const renderer = createFutureFoldRenderer(canvas)
    setSupported(renderer.supported)
    if (!renderer.supported) return

    const quality =
      window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 768
        ? 0
        : 1

    const pixelRatio = () => Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO)

    const resize = () => {
      const rect = root.getBoundingClientRect()
      renderer.resize(rect.width, rect.height, pixelRatio())
    }

    const drawStill = () => {
      const s = stateRef.current
      renderer.draw({
        time: STILL_TIME,
        pointerX: s.px,
        pointerY: s.py,
        velocity: 0,
        down: 0,
        holdX: s.holdX,
        holdY: s.holdY,
        holdGrow: 0,
        holdAlpha: 0,
        interact: 0,
        reduced: 1,
        quality,
        intensity: propsRef.current.intensity,
        speed: propsRef.current.speed,
      })
    }

    resize()
    if (reducedMotion) drawStill()

    /* ------------------------- pointer handling ------------------------- */
    const toScene = (clientX: number, clientY: number) => {
      const rect = root.getBoundingClientRect()
      return {
        x: ((clientX - rect.left) - rect.width * 0.5) / rect.height,
        y: (rect.height * 0.5 - (clientY - rect.top)) / rect.height,
      }
    }

    const onPointerMove = (event: PointerEvent) => {
      if (!propsRef.current.enabled || reducedMotion) return
      const { x, y } = toScene(event.clientX, event.clientY)
      const s = stateRef.current
      s.targetX = x
      s.targetY = y
      if (s.holding) {
        s.holdX = x
        s.holdY = Math.max(y, -0.45)
      }
    }

    const onPointerDown = (event: PointerEvent) => {
      if (!propsRef.current.enabled || reducedMotion) return
      if (event.pointerType === 'mouse' && event.button !== 0) return
      const { x, y } = toScene(event.clientX, event.clientY)
      const s = stateRef.current
      s.holding = true
      s.holdX = x
      s.holdY = Math.max(y, -0.45)
      s.targetX = x
      s.targetY = y
    }

    const releaseHold = () => {
      stateRef.current.holding = false
    }

    /* ------------------------------ observers --------------------------- */
    const intersectionObserver = new IntersectionObserver(
      (entries) => {
        inViewRef.current = entries[0]?.isIntersecting ?? true
      },
      { threshold: 0 },
    )
    intersectionObserver.observe(root)

    const onVisibilityChange = () => {
      documentHiddenRef.current = document.hidden
    }
    document.addEventListener('visibilitychange', onVisibilityChange)

    const resizeObserver = new ResizeObserver(() => {
      resize()
      if (reducedMotion) drawStill()
    })
    resizeObserver.observe(root)

    /* -------------------------------- loop ------------------------------ */
    const drawLive = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000))
      lastTime = now

      const s = stateRef.current
      s.time += dt * propsRef.current.speed

      // ease the gravitational lens toward the pointer
      const ease = 1 - Math.exp(-dt * 7)
      const prevPx = s.px
      const prevPy = s.py
      s.px += (s.targetX - s.px) * ease
      s.py += (s.targetY - s.py) * ease
      const instantSpeed = Math.min(1, (Math.hypot(s.px - prevPx, s.py - prevPy) / dt) * 0.9)
      s.vel += (instantSpeed - s.vel) * (1 - Math.exp(-dt * 4))

      // decision point growth / dissolution
      if (s.holding) {
        s.down += (1 - s.down) * (1 - Math.exp(-dt * 10))
        s.holdGrow += (1 - s.holdGrow) * (1 - Math.exp(-dt * 2.2))
        s.holdAlpha += (1 - s.holdAlpha) * (1 - Math.exp(-dt * 6))
      } else {
        s.down += (0 - s.down) * (1 - Math.exp(-dt * 8))
        s.holdAlpha += (0 - s.holdAlpha) * (1 - Math.exp(-dt * 1.1))
      }

      if (inViewRef.current && !documentHiddenRef.current) {
        renderer.draw({
          time: s.time,
          pointerX: s.px,
          pointerY: s.py,
          velocity: s.vel,
          down: s.down,
          holdX: s.holdX,
          holdY: s.holdY,
          holdGrow: s.holdGrow,
          holdAlpha: s.holdAlpha,
          interact: propsRef.current.enabled ? 1 : 0,
          reduced: 0,
          quality,
          intensity: propsRef.current.intensity,
          speed: propsRef.current.speed,
        })
      }
    }

    let lastTime = performance.now()

    if (!reducedMotion) {
      root.addEventListener('pointermove', onPointerMove, { passive: true })
      root.addEventListener('pointerdown', onPointerDown, { passive: true })
      window.addEventListener('pointerup', releaseHold, { passive: true })
      window.addEventListener('pointercancel', releaseHold, { passive: true })
      const tick = (now: number) => {
        rafRef.current = requestAnimationFrame(tick)
        drawLive(now)
      }
      rafRef.current = requestAnimationFrame(tick)
    }

    return () => {
      cancelAnimationFrame(rafRef.current)
      intersectionObserver.disconnect()
      resizeObserver.disconnect()
      document.removeEventListener('visibilitychange', onVisibilityChange)
      root.removeEventListener('pointermove', onPointerMove)
      root.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('pointerup', releaseHold)
      window.removeEventListener('pointercancel', releaseHold)
      renderer.dispose()
    }
  }, [canvasRef, rootRef, reducedMotion])

  return supported === true
}
