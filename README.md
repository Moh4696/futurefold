# FUTUREFOLD — AI Scenario Explorer

Model important decisions, uncover hidden consequences, and compare possible
outcomes through an intelligent map of what could happen next.

**Live:** https://moh4696.github.io/futurefold/

## The interaction

The hero renders a luminous river of time with an original WebGL2 fragment
shader. Your cursor acts as a gentle gravitational field: nearby timelines
bend toward it as you move, and faster movement strengthens the pull.
Press and hold to collapse a decision point — a new temporary branch grows
from that moment and slowly dissolves when you release. On touch devices,
touching creates a soft decision ripple and dragging influences nearby paths
without blocking page scroll.

## Stack

- Vite + React 19 + TypeScript
- Tailwind CSS v4
- shadcn/ui (radix) + lucide-react
- Custom WebGL2 shader (no animation dependencies)

## Run locally

```bash
npm install
npm run dev
```

## Reusable hero

```tsx
<FutureFoldHero
  badge="Live scenario intelligence"
  headline={{ line1: 'Explore Every Future', line2: 'Before You Choose' }}
  primaryAction={{ label: 'Create a Scenario' }}
  secondaryAction={{ label: 'Explore a Future' }}
  interactionEnabled
  intensity={1}
  speed={1}
/>
```

Shader configuration is kept separate from content, so the same visual can be
reused with entirely different copy. Accessibility: decorative canvas is
`aria-hidden`, all meaningful content is real HTML, keyboard focus is visible,
and `prefers-reduced-motion` renders a calm static composition.
