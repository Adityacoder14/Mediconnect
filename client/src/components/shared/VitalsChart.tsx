import { useMemo } from 'react'
import { CartesianGrid, Legend, Line, LineChart, ReferenceArea, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { useTheme } from '@/context/ThemeContext'
import type { Vitals } from '@/types'
import { formatDate } from '@/utils/format'

export type VitalMetric = 'bp' | 'weight' | 'sugar' | 'pulse'

interface VitalsChartProps {
  vitals: Vitals[]
  metric: VitalMetric
  height?: number
}

const CONFIG: Record<VitalMetric, { lines: { key: keyof Vitals; name: string }[]; unit: string; normal?: [number, number] }> = {
  bp: { lines: [{ key: 'bpSystolic', name: 'Systolic' }, { key: 'bpDiastolic', name: 'Diastolic' }], unit: 'mmHg', normal: [80, 120] },
  weight: { lines: [{ key: 'weightKg', name: 'Weight' }], unit: 'kg' },
  sugar: { lines: [{ key: 'bloodSugar', name: 'Blood sugar' }], unit: 'mg/dL', normal: [70, 140] },
  pulse: { lines: [{ key: 'pulse', name: 'Pulse' }], unit: 'bpm', normal: [60, 100] },
}

/** Line chart of a patient's readings over time */
export function VitalsChart({ vitals, metric, height = 260 }: VitalsChartProps) {
  const { isDark } = useTheme()
  const cfg = CONFIG[metric]
  const data = useMemo(
    () =>
      [...vitals]
        .filter((v) => cfg.lines.some((l) => v[l.key] !== undefined))
        .sort((a, b) => a.recordedAt.localeCompare(b.recordedAt))
        .map((v) => ({ date: formatDate(v.recordedAt).replace(/ \d{4}$/, ''), ...Object.fromEntries(cfg.lines.map((l) => [l.key, v[l.key]])) })),
    [vitals, cfg],
  )
  const colors = isDark ? ['#3aae98', '#e66767'] : ['#0f7566', '#e34948']
  const axis = isDark ? '#7b9399' : '#64748b'
  const grid = isDark ? '#1c363c' : '#e5ebeb'

  if (data.length < 2) {
    return <p className="py-10 text-center text-sm text-slate-500">Add at least two readings to see a trend.</p>
  }

  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
          <CartesianGrid stroke={grid} vertical={false} />
          {cfg.normal && metric !== 'bp' && <ReferenceArea y1={cfg.normal[0]} y2={cfg.normal[1]} fill={colors[0]} fillOpacity={0.06} />}
          <XAxis dataKey="date" tick={{ fontSize: 11, fill: axis }} tickLine={false} axisLine={{ stroke: grid }} minTickGap={16} />
          <YAxis tick={{ fontSize: 11, fill: axis }} tickLine={false} axisLine={false} domain={['auto', 'auto']} unit={metric === 'weight' ? '' : ''} width={44} />
          <Tooltip
            contentStyle={{ borderRadius: 12, border: `1px solid ${grid}`, background: isDark ? '#13272c' : '#fff', fontSize: 12 }}
            formatter={(v) => [`${v} ${cfg.unit}`]}
          />
          {cfg.lines.length > 1 && <Legend iconType="plainline" wrapperStyle={{ fontSize: 12 }} />}
          {cfg.lines.map((l, i) => (
            <Line key={l.key} type="monotone" dataKey={l.key} name={l.name} stroke={colors[i]} strokeWidth={2} dot={{ r: 3.5, strokeWidth: 2, fill: isDark ? '#13272c' : '#fff' }} activeDot={{ r: 5 }} connectNulls />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}
