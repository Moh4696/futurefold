const ACCENTS = {
  gold: { line: '#F4C76B', soft: 'rgba(244,199,107,0.35)', text: 'text-future-gold' },
  cyan: { line: '#5DE5F9', soft: 'rgba(93,229,249,0.30)', text: 'text-future-cyan' },
  violet: { line: '#8B5CF6', soft: 'rgba(139,92,246,0.30)', text: 'text-[#A78BFA]' },
} as const

type AccentKey = keyof typeof ACCENTS

interface ScenarioCard {
  name: string
  probability: string
  signal: string
  horizon: string
  accent: AccentKey
  /** normalized spark path points, x: 0..120, y: 0..36 */
  spark: Array<[number, number]>
  dashed: boolean
}

const SCENARIOS: ScenarioCard[] = [
  {
    name: 'Optimistic Path',
    probability: '64%',
    signal: 'Strong adoption',
    horizon: '18 months',
    accent: 'gold',
    spark: [
      [4, 30],
      [22, 26],
      [40, 27],
      [58, 19],
      [76, 15],
      [98, 9],
      [116, 4],
    ],
    dashed: false,
  },
  {
    name: 'Base Case',
    probability: '48%',
    signal: 'Gradual momentum',
    horizon: '12 months',
    accent: 'cyan',
    spark: [
      [4, 28],
      [22, 25],
      [40, 22],
      [58, 20],
      [76, 17],
      [98, 14],
      [116, 11],
    ],
    dashed: false,
  },
  {
    name: 'Wildcard Event',
    probability: '19%',
    signal: 'Market disruption',
    horizon: 'Unknown',
    accent: 'violet',
    spark: [
      [4, 29],
      [22, 28],
      [40, 24],
      [58, 31],
      [76, 12],
      [98, 26],
      [116, 18],
    ],
    dashed: true,
  },
]

function Sparkline({ card }: { card: ScenarioCard }) {
  const accent = ACCENTS[card.accent]
  const gradientId = `ff-spark-${card.accent}`
  const points = card.spark.map(([x, y]) => `${x},${y}`).join(' ')
  const last = card.spark[card.spark.length - 1]

  return (
    <svg
      viewBox="0 0 120 36"
      className="mt-5 h-9 w-full"
      aria-hidden="true"
      preserveAspectRatio="none"
    >
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor={accent.line} stopOpacity="0.25" />
          <stop offset="100%" stopColor={accent.line} stopOpacity="1" />
        </linearGradient>
      </defs>
      <polyline
        points={points}
        fill="none"
        stroke={`url(#${gradientId})`}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeDasharray={card.dashed ? '3 4' : undefined}
      />
      <circle cx={last[0]} cy={last[1]} r="2" fill={accent.line} />
    </svg>
  )
}

function HorizonMarks({ activeIndex }: { activeIndex: number }) {
  return (
    <div className="mt-4 flex items-center gap-1.5" aria-hidden="true">
      {[0, 1, 2, 3].map((i) => (
        <span
          key={i}
          className={
            i === activeIndex
              ? 'h-1 w-6 rounded-full bg-future-white/50'
              : i < activeIndex
                ? 'h-1 w-6 rounded-full bg-future-white/20'
                : 'h-1 w-6 rounded-full bg-future-white/[0.07]'
          }
        />
      ))}
    </div>
  )
}

export function ScenarioPreview() {
  return (
    <section id="scenarios" className="relative border-t border-white/[0.06] bg-[#03040A]">
      <div className="mx-auto max-w-6xl px-5 py-20 sm:px-8 sm:py-24">
        <h2 className="max-w-xl font-heading text-2xl font-semibold tracking-tight text-future-white sm:text-3xl">
          One decision. Many possible futures.
        </h2>

        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {SCENARIOS.map((card) => (
            <article
              key={card.name}
              className="group rounded-lg border border-white/[0.07] bg-[#05070E]/85 p-5 transition-all duration-300 hover:-translate-y-0.5 hover:border-white/[0.16] hover:bg-[#070B14]"
            >
              <div className="flex items-baseline justify-between gap-3">
                <h3 className="text-sm font-medium text-future-white">{card.name}</h3>
                <span
                  className={`font-mono text-sm tabular-nums ${ACCENTS[card.accent].text}`}
                >
                  {card.probability}
                </span>
              </div>

              <Sparkline card={card} />

              <dl className="mt-5 space-y-2.5 border-t border-white/[0.06] pt-4">
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-[10px] uppercase tracking-[0.18em] text-[#66738A]">
                    Signal
                  </dt>
                  <dd className="text-xs text-[#C7D2E0]">{card.signal}</dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-[10px] uppercase tracking-[0.18em] text-[#66738A]">
                    Horizon
                  </dt>
                  <dd className="font-mono text-xs tabular-nums text-[#C7D2E0]">
                    {card.horizon}
                  </dd>
                </div>
              </dl>

              <HorizonMarks activeIndex={card.accent === 'violet' ? 1 : 2} />
            </article>
          ))}
        </div>

        <p className="mt-8 max-w-lg text-xs leading-relaxed text-[#66738A]">
          Probabilities are illustrative. FutureFold computes them from your own inputs,
          market signals, and the assumptions you choose to test.
        </p>
      </div>
    </section>
  )
}
