import { useState, useEffect, useMemo, useRef } from 'react'
import type { DataSource, UserId, User, Consumption } from '../data/types'
import { USERS_CONFIG, getUserConfig } from '../config/users'
import { bacAtTime } from '../bac/model'
import BacChart from '../components/BacChart'
import type { ChartSeries } from '../components/BacChart'
import UserCard from '../components/UserCard'

const COMPARE_COLORS = ['#F2A900', '#D98A2B', '#E8C56B'] as const
const MAX_COMPARE = 3
const CHART_STEP_MS = 5 * 60 * 1_000

interface Props {
  dataSource: DataSource
  now: number
}

export default function CompareView({ dataSource, now }: Props) {
  const [users, setUsers] = useState<Record<UserId, User>>({})
  const [selected, setSelected] = useState<UserId[]>([])
  const [consumptionsMap, setConsumptionsMap] = useState<Record<UserId, Consumption[]>>({})
  const loadedRef = useRef<Set<UserId>>(new Set())

  useEffect(() => {
    void dataSource.getUsers().then(setUsers)
    const unsub = dataSource.subscribe?.(() => void dataSource.getUsers().then(setUsers))
    return unsub
  }, [dataSource])

  // Load consumptions for newly-selected users only
  useEffect(() => {
    for (const uid of selected) {
      if (!loadedRef.current.has(uid)) {
        loadedRef.current.add(uid)
        void dataSource.getConsumptions(uid).then(c =>
          setConsumptionsMap(prev => ({ ...prev, [uid]: c })),
        )
      }
    }
  }, [dataSource, selected])

  function toggle(uid: UserId) {
    setSelected(prev =>
      prev.includes(uid)
        ? prev.filter(id => id !== uid)
        : prev.length < MAX_COMPARE
        ? [...prev, uid]
        : prev,
    )
  }

  const selectableUsers = USERS_CONFIG
    .filter(cfg => users[cfg.userId])
    .map(cfg => ({ config: cfg, user: users[cfg.userId] as User }))

  // Current BAC per selected user — updates every 30 s with `now`
  const currentBacs = useMemo(
    () =>
      Object.fromEntries(
        selected.map(uid => {
          const cfg = getUserConfig(uid)
          const c = consumptionsMap[uid] ?? []
          return [uid, cfg ? bacAtTime(c, cfg, now) : 0]
        }),
      ),
    [selected, consumptionsMap, now],
  )

  // Chart series — only recompute when consumptions change, not on timer ticks
  const chartSeries = useMemo<ChartSeries[]>(() => {
    const entries = selected
      .map((uid, i) => ({
        uid,
        config: getUserConfig(uid),
        user: users[uid],
        consumptions: consumptionsMap[uid] ?? [],
        color: COMPARE_COLORS[i] ?? COMPARE_COLORS[0],
      }))
      .filter((e): e is typeof e & { config: NonNullable<typeof e.config>; user: User } =>
        !!e.config && !!e.user,
      )

    if (!entries.length) return []

    const allLastDrinks = entries
      .map(e => e.consumptions[e.consumptions.length - 1]?.timestamp ?? 0)
      .filter(t => t > 0)
    if (!allLastDrinks.length) return []

    const startMs = Math.min(
      ...entries
        .filter(e => e.consumptions.length > 0)
        .map(e => e.consumptions[0].timestamp),
    )
    const endMs = Math.max(...allLastDrinks) + 24 * 3_600_000

    const times: number[] = []
    for (let t = startMs; t <= endMs; t += CHART_STEP_MS) times.push(t)
    if (!times.length || times[times.length - 1] < endMs) times.push(endMs)

    return entries.map(e => ({
      key: e.uid,
      name: e.user.displayName,
      color: e.color,
      data: times.map(t => ({ t, bac: bacAtTime(e.consumptions, e.config, t) })),
    }))
  }, [selected, consumptionsMap, users])

  return (
    <div className="flex flex-col gap-4 py-4">
      {/* User toggle chips */}
      <div>
        <p className="text-pebble text-[10px] uppercase tracking-widest mb-2">
          Pick up to {MAX_COMPARE}
        </p>
        <div className="flex flex-wrap gap-2">
          {selectableUsers.map(({ config: cfg, user }) => {
            const isOn = selected.includes(cfg.userId)
            const disabled = !isOn && selected.length >= MAX_COMPARE
            return (
              <button
                key={cfg.userId}
                onClick={() => toggle(cfg.userId)}
                disabled={disabled}
                className={`flex items-center gap-2 px-3 py-2 rounded border text-sm font-medium transition-colors ${
                  isOn
                    ? 'bg-gold border-gold text-bg'
                    : disabled
                    ? 'bg-surface border-divider text-pebble cursor-not-allowed opacity-40'
                    : 'bg-surface border-divider text-stone hover:border-stone hover:text-cream'
                }`}
              >
                <img
                  src={user.photoURL}
                  alt={user.displayName}
                  className="w-5 h-5 rounded-full object-cover"
                  onError={e => { (e.currentTarget as HTMLImageElement).style.visibility = 'hidden' }}
                />
                {user.displayName}
              </button>
            )
          })}
        </div>
      </div>

      {/* Compact BAC cards */}
      {selected.length > 0 && (
        <div className="flex gap-3">
          {selected.map(uid => {
            const user = users[uid]
            if (!user) return null
            return (
              <UserCard
                key={uid}
                displayName={user.displayName}
                photoURL={user.photoURL}
                bac={currentBacs[uid] ?? 0}
                compact
              />
            )
          })}
        </div>
      )}

      {/* Overlaid chart */}
      {chartSeries.length > 0 && (
        <div className="bg-surface border border-divider rounded px-4 pt-4 pb-2">
          <p className="text-pebble text-[10px] uppercase tracking-widest mb-3">BAC over time</p>
          <BacChart series={chartSeries} />
        </div>
      )}

      {/* Empty state */}
      {selected.length === 0 && (
        <div className="bg-surface border border-divider rounded p-10 text-center">
          <p className="text-stone text-sm">Select someone to start comparing</p>
        </div>
      )}
    </div>
  )
}
