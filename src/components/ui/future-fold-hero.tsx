import { useEffect, useRef, useState } from 'react'
import { ArrowUpRight, Menu, Play, X } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { useFutureFoldScene } from '@/hooks/use-future-fold-scene'
import { usePrefersReducedMotion } from '@/hooks/use-prefers-reduced-motion'

export interface FutureFoldHeroProps {
  badge?: string
  headline?: {
    line1: string
    line2: string
  }
  subtitle?: string
  primaryAction?: {
    label: string
    onClick?: () => void
  }
  secondaryAction?: {
    label: string
    onClick?: () => void
  }
  navItems?: Array<{
    label: string
    href: string
  }>
  interactionEnabled?: boolean
  intensity?: number
  speed?: number
  className?: string
}

const DEFAULTS = {
  badge: 'Live scenario intelligence',
  headline: { line1: 'Explore Every Future', line2: 'Before You Choose' },
  subtitle:
    'Model important decisions, uncover hidden consequences, and compare possible outcomes through an intelligent map of what could happen next.',
  primaryAction: { label: 'Create a Scenario' },
  secondaryAction: { label: 'Explore a Future' },
  navItems: [
    { label: 'Product', href: '#product' },
    { label: 'Method', href: '#method' },
    { label: 'Scenarios', href: '#scenarios' },
  ],
}

function BranchMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <path
        d="M12 21v-8.5"
        stroke="#5DE5F9"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <path
        d="M12 12.5C12 7.5 7.4 7.6 5.6 3.5"
        stroke="#8B5CF6"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <path
        d="M12 12.5c0-4.4 4.2-4.9 6.4-9"
        stroke="#8B5CF6"
        strokeWidth="1.3"
        strokeLinecap="round"
        opacity="0.65"
      />
      <circle cx="12" cy="12.5" r="1.9" fill="#F4C76B" />
    </svg>
  )
}

export function FutureFoldHero({
  badge = DEFAULTS.badge,
  headline = DEFAULTS.headline,
  subtitle = DEFAULTS.subtitle,
  primaryAction = DEFAULTS.primaryAction,
  secondaryAction = DEFAULTS.secondaryAction,
  navItems = DEFAULTS.navItems,
  interactionEnabled = true,
  intensity = 1,
  speed = 1,
  className,
}: FutureFoldHeroProps) {
  const rootRef = useRef<HTMLElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const reducedMotion = usePrefersReducedMotion()
  const shaderSupported = useFutureFoldScene({
    rootRef,
    canvasRef,
    enabled: interactionEnabled,
    intensity,
    speed,
    reducedMotion,
  })

  const [menuOpen, setMenuOpen] = useState(false)

  useEffect(() => {
    if (!menuOpen) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [menuOpen])

  return (
    <section
      ref={rootRef}
      id="top"
      className={cn(
        'relative isolate flex min-h-[100svh] flex-col overflow-hidden bg-future-bg text-future-white',
        className,
      )}
    >
      {/* ------- living visualization layer ------- */}
      <div className="absolute inset-0 [touch-action:pan-y]" aria-hidden="true">
        <canvas ref={canvasRef} className="block h-full w-full" />
        {!shaderSupported ? (
          <div className="ff-fallback absolute inset-0" role="presentation" />
        ) : null}
        {/* readability veil behind the central copy */}
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_60%_46%_at_50%_47%,rgba(3,4,10,0.52),transparent_72%)]" />
        {/* top and bottom edge falloff */}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-[#03040A]/85 to-transparent" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-[#03040A]/90 to-transparent" />
      </div>

      {/* ------- navigation ------- */}
      <header className="ff-in ff-in-down ff-d1 relative z-20 pt-[max(1rem,env(safe-area-inset-top))]">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between px-5 sm:px-8">
          <a
            href="#top"
            className="group flex items-center gap-2.5 rounded-md py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-future-cyan/70"
          >
            <BranchMark className="size-5 transition-transform duration-500 group-hover:rotate-6" />
            <span className="text-sm font-semibold tracking-[0.24em] text-future-white">
              FUTUREFOLD
            </span>
          </a>

          <nav aria-label="Primary" className="hidden md:block">
            <ul className="flex items-center gap-9">
              {navItems.map((item) => (
                <li key={item.label}>
                  <a
                    href={item.href}
                    className="text-sm text-future-muted transition-colors duration-200 hover:text-future-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-future-cyan/70 rounded-sm"
                  >
                    {item.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          <div className="flex items-center gap-3">
            <Button
              variant="outline"
              size="lg"
              className="hidden h-9 border-white/20 bg-white/[0.03] px-4 text-[13px] text-future-white backdrop-blur-sm hover:bg-white/10 hover:text-future-white md:inline-flex dark:border-white/20 dark:bg-white/[0.03] dark:hover:bg-white/10"
            >
              Open Studio
            </Button>

            <button
              type="button"
              aria-label={menuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={menuOpen}
              aria-controls="ff-mobile-nav"
              onClick={() => setMenuOpen((open) => !open)}
              className="inline-flex size-11 items-center justify-center rounded-md border border-white/15 bg-white/[0.03] text-future-white backdrop-blur-sm transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-future-cyan/70 md:hidden"
            >
              {menuOpen ? <X className="size-5" /> : <Menu className="size-5" />}
            </button>
          </div>
        </div>

        {menuOpen ? (
          <nav
            aria-label="Mobile"
            id="ff-mobile-nav"
            className="mx-auto mt-3 w-[calc(100%-2.5rem)] max-w-6xl rounded-lg border border-white/10 bg-[#05070E]/95 p-2 shadow-xl backdrop-blur-xl md:hidden"
          >
            <ul>
              {navItems.map((item) => (
                <li key={item.label}>
                  <a
                    href={item.href}
                    onClick={() => setMenuOpen(false)}
                    className="flex min-h-11 items-center rounded-md px-4 text-sm text-future-white/90 transition-colors hover:bg-white/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-future-cyan/70"
                  >
                    {item.label}
                  </a>
                </li>
              ))}
              <li className="p-2">
                <Button
                  variant="outline"
                  size="lg"
                  className="h-11 w-full border-white/20 bg-white/[0.03] text-future-white hover:bg-white/10 dark:border-white/20 dark:bg-white/[0.03] dark:hover:bg-white/10"
                >
                  Open Studio
                </Button>
              </li>
            </ul>
          </nav>
        ) : null}
      </header>

      {/* ------- central content ------- */}
      <div className="pointer-events-none relative z-10 flex flex-1 items-center justify-center px-6 pb-16 pt-24">
        <div className="mx-auto max-w-3xl text-center">
          <div className="ff-in ff-d2 flex justify-center">
            <span className="inline-flex items-center gap-2.5 rounded-full border border-future-cyan/25 bg-[#03040A]/55 px-4 py-1.5 text-[11px] font-medium uppercase tracking-[0.22em] text-[#BFE9F2] backdrop-blur-md">
              <span className="ff-dot size-1.5 rounded-full bg-future-cyan" />
              {badge}
            </span>
          </div>

          <h1 className="mt-7 font-heading text-[2.65rem] font-semibold leading-[1.05] tracking-[-0.03em] sm:text-6xl lg:text-[4.6rem]">
            <span className="block overflow-hidden pb-1">
              <span className="ff-line ff-d3 block">{headline.line1}</span>
            </span>
            <span className="mt-1 block overflow-hidden pb-2">
              <span className="ff-line ff-d4 block bg-gradient-to-r from-future-cyan via-[#7FA8F8] to-future-violet bg-clip-text text-transparent">
                {headline.line2}
              </span>
            </span>
          </h1>

          <p className="ff-in ff-d5 mx-auto mt-6 max-w-xl text-base leading-relaxed text-future-muted sm:text-lg">
            {subtitle}
          </p>

          <div className="ff-in ff-d6 pointer-events-auto mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row sm:gap-4">
            <Button
              size="lg"
              onClick={primaryAction.onClick}
              className="h-12 min-w-56 bg-future-white px-7 text-[15px] font-semibold text-[#05070E] shadow-[0_10px_38px_-10px_rgba(93,229,249,0.45)] transition-all duration-300 hover:-translate-y-0.5 hover:bg-white hover:shadow-[0_14px_44px_-8px_rgba(93,229,249,0.6)] dark:bg-future-white dark:text-[#05070E] dark:hover:bg-white"
            >
              {primaryAction.label}
              <ArrowUpRight className="size-4" data-icon="inline-end" />
            </Button>
            <Button
              size="lg"
              variant="ghost"
              onClick={secondaryAction.onClick}
              className="h-12 min-w-56 border border-white/15 bg-[#05070E]/45 px-7 text-[15px] text-[#E6EEF8] backdrop-blur-md transition-all duration-300 hover:-translate-y-0.5 hover:bg-white/[0.07] hover:text-white dark:hover:bg-white/[0.07]"
            >
              <Play className="size-4 fill-current" data-icon="inline-start" />
              {secondaryAction.label}
            </Button>
          </div>

          <p className="ff-in ff-d6 mx-auto mt-8 max-w-md text-xs leading-relaxed text-[#7E8AA0] sm:text-sm">
            Built for founders, strategists, and teams making consequential decisions.
          </p>
        </div>
      </div>

      {/* ------- interaction hint ------- */}
      <div className="relative z-10 flex justify-center pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        <p className="ff-in ff-d8 hidden text-[11px] tracking-[0.16em] text-[#66738A] sm:block">
          Move to bend the timeline&nbsp;&nbsp;·&nbsp;&nbsp;Hold to create a decision point
        </p>
        <p className="ff-in ff-d8 px-6 text-center text-[11px] tracking-[0.16em] text-[#66738A] sm:hidden">
          Touch to ripple&nbsp;&nbsp;·&nbsp;&nbsp;Hold to branch
        </p>
      </div>
    </section>
  )
}
