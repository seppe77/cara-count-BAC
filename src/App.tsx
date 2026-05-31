import { useState, useEffect } from 'react'
import Disclaimer from './components/Disclaimer'
import SingleUserView from './screens/SingleUserView'
import CompareView from './screens/CompareView'
import { createDataSource } from './data'

// Data source is created once for the lifetime of the app.
const dataSource = createDataSource()

type Tab = 'single' | 'compare'

export default function App() {
  const [tab, setTab] = useState<Tab>('single')

  // Phase 2 verification — remove when Phase 5 wires this into real UI.
  useEffect(() => {
    void (async () => {
      const users = await dataSource.getUsers()
      const ids = Object.keys(users)
      console.info('[Cara BAC] data source ready — users:', ids.length)
      if (ids[0]) {
        const consumptions = await dataSource.getConsumptions(ids[0])
        console.info(
          `[Cara BAC] ${users[ids[0]]?.displayName ?? ids[0]} — ${consumptions.length} records`,
          'first:', consumptions[0],
          'last:', consumptions[consumptions.length - 1],
        )
      }
    })()
  }, [])

  return (
    <div className="min-h-screen bg-bg flex justify-center">
      <div className="w-full max-w-phone flex flex-col min-h-screen">

        <header className="px-6 pt-8 pb-2">
          <h1 className="font-disp font-bold text-gold text-xl tracking-[0.2em] uppercase">
            Cara BAC
          </h1>
        </header>

        {/* Tab toggle */}
        <div className="flex mx-6 mt-3 mb-4 border border-divider rounded overflow-hidden">
          <TabButton active={tab === 'single'} onClick={() => setTab('single')}>
            Single
          </TabButton>
          <TabButton active={tab === 'compare'} onClick={() => setTab('compare')}>
            Compare
          </TabButton>
        </div>

        <main className="flex-1 px-6">
          {tab === 'single' ? <SingleUserView /> : <CompareView />}
        </main>

        <Disclaimer />
      </div>
    </div>
  )
}

function TabButton({
  active,
  onClick,
  children,
}: {
  active: boolean
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      onClick={onClick}
      className={`flex-1 py-2.5 text-sm font-semibold tracking-wide transition-colors ${
        active
          ? 'bg-gold text-bg'
          : 'bg-surface text-stone hover:text-cream'
      }`}
    >
      {children}
    </button>
  )
}
