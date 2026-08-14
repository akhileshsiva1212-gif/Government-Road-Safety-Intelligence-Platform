import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

/** Shared palette for all platform charts (no candy colors). */
export const CHART_COLORS = ['#F5A623', '#22d3ee', '#34d399', '#a78bfa', '#f97316', '#ef4444', '#8b98ab', '#f472b6']

const TOOLTIP_STYLE = {
  backgroundColor: '#131318',
  border: '1px solid rgba(161,161,170,0.25)',
  borderRadius: 8,
  fontSize: 12,
  color: '#FAFAF7',
}

/** Titled chart panel wrapper. */
export function ChartCard({
  title,
  sub,
  height = 260,
  children,
  actions,
}: {
  title: string
  sub?: string
  height?: number
  children: React.ReactElement
  actions?: React.ReactNode
}) {
  return (
    <div className="gov-card gov-chart p-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="text-[13.5px] font-semibold text-gov-text">{title}</h3>
          {sub && <p className="mt-0.5 text-[11.5px] text-gov-muted">{sub}</p>}
        </div>
        {actions}
      </div>
      <div className="mt-3" style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          {children}
        </ResponsiveContainer>
      </div>
    </div>
  )
}

interface SeriesDef {
  key: string
  label?: string
  color?: string
}

export function GovLineChart({ data, xKey, series }: { data: unknown[]; xKey: string; series: SeriesDef[] }) {
  return (
    <LineChart data={data as object[]}>
      <CartesianGrid strokeDasharray="3 3" vertical={false} />
      <XAxis dataKey={xKey} tickLine={false} axisLine={false} minTickGap={24} />
      <YAxis tickLine={false} axisLine={false} width={36} />
      <Tooltip contentStyle={TOOLTIP_STYLE} />
      {series.length > 1 && <Legend wrapperStyle={{ fontSize: 11 }} />}
      {series.map((s, i) => (
        <Line
          key={s.key}
          type="monotone"
          dataKey={s.key}
          name={s.label ?? s.key}
          stroke={s.color ?? CHART_COLORS[i % CHART_COLORS.length]}
          strokeWidth={2}
          dot={false}
          isAnimationActive={false}
        />
      ))}
    </LineChart>
  )
}

export function GovAreaChart({ data, xKey, series }: { data: unknown[]; xKey: string; series: SeriesDef[] }) {
  return (
    <AreaChart data={data as object[]}>
      <defs>
        {series.map((s, i) => {
          const color = s.color ?? CHART_COLORS[i % CHART_COLORS.length]
          return (
            <linearGradient key={s.key} id={`grad-${s.key}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={0.35} />
              <stop offset="100%" stopColor={color} stopOpacity={0.02} />
            </linearGradient>
          )
        })}
      </defs>
      <CartesianGrid strokeDasharray="3 3" vertical={false} />
      <XAxis dataKey={xKey} tickLine={false} axisLine={false} minTickGap={24} />
      <YAxis tickLine={false} axisLine={false} width={36} />
      <Tooltip contentStyle={TOOLTIP_STYLE} />
      {series.length > 1 && <Legend wrapperStyle={{ fontSize: 11 }} />}
      {series.map((s, i) => {
        const color = s.color ?? CHART_COLORS[i % CHART_COLORS.length]
        return (
          <Area
            key={s.key}
            type="monotone"
            dataKey={s.key}
            name={s.label ?? s.key}
            stroke={color}
            strokeWidth={2}
            fill={`url(#grad-${s.key})`}
            isAnimationActive={false}
          />
        )
      })}
    </AreaChart>
  )
}

export function GovBarChart({
  data,
  xKey,
  series,
  colorByIndex = false,
}: {
  data: unknown[]
  xKey: string
  series: SeriesDef[]
  /** Give each bar its own palette color (single-series categorical charts). */
  colorByIndex?: boolean
}) {
  return (
    <BarChart data={data as object[]}>
      <CartesianGrid strokeDasharray="3 3" vertical={false} />
      <XAxis dataKey={xKey} tickLine={false} axisLine={false} interval={0} angle={0} minTickGap={4} />
      <YAxis tickLine={false} axisLine={false} width={36} />
      <Tooltip contentStyle={TOOLTIP_STYLE} cursor={{ fill: 'rgba(161,161,170,0.06)' }} />
      {series.length > 1 && <Legend wrapperStyle={{ fontSize: 11 }} />}
      {series.map((s, i) => (
        <Bar
          key={s.key}
          dataKey={s.key}
          name={s.label ?? s.key}
          fill={s.color ?? CHART_COLORS[i % CHART_COLORS.length]}
          radius={[3, 3, 0, 0]}
          isAnimationActive={false}
        >
          {colorByIndex &&
            (data as object[]).map((_, j) => <Cell key={j} fill={CHART_COLORS[j % CHART_COLORS.length]} />)}
        </Bar>
      ))}
    </BarChart>
  )
}

export function GovPieChart({
  data,
  nameKey,
  valueKey,
}: {
  data: unknown[]
  nameKey: string
  valueKey: string
}) {
  return (
    <PieChart>
      <Tooltip contentStyle={TOOLTIP_STYLE} />
      <Legend wrapperStyle={{ fontSize: 11 }} />
      <Pie
        data={data as object[]}
        dataKey={valueKey}
        nameKey={nameKey}
        innerRadius="52%"
        outerRadius="78%"
        paddingAngle={2}
        isAnimationActive={false}
        stroke="rgba(10,14,19,0.9)"
      >
        {(data as object[]).map((_, i) => (
          <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
        ))}
      </Pie>
    </PieChart>
  )
}
