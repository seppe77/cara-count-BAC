import { useState, useEffect, useMemo, useRef } from 'react'
import type { DataSource, UserId, User, Consumption } from '../data/types'
import { USERS_CONFIG, getUserConfig } from '../config/users'
import { bacAtTime, bacCurve } from '../bac/model'
import Gauge from '../components/Gauge'
import StateLabel from '../components/StateLabel'
import BacChart from '../components/BacChart'
import type { ChartSeries } from '../components/BacChart'

interface Props {
  dataSource: DataSource
  now: number
}

export default function SingleUserView({ dataSource, now }: Props) {
  const [users, setUsers] = useState<Record<UserId, User>>({})
  const [selectedId, setSelectedId] = useState<UserId | null>(null)
  const [consumptions, setConsumptions] = useState<Consumption[]>([])
  const [open, setOpen] = useState(false)
  const dropdownRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    void dataSource.getUsers().then(setUsers)
    const unsub = dataSource.subscribe?.(() => void dataSource.getUsers().then(setUsers))
    return unsub
  }, [dataSource])

  useEffect(() => {
    if (selectedId) return
    const first = USERS_CONFIG.find(cfg => users[cfg.userId])
    if (first) setSelectedId(first.userId)
  }, [users, selectedId])

  useEffect(() => {
    if (!selectedId) return
    void dataSource.getConsumptions(selectedId).then(setConsumptions)
  }, [dataSource, selectedId])

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  const config = selectedId ? getUserConfig(selectedId) : undefined
  const selectedUser = selectedId ? users[selectedId] : undefined

  const selectableUsers = USERS_CONFIG
    .filter(cfg => users[cfg.userId])
    .map(cfg => ({ config: cfg, user: users[cfg.userId] as User }))

  const currentBac = useMemo(
    () => (config ? bacAtTime(consumptions, config, now) : 0),
    [consumptions, config, now],
  )

  const chartSeries = useMemo<ChartSeries[]>(() => {
    if (!config || !consumptions.length || !selectedUser) return []
    const lastDrink = consumptions[consumptions.length - 1].timestamp
    const endMs = lastDrink + 24 * 3_600_000
    const data = bacCurve(consumptions, config, { endMs })
    return [{ key: 'bac', name: selectedUser.displayName, color: '#F2A900', data }]
  }, [consumptions, config, selectedUser])

  return (
    <div className="flex flex-col gap-4 py-4">
      {/* User selector */}
      <div ref={dropdownRef} className="relative">
        <button
          onClick={() => setOpen(o => !o)}
          className="w-full flex items-center bg-surface border border-divider rounded px-4 py-3 text-left"
        >
          <span className={selectedUser ? 'text-cream font-medium' : 'text-stone'}>
            {selectedUser ? selectedUser.displayName : 'Pick someone…'}
          </span>
          <svg
            className="ml-auto w-4 h-4 text-stone shrink-0"
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
          >
            <path d="M4 6l4 4 4-4" />
          </svg>
        </button>

        {open && (
          <div className="absolute top-full left-0 right-0 mt-1 bg-elevated border border-divider rounded z-20 shadow-xl overflow-hidden">
            {selectableUsers.map(({ config: cfg, user }) => (
              <button
                key={cfg.userId}
                onClick={() => { setSelectedId(cfg.userId); setOpen(false) }}
                className={`w-full px-4 py-3 text-left font-medium transition-colors hover:bg-surface ${
                  selectedId === cfg.userId ? 'text-gold' : 'text-cream'
                }`}
              >
                {user.displayName}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Gauge + state label */}
      <div className="bg-surface border border-divider rounded p-6 flex flex-col items-center gap-2">
        <Gauge bac={currentBac} />
        <StateLabel bac={currentBac} />
      </div>

      {/* Historical chart */}
      <div className="bg-surface border border-divider rounded px-4 pt-4 pb-2">
        <p className="text-pebble text-[10px] uppercase tracking-widest mb-3">Historical BAC</p>
        <BacChart series={chartSeries} />
      </div>
    </div>
  )
}
