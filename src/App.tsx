import { FutureFoldHero } from '@/components/ui/future-fold-hero'
import { ScenarioPreview } from '@/components/scenario-preview'

export default function App() {
  return (
    <main className="min-h-screen bg-future-bg font-sans text-future-white antialiased">
      <FutureFoldHero />
      <ScenarioPreview />
      <footer className="border-t border-white/[0.06] bg-[#03040A] py-8">
        <p className="text-center text-xs tracking-[0.18em] text-[#66738A]">
          FUTUREFOLD — MODEL THE DECISION BEFORE YOU MAKE IT
        </p>
      </footer>
    </main>
  )
}
