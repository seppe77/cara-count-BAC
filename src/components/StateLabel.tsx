export function getBacState(bac: number): { label: string; danger: boolean } {
  if (bac < 0.01) return { label: 'STONE COLD SOBER', danger: false }
  if (bac < 0.5)  return { label: 'WARMING UP',        danger: false }
  if (bac < 1.0)  return { label: 'TIPSY',             danger: false }
  if (bac < 2.0)  return { label: "PROPERLY CARA'D",   danger: false }
  if (bac < 3.0)  return { label: 'WRECKED',           danger: true  }
  return             { label: 'SEND HELP',            danger: true  }
}

interface StateLabelProps {
  bac: number
  compact?: boolean
}

export default function StateLabel({ bac, compact = false }: StateLabelProps) {
  const { label, danger } = getBacState(bac)
  return (
    <p
      className={`font-disp font-bold ${
        compact
          ? 'text-[9px] tracking-wide text-center leading-tight'
          : 'text-sm tracking-[0.18em]'
      } ${danger ? 'text-danger' : 'text-cream'}`}
    >
      {label}
    </p>
  )
}
