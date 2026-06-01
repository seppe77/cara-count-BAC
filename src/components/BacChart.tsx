import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from 'recharts'

export interface ChartSeries {
  key: string
  name: string
  color: string
  data: Array<{ t: number; bac: number }>
}

const TICK_STYLE = { fill: '#6E6A63', fontSize: 10 }

function formatTick(ms: number): string {
  const d = new Date(ms)
  const day = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getDay()]
  const h = String(d.getHours()).padStart(2, '0')
  const m = String(d.getMinutes()).padStart(2, '0')
  return `${day} ${h}:${m}`
}

interface BacChartProps {
  series: ChartSeries[]
  height?: number
}

export default function BacChart({ series, height = 210 }: BacChartProps) {
  if (!series.length || !series[0].data.length) {
    return (
      <div className="flex items-center justify-center bg-surface rounded" style={{ height }}>
        <p className="text-pebble text-sm">No data</p>
      </div>
    )
  }

  // Merge all series into a single array keyed by series.key
  const merged: Array<Record<string, number>> = series[0].data.map((pt, i) => {
    const row: Record<string, number> = { t: pt.t }
    for (const s of series) {
      row[s.key] = s.data[i]?.bac ?? 0
    }
    return row
  })

  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={merged} margin={{ top: 4, right: 8, left: -18, bottom: 0 }}>
        <XAxis
          dataKey="t"
          type="number"
          scale="time"
          domain={['dataMin', 'dataMax']}
          tickFormatter={formatTick}
          tick={TICK_STYLE}
          tickCount={4}
          tickLine={false}
          axisLine={{ stroke: '#3A3A3A' }}
          minTickGap={60}
        />
        <YAxis
          domain={[0, 'auto']}
          tickFormatter={(v: number) => v.toFixed(1)}
          tick={TICK_STYLE}
          tickLine={false}
          axisLine={false}
          width={38}
        />
        <Tooltip
          contentStyle={{
            background: '#2E2E2E',
            border: '1px solid #3A3A3A',
            borderRadius: '3px',
            padding: '6px 10px',
            fontSize: 11,
          }}
          labelStyle={{ color: '#A8A39A', marginBottom: 4 }}
          labelFormatter={(v: number) => formatTick(v)}
          formatter={(v: number, key: string) => {
            const s = series.find(sr => sr.key === key)
            return [`${v.toFixed(2)} ‰`, s?.name ?? key]
          }}
          cursor={{ stroke: '#3A3A3A', strokeWidth: 1 }}
        />
        {series.map(s => (
          <Line
            key={s.key}
            type="monotone"
            dataKey={s.key}
            stroke={s.color}
            strokeWidth={2}
            dot={false}
            isAnimationActive={false}
            name={s.name}
          />
        ))}
      </LineChart>
    </ResponsiveContainer>
  )
}
