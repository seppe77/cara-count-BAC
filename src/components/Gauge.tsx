// Custom SVG arc gauge — 270° sweep, round caps, matching design thumbnail.

const CX = 110
const CY = 118
const R = 82
const STROKE = 20
const START = 225   // degrees clockwise from 12 o'clock (7.5-o'clock position)
const SWEEP = 270
const MAX_BAC = 3.5

function polar(deg: number): { x: number; y: number } {
  const rad = ((deg - 90) * Math.PI) / 180
  return { x: CX + R * Math.cos(rad), y: CY + R * Math.sin(rad) }
}

function arcPath(fromDeg: number, toDeg: number): string {
  const a = polar(fromDeg)
  const b = polar(toDeg)
  const sweep = ((toDeg - fromDeg) + 360) % 360
  const large = sweep > 180 ? 1 : 0
  return `M ${a.x.toFixed(2)},${a.y.toFixed(2)} A ${R},${R} 0 ${large},1 ${b.x.toFixed(2)},${b.y.toFixed(2)}`
}

interface GaugeProps {
  bac: number
}

export default function Gauge({ bac }: GaugeProps) {
  const fraction = Math.min(1, Math.max(0, bac / MAX_BAC))
  const fillEndDeg = START + fraction * SWEEP
  const isHigh = bac >= 2.0
  const fillColor = isHigh ? 'var(--red)' : 'var(--amber)'
  const textColor = isHigh ? 'var(--red)' : 'var(--amber)'
  const hasFill = fraction > 0.002

  return (
    <svg
      viewBox="0 0 220 195"
      className="w-full max-w-[280px]"
      aria-label={`${bac.toFixed(2)} per mille BAC`}
    >
      {/* Track arc */}
      <path
        d={arcPath(START, START + SWEEP)}
        fill="none"
        stroke="var(--border)"
        strokeWidth={STROKE}
        strokeLinecap="round"
      />

      {/* Fill arc */}
      {hasFill && (
        <path
          d={arcPath(START, fillEndDeg)}
          fill="none"
          stroke={fillColor}
          strokeWidth={STROKE}
          strokeLinecap="round"
        />
      )}

      {/* BAC value */}
      <text
        x={CX}
        y={122}
        textAnchor="middle"
        dominantBaseline="middle"
        fontFamily="'Space Grotesk', sans-serif"
        fontWeight="700"
        fontSize="52"
        fill={textColor}
        style={{ fontVariantNumeric: 'tabular-nums' }}
      >
        {bac.toFixed(2)}
      </text>

      {/* Per-mille symbol */}
      <text
        x={CX}
        y={158}
        textAnchor="middle"
        dominantBaseline="middle"
        fontFamily="'Space Grotesk', sans-serif"
        fontWeight="500"
        fontSize="15"
        fill="var(--text-secondary)"
        letterSpacing="3"
      >
        PER MILLE
      </text>
    </svg>
  )
}
