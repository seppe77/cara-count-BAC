import { useState, useEffect } from 'react'
import Disclaimer from './components/Disclaimer'
import SingleUserView from './screens/SingleUserView'
import CompareView from './screens/CompareView'
import { createDataSource } from './data'

const dataSource = createDataSource()

type Tab = 'single' | 'compare'

export default function App() {
  const [tab, setTab] = useState<Tab>('single')
  const [now, setNow] = useState(Date.now)

  // Tick every 30 s so gauges decay in real time
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30_000)
    return () => clearInterval(id)
  }, [])

  return (
    <div className="min-h-screen bg-bg flex justify-center">
      <div className="w-full max-w-phone flex flex-col min-h-screen">

        <header className="px-6 pt-8 pb-2">
          <h1 className="font-disp font-bold text-gold text-xl tracking-[0.2em] uppercase">
            Cara Count BAC
          </h1>
        </header>

        <div className="flex mx-6 mt-3 mb-4 border border-divider rounded overflow-hidden">
          <TabButton active={tab === 'single'} onClick={() => setTab('single')}>
            Single
          </TabButton>
          <TabButton active={tab === 'compare'} onClick={() => setTab('compare')}>
            Compare
          </TabButton>
        </div>

        <main className="flex-1 px-6">
          {tab === 'single'
            ? <SingleUserView dataSource={dataSource} now={now} />
            : <CompareView dataSource={dataSource} now={now} />}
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
        active ? 'bg-gold text-bg' : 'bg-surface text-stone hover:text-cream'
      }`}
    >
      {children}
    </button>
  )
}
