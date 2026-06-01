import Gauge from './Gauge'
import StateLabel from './StateLabel'

interface UserCardProps {
  displayName: string
  photoURL: string
  bac: number
  compact?: boolean
}

export default function UserCard({ displayName, photoURL, bac, compact = false }: UserCardProps) {
  if (compact) {
    return (
      <div className="flex-1 min-w-0 bg-surface rounded p-4 flex flex-col items-center gap-1 border border-divider">
        <img
          src={photoURL}
          alt={displayName}
          className="w-10 h-10 rounded-full object-cover"
          onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none' }}
        />
        <p className="text-stone text-xs truncate w-full text-center">{displayName}</p>
        <p className="font-disp font-bold text-gold text-2xl tabular-nums leading-none">
          {bac.toFixed(2)}
        </p>
        <p className="text-pebble text-[10px]">‰</p>
        <StateLabel bac={bac} compact />
      </div>
    )
  }

  return (
    <div className="bg-surface rounded p-5 flex items-center gap-4 border border-divider">
      <img
        src={photoURL}
        alt={displayName}
        className="w-12 h-12 rounded-full object-cover shrink-0"
        onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none' }}
      />
      <div className="flex-1 min-w-0">
        <p className="text-stone text-xs mb-0.5">{displayName}</p>
        <p className="font-disp font-bold text-gold text-3xl tabular-nums leading-none">
          {bac.toFixed(2)} <span className="text-stone text-base font-normal">‰</span>
        </p>
        <StateLabel bac={bac} />
      </div>
      <div className="w-20 shrink-0">
        <Gauge bac={bac} />
      </div>
    </div>
  )
}
