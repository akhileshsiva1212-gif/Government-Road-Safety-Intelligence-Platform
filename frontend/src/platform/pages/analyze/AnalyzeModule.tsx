import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { SeverityBadge, StatusBadge } from '../../components/Badges'
import { ChartCard, GovAreaChart, GovBarChart, GovLineChart } from '../../components/Charts'
import { DataTable } from '../../components/DataTable'
import { ExportMenu } from '../../components/ExportMenu'
import { MapView } from '../../components/MapView'
import { SettingsPage } from '../../components/ModuleScaffold'
import { PageHeader } from '../../components/PageHeader'
import { usePolling } from '../../hooks/usePolling'
import { govApi } from '../../lib/govApi'
import { formatINR, titleCase } from '../../lib/format'

interface RiskEntry {
  entity_type: string; entity_id: string; entity_name: string; score: number
  level: string; reason: string; confidence: number; recommendation: string
  [k: string]: unknown
}
interface RiskAssessmentData { city: RiskEntry; districts: RiskEntry[]; roads: RiskEntry[] }
interface BlackSpot {
  road_id: string; road_name: string; district: string; lat: number; lng: number
  accident_count: number; open_issues: number; avg_density: number; risk_score: number; rank: number; factors: string[]
  [k: string]: unknown
}
interface Recommendation {
  id: string; rec_type: string; title: string; reasoning: string; priority: string; confidence: number
  estimated_cost: number; estimated_impact: string; category: string; status: string
  [k: string]: unknown
}
interface TrendsData {
  granularity: string
  accidents: { period: string; count: number }[]
  road_issues: { period: string; count: number }[]
  complaints: { period: string; count: number }[]
  traffic: { period: string; avg_density: number }[]
  weather_impact: { period: string; risk_index: number }[]
}

// ---------------------------------------------------------------- Gauge

/** SVG semicircle gauge for risk scores (0–100). */
function RiskGauge({ label, score, level }: { label: string; score: number; level?: string }) {
  const clamped = Math.max(0, Math.min(100, score))
  const angle = (clamped / 100) * 180
  const color = clamped >= 75 ? '#DC2626' : clamped >= 50 ? '#f97316' : clamped >= 30 ? '#F59E0B' : '#22c55e'
  const r = 54
  const cx = 70
  const cy = 70
  const rad = ((180 - angle) * Math.PI) / 180
  const x = cx + r * Math.cos(rad)
  const y = cy - r * Math.sin(rad)
  const largeArc = angle > 180 ? 1 : 0
  return (
    <div className="gov-card flex flex-col items-center px-4 pb-3 pt-4">
      <svg width="140" height="84" viewBox="0 0 140 84">
        <path d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`} fill="none" stroke="rgba(148,163,184,0.15)" strokeWidth="10" strokeLinecap="round" />
        <path d={`M ${cx - r} ${cy} A ${r} ${r} 0 ${largeArc} 1 ${x} ${y}`} fill="none" stroke={color} strokeWidth="10" strokeLinecap="round" />
        <text x={cx} y={cy - 8} textAnchor="middle" fill="#F8FAFC" fontSize="22" fontWeight="600" className="tabular-nums">{Math.round(clamped)}</text>
        <text x={cx} y={cy + 8} textAnchor="middle" fill="#64748B" fontSize="9" letterSpacing="1">/ 100</text>
      </svg>
      <div className="gov-section-title mt-1 text-center text-[9.5px]">{label}</div>
      {level && <SeverityBadge severity={level} />}
    </div>
  )
}

// ---------------------------------------------------------------- Overview: AI ANALYSIS CENTER

const ANALYZE_SECTIONS = [
  { title: 'Risk Assessment', desc: 'AI risk scores for roads, traffic, weather, infrastructure & emergencies', to: '/analyze/risk',
    icon: 'M12 2 1 21h22L12 2zm0 6.5 6.8 11H5.2L12 8.5zM11 11v4h2v-4h-2zm0 5.5v2h2v-2h-2z' },
  { title: 'Black Spot Analysis', desc: 'Accident-prone locations with history, trends & AI explanation', to: '/analyze/blackspots',
    icon: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm0 5a5 5 0 1 1 0 10 5 5 0 0 1 0-10zm0 3a2 2 0 1 0 0 4 2 2 0 0 0 0-4z' },
  { title: 'AI Predictions', desc: 'Accident, traffic, road-condition, emergency & weather forecasts', to: '/analyze/predictions',
    icon: 'M3 3v18h18v-2H5V3H3zm14.7 3.3-4.2 4.2-3-3L6 12l1.4 1.4 3.1-3.1 3 3 5.6-5.6-1.4-1.4z' },
  { title: 'Trend Analysis', desc: 'Daily, weekly, monthly & yearly operational trends', to: '/analyze/trends',
    icon: 'M4 20V10h3v10H4zm6.5 0V4h3v16h-3zM17 20v-7h3v7h-3z' },
  { title: 'AI Recommendations', desc: 'Prioritized government actions with reasoning & impact', to: '/analyze/recommendations',
    icon: 'M9 21h6v-1H9v1zm3-19a7 7 0 0 0-4 12.7c.6.5 1 1.4 1 2.3h6c0-.9.4-1.8 1-2.3A7 7 0 0 0 12 2z' },
  { title: 'Reports', desc: 'Daily, weekly, monthly & emergency reports — PDF / Excel / print', to: '/analyze/reports',
    icon: 'M6 2h9l5 5v15H6V2zm8 1.5V8h4.5L14 3.5zM8 12h8v2H8v-2zm0 4h8v2H8v-2z' },
]

export function AnalyzeOverview() {
  const navigate = useNavigate()
  const { data: risk } = usePolling<RiskAssessmentData>(() => govApi.get('/gov/analyze/risk'), 60000)
  const { data: recs } = usePolling<Recommendation[]>(() => govApi.get('/gov/analyze/recommendations'), 60000)
  const highRoads = (risk?.roads ?? []).filter((r) => r.level === 'high' || r.level === 'critical').length
  const proposed = (recs ?? []).filter((r) => r.status === 'proposed').length

  const statusFor = (title: string): { label: string; cls: string } => {
    if (title.startsWith('Risk')) return risk ? { label: `City ${risk.city.score}/100`, cls: risk.city.score >= 50 ? 'gov-badge-crit' : 'gov-badge-warn' } : { label: '—', cls: 'gov-badge-neutral' }
    if (title.startsWith('Black')) return { label: `${highRoads} High-Risk Roads`, cls: highRoads > 0 ? 'gov-badge-warn' : 'gov-badge-ok' }
    if (title.startsWith('AI Recommendations')) return { label: `${proposed} Proposed`, cls: proposed > 0 ? 'gov-badge-info' : 'gov-badge-ok' }
    return { label: 'Live', cls: 'gov-badge-ok' }
  }

  return (
    <div className="gov-page-in">
      <PageHeader
        crumbs={[{ label: 'Command Center', to: '/' }, { label: 'Analyze' }]}
        title="AI ANALYSIS CENTER"
        description="Monitor collects information — Analyze converts it into intelligence. What happened, why it happened, what the risk is and what Government should do next."
      />
      <div className="space-y-4 p-5">
        <div className="gov-stagger gov-responsive-grid grid grid-cols-5 gap-3">
          {[
            { label: 'City Risk Score', value: risk ? `${risk.city.score}` : '—', tone: 'text-red-400', sub: risk?.city.level },
            { label: 'High-Risk Roads', value: highRoads, tone: 'text-amber-400' },
            { label: 'Districts Assessed', value: risk?.districts.length ?? '—', tone: 'text-gov-text' },
            { label: 'Roads Assessed', value: risk?.roads.length ?? '—', tone: 'text-gov-text' },
            { label: 'AI Confidence', value: risk ? `${(risk.city.confidence * 100).toFixed(0)}%` : '—', tone: 'text-emerald-300' },
          ].map((s) => (
            <div key={s.label} className="gov-card px-3 py-2.5">
              <div className="gov-section-title text-[9px]">{s.label}</div>
              <div className={`mt-1 text-[19px] font-semibold tabular-nums leading-none ${s.tone}`}>{s.value}</div>
              {s.sub && <div className="mt-1 text-[10px] uppercase tracking-wide text-gov-faint">{s.sub}</div>}
            </div>
          ))}
        </div>

        <div>
          <div className="gov-section-title mb-2">Select Analysis Section</div>
          <div className="gov-stagger gov-responsive-grid grid grid-cols-3 gap-3">
            {ANALYZE_SECTIONS.map((m) => {
              const st = statusFor(m.title)
              return (
                <div
                  key={m.to}
                  role="link"
                  tabIndex={0}
                  onClick={() => navigate(m.to)}
                  onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); navigate(m.to) } }}
                  className="gov-card gov-card-hover gov-module-card flex items-start gap-4 p-5 outline-none focus-visible:ring-2 focus-visible:ring-blue-500/60"
                >
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gov-aiSoft text-emerald-300">
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d={m.icon} /></svg>
                  </span>
                  <div className="min-w-0 flex-1">
                    <h3 className="text-[15px] font-semibold text-gov-text">{m.title}</h3>
                    <p className="mt-1 text-[11.5px] leading-snug text-gov-muted">{m.desc}</p>
                    <div className="mt-2.5 flex items-center justify-between">
                      <span className={`gov-badge ${st.cls}`}>{st.label}</span>
                      <span className="flex items-center gap-1 text-[11.5px] font-medium text-blue-400">
                        Open
                        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
                      </span>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------- Risk Assessment

export function RiskAssessment() {
  const { data: risk } = usePolling<RiskAssessmentData>(() => govApi.get('/gov/analyze/risk'), 60000)
  const { data: env } = usePolling<{ road_weather_score: number; current: { weather_risk: string } | null }>(
    () => govApi.get('/gov/environment/summary'), 120000)
  const { data: stats } = usePolling<{ active_alerts: number; live_incidents: number }>(
    () => govApi.get('/gov/monitor/stats'), 60000)
  const [tab, setTab] = useState<'roads' | 'districts'>('roads')
  const rows = tab === 'roads' ? risk?.roads ?? [] : risk?.districts ?? []

  // Domain gauges — derived from live platform signals.
  const roads = risk?.roads ?? []
  const avg = (f: (r: RiskEntry) => number) => (roads.length ? roads.reduce((a, r) => a + f(r), 0) / roads.length : 0)
  const roadRisk = avg((r) => r.score)
  const trafficRisk = Math.min(100, (stats?.live_incidents ?? 0) * 12 + roadRisk * 0.5)
  const weatherRisk = env ? Math.max(0, 100 - env.road_weather_score) : 0
  const infraRisk = Math.min(100, (stats?.active_alerts ?? 0) * 4)
  const emergencyRisk = Math.min(100, (stats?.live_incidents ?? 0) * 18)
  const overallSafety = risk ? 100 - risk.city.score : 0

  return (
    <div className="gov-page-in">
      <PageHeader
        crumbs={[{ label: 'Command Center', to: '/' }, { label: 'Analyze', to: '/analyze' }, { label: 'Risk Assessment' }]}
        title="Risk Assessment"
        description="AI risk scores per domain — every score includes risk level, reasoning, confidence and a recommendation."
      />
      <div className="space-y-4 p-5">
        {/* Gauges */}
        <div className="gov-stagger gov-responsive-grid grid grid-cols-6 gap-3">
          <RiskGauge label="Road Risk" score={roadRisk} />
          <RiskGauge label="Traffic Risk" score={trafficRisk} />
          <RiskGauge label="Weather Risk" score={weatherRisk} level={env?.current?.weather_risk} />
          <RiskGauge label="Infrastructure Risk" score={infraRisk} />
          <RiskGauge label="Emergency Risk" score={emergencyRisk} />
          <RiskGauge label="Overall Safety Score" score={overallSafety} />
        </div>

        {/* City headline */}
        {risk && (
          <div className="gov-ai-panel flex items-center justify-between p-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="gov-section-title text-emerald-300">Greater Chennai — City Risk</span>
                <SeverityBadge severity={risk.city.level} />
              </div>
              <p className="mt-1 text-[12.5px] text-gov-muted">{risk.city.reason}</p>
              <p className="mt-1 text-[12.5px] text-emerald-100">{risk.city.recommendation}</p>
            </div>
            <div className="shrink-0 text-right">
              <div className="text-[34px] font-semibold tabular-nums text-red-400">{risk.city.score}</div>
              <div className="text-[10.5px] text-gov-faint">Confidence {(risk.city.confidence * 100).toFixed(0)}%</div>
            </div>
          </div>
        )}

        {/* Risk heat strip by district */}
        {risk && (
          <div className="gov-card p-4">
            <div className="gov-section-title mb-2">District Risk Heat Map</div>
            <div className="flex flex-wrap gap-1.5">
              {(risk.districts ?? []).map((d) => {
                const bg = d.score >= 75 ? 'rgba(220,38,38,0.55)' : d.score >= 50 ? 'rgba(249,115,22,0.5)' : d.score >= 30 ? 'rgba(245,158,11,0.4)' : 'rgba(34,197,94,0.35)'
                return (
                  <div key={d.entity_id} title={`${d.entity_name}: ${d.score}/100 — ${d.reason}`}
                    className="flex min-w-[110px] flex-1 flex-col rounded-md border border-gov-line px-2.5 py-2" style={{ background: bg }}>
                    <span className="truncate text-[11px] font-medium text-white">{d.entity_name}</span>
                    <span className="text-[15px] font-semibold tabular-nums text-white">{d.score}</span>
                  </div>
                )
              })}
            </div>
          </div>
        )}

        <div className="flex gap-1.5">
          {(['roads', 'districts'] as const).map((t) => (
            <button key={t} onClick={() => setTab(t)}
              className={`rounded-md px-3 py-1.5 text-[12px] font-medium ${tab === t ? 'bg-gov-accentSoft text-blue-300' : 'text-gov-muted hover:text-gov-text'}`}>
              {titleCase(t)}
            </button>
          ))}
        </div>
        <DataTable rows={rows} pageSize={10} searchKeys={['entity_name', 'reason']}
          filters={[{ key: 'level', label: 'Risk Level', options: ['low', 'medium', 'high', 'critical'].map((v) => ({ value: v, label: titleCase(v) })) }]}
          columns={[
            { key: 'entity_name', header: tab === 'roads' ? 'Road' : 'District' },
            { key: 'score', header: 'Risk Score', align: 'right', render: (r) => (
              <span className="inline-flex items-center gap-2">
                <span className="h-1.5 w-16 overflow-hidden rounded-full bg-gov-line">
                  <span className="block h-full rounded-full" style={{ width: `${r.score}%`, background: (r.score as number) >= 50 ? '#DC2626' : '#F59E0B' }} />
                </span>
                <span className="tabular-nums">{r.score}</span>
              </span>
            ) },
            { key: 'level', header: 'Level', render: (r) => <SeverityBadge severity={r.level} /> },
            { key: 'confidence', header: 'Confidence', align: 'right', render: (r) => `${((r.confidence as number) * 100).toFixed(0)}%` },
            { key: 'reason', header: 'Reason', render: (r) => <span className="text-[11.5px] text-gov-muted">{r.reason}</span> },
            { key: 'recommendation', header: 'Recommendation', render: (r) => <span className="text-[11.5px] text-emerald-200">{r.recommendation}</span> },
          ]} />
      </div>
    </div>
  )
}

// ---------------------------------------------------------------- Black Spots

export function BlackSpots() {
  const { data: spots } = usePolling<BlackSpot[]>(() => govApi.get('/gov/analyze/black-spots'), 60000)
  const [selected, setSelected] = useState<BlackSpot | null>(null)

  return (
    <div className="gov-page-in">
      <PageHeader
        crumbs={[{ label: 'Command Center', to: '/' }, { label: 'Analyze', to: '/analyze' }, { label: 'Black Spot Analysis' }]}
        title="Black Spot Analysis"
        description="High-risk roads, accident-prone areas, repeated complaints and congestion hot spots — click any location for history, trend and the AI explanation."
      />
      <div className="gov-responsive-grid grid grid-cols-2 gap-4 p-5">
        <div>
          <div className="gov-section-title mb-2">Black Spot Heat Map</div>
          <MapView height={480} markers={(spots ?? []).map((s) => ({
            id: s.road_id, lat: s.lat, lng: s.lng,
            severity: s.risk_score > 70 ? 'critical' : s.risk_score > 50 ? 'high' : 'medium',
            pulse: s.rank <= 3,
            searchText: `${s.road_name} ${s.district}`,
            popup: (
              <div>
                <b>#{s.rank} {s.road_name}</b><br />{s.district}<br />
                Risk {s.risk_score} · {s.accident_count} accidents/12m<br />
                <button className="mt-1 font-medium text-blue-400" onClick={() => setSelected(s)}>View Analysis →</button>
              </div>
            ),
          }))} />
        </div>
        <div className="gov-scroll max-h-[520px] space-y-2.5 overflow-y-auto">
          <div className="gov-section-title">Top Dangerous Roads — Risk Ranking</div>
          {(spots ?? []).map((s) => (
            <button key={s.road_id} onClick={() => setSelected(s)}
              className={`gov-card gov-card-hover block w-full p-3.5 text-left ${selected?.road_id === s.road_id ? 'border-blue-500/50' : ''}`}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <span className={`flex h-7 w-7 items-center justify-center rounded font-semibold text-white ${s.rank <= 3 ? 'bg-red-600' : 'bg-gov-raised'}`}>{s.rank}</span>
                  <div>
                    <div className="text-[13px] font-semibold text-gov-text">{s.road_name}</div>
                    <div className="text-[11px] text-gov-faint">{s.district} zone</div>
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-[18px] font-semibold tabular-nums text-red-400">{s.risk_score}</div>
                  <div className="text-[10px] text-gov-faint">risk score</div>
                </div>
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {s.factors.map((f) => <span key={f} className="gov-badge gov-badge-neutral">{f}</span>)}
              </div>
            </button>
          ))}
        </div>

        {/* Location analysis panel */}
        {selected && (
          <div className="gov-ai-panel col-span-2 p-4">
            <div className="flex items-center justify-between">
              <div className="text-[14.5px] font-semibold text-gov-text">
                #{selected.rank} {selected.road_name} — {selected.district}
              </div>
              <button className="text-gov-faint hover:text-gov-text" onClick={() => setSelected(null)}>✕</button>
            </div>
            <div className="gov-responsive-grid mt-3 grid grid-cols-4 gap-3">
              <div className="rounded-md border border-gov-line bg-gov-surface p-3">
                <div className="gov-section-title">Historical Issues</div>
                <p className="mt-1 text-[12.5px] text-gov-muted">
                  {selected.accident_count} accidents in 12 months · {selected.open_issues} unresolved issues on this corridor.
                </p>
              </div>
              <div className="rounded-md border border-gov-line bg-gov-surface p-3">
                <div className="gov-section-title">Risk Trend</div>
                <p className="mt-1 text-[12.5px] text-gov-muted">
                  Average traffic density {selected.avg_density}% — {selected.avg_density > 60 ? 'sustained congestion keeps collision exposure high.' : 'moderate exposure; risk driven by road condition.'}
                </p>
              </div>
              <div className="rounded-md border border-emerald-500/25 bg-gov-aiSoft p-3">
                <div className="gov-section-title text-emerald-300">AI Explanation</div>
                <p className="mt-1 text-[12.5px] text-emerald-100">
                  Ranked #{selected.rank} because: {selected.factors.join(', ')}. Combined risk score {selected.risk_score}/100.
                </p>
              </div>
              <div className="rounded-md border border-blue-500/25 bg-blue-500/10 p-3">
                <div className="gov-section-title text-blue-300">Government Recommendation</div>
                <p className="mt-1 text-[12.5px] text-blue-100">
                  {selected.risk_score > 70
                    ? 'Immediate safety audit, enforcement deployment and priority repair of open issues.'
                    : 'Schedule corrective maintenance and increase patrol frequency during peak hours.'}
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

// ---------------------------------------------------------------- AI Predictions (new)

/** Deterministic forward projection of a recent series (least-squares trend +
 *  seasonal wobble) — clearly labeled prototype forecasting. */
function project(series: { period: string; value: number }[], days: number): { period: string; value: number; forecast?: number }[] {
  if (series.length < 3) return series.map((s) => ({ ...s }))
  const n = series.length
  const xs = series.map((_, i) => i)
  const ys = series.map((s) => s.value)
  const xm = xs.reduce((a, b) => a + b, 0) / n
  const ym = ys.reduce((a, b) => a + b, 0) / n
  const slope = xs.reduce((a, x, i) => a + (x - xm) * (ys[i] - ym), 0) / Math.max(1e-9, xs.reduce((a, x) => a + (x - xm) ** 2, 0))
  const out: { period: string; value: number; forecast?: number }[] = series.map((s) => ({ period: s.period, value: s.value }))
  const last = ys[n - 1]
  for (let i = 1; i <= days; i++) {
    const wobble = Math.sin((n + i) * 1.7) * Math.abs(ym) * 0.06
    out.push({ period: `+${i}d`, value: NaN as unknown as number, forecast: Math.max(0, Math.round((last + slope * i + wobble) * 10) / 10) })
  }
  // Anchor the forecast line to the last actual point for continuity.
  out[n - 1] = { ...out[n - 1], forecast: last }
  return out
}

export function AiPredictions() {
  const { data: t } = usePolling<TrendsData>(() => govApi.get('/gov/analyze/trends?granularity=daily'), 120000)

  const preds = useMemo(() => {
    if (!t) return null
    return {
      accidents: project(t.accidents.map((r) => ({ period: r.period, value: r.count })), 7),
      traffic: project(t.traffic.map((r) => ({ period: r.period, value: r.avg_density })), 7),
      roadIssues: project(t.road_issues.map((r) => ({ period: r.period, value: r.count })), 7),
      weather: project(t.weather_impact.map((r) => ({ period: r.period, value: r.risk_index })), 7),
      complaints: project(t.complaints.map((r) => ({ period: r.period, value: r.count })), 7),
    }
  }, [t])

  const charts: Array<{ title: string; sub: string; data: { period: string; value: number; forecast?: number }[] | undefined; color: string }> = [
    { title: 'Accident Prediction', sub: '7-day accident forecast — where enforcement should focus', data: preds?.accidents, color: '#DC2626' },
    { title: 'Traffic Prediction', sub: 'Density forecast — expected congestion pressure', data: preds?.traffic, color: '#F5A623' },
    { title: 'Road Condition Prediction', sub: 'New issue forecast — expected deterioration', data: preds?.roadIssues, color: '#f97316' },
    { title: 'Emergency Prediction', sub: 'Complaint/incident load forecast — department readiness', data: preds?.complaints, color: '#F59E0B' },
    { title: 'Weather Impact Prediction', sub: 'Weather risk index forecast — flood & visibility planning', data: preds?.weather, color: '#22d3ee' },
  ]

  return (
    <div className="gov-page-in">
      <PageHeader
        crumbs={[{ label: 'Command Center', to: '/' }, { label: 'Analyze', to: '/analyze' }, { label: 'AI Predictions' }]}
        title="AI Predictions"
        description="Trend-based forecasts over live platform data. Solid line = observed; dashed teal = AI projection (prototype forecasting model)."
      />
      <div className="gov-responsive-grid grid grid-cols-2 gap-4 p-5">
        {charts.map((c) => (
          <ChartCard key={c.title} title={c.title} sub={c.sub}>
            <GovLineChart
              data={(c.data ?? []).map((d) => ({ period: d.period, Observed: Number.isNaN(d.value) ? undefined : d.value, Forecast: d.forecast }))}
              xKey="period"
              series={[
                { key: 'Observed', label: 'Observed', color: c.color },
                { key: 'Forecast', label: 'AI Forecast', color: '#34D399' },
              ]}
            />
          </ChartCard>
        ))}
        <div className="gov-ai-panel p-4">
          <div className="gov-section-title text-emerald-300">How predictions work</div>
          <p className="mt-2 text-[12.5px] leading-relaxed text-gov-muted">
            Each forecast fits a least-squares trend over the observed daily series and projects seven days
            forward with seasonal adjustment. In production, these slots are replaced by the trained
            prediction models — the interface, thresholds and alerting remain identical.
          </p>
          <div className="mt-3 flex gap-2">
            <span className="gov-badge gov-badge-ai">Prototype Model</span>
            <span className="gov-badge gov-badge-warn">Production Model — Future Integration</span>
          </div>
        </div>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------- Trends

export function TrendAnalysis() {
  const [gran, setGran] = useState('daily')
  const { data: t } = usePolling<TrendsData>(() => govApi.get(`/gov/analyze/trends?granularity=${gran}`), 120000)
  return (
    <div className="gov-page-in">
      <PageHeader
        crumbs={[{ label: 'Command Center', to: '/' }, { label: 'Analyze', to: '/analyze' }, { label: 'Trend Analysis' }]}
        title="Trend Analysis"
        description="Accidents, road issues, complaints, traffic and weather impact over time."
        actions={
          <div className="flex gap-1.5">
            {['daily', 'weekly', 'monthly', 'yearly'].map((g) => (
              <button key={g} onClick={() => setGran(g === 'yearly' ? 'monthly' : g)}
                className={`rounded-md px-3 py-1.5 text-[12px] font-medium ${gran === g || (g === 'yearly' && gran === 'monthly') ? 'bg-gov-accentSoft text-blue-300' : 'text-gov-muted hover:text-gov-text'}`}>
                {titleCase(g)}
              </button>
            ))}
          </div>
        } />
      <div className="gov-responsive-grid grid grid-cols-2 gap-4 p-5">
        <ChartCard title="Accidents" sub={`${titleCase(gran)} accident counts`}>
          <GovBarChart data={t?.accidents ?? []} xKey="period" series={[{ key: 'count', label: 'Accidents', color: '#DC2626' }]} />
        </ChartCard>
        <ChartCard title="Road Issues Detected" sub="New issues registered">
          <GovAreaChart data={t?.road_issues ?? []} xKey="period" series={[{ key: 'count', label: 'Issues', color: '#f97316' }]} />
        </ChartCard>
        <ChartCard title="Complaints" sub="Complaints received">
          <GovLineChart data={t?.complaints ?? []} xKey="period" series={[{ key: 'count', label: 'Complaints', color: '#F59E0B' }]} />
        </ChartCard>
        <ChartCard title="Traffic Density" sub="Average density %">
          <GovLineChart data={t?.traffic ?? []} xKey="period" series={[{ key: 'avg_density', label: 'Density %' }]} />
        </ChartCard>
        <ChartCard title="Weather Impact Index" sub="Weather-attributed road risk">
          <GovAreaChart data={t?.weather_impact ?? []} xKey="period" series={[{ key: 'risk_index', label: 'Risk Index', color: '#22d3ee' }]} />
        </ChartCard>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------- Recommendations

const REC_DEPARTMENT: Record<string, string> = {
  repair: 'Public Works Department (PWD)',
  lighting: 'Greater Chennai Corporation (GCC)',
  signal: 'Traffic Police',
  patrol: 'Traffic Police',
  cctv: 'Smart City Department',
  closure: 'Road Transport Department',
}

export function AiRecommendations() {
  const { data: recs, refresh } = usePolling<Recommendation[]>(() => govApi.get('/gov/analyze/recommendations'), 60000)
  async function decide(id: string, decision: string) {
    await govApi.post(`/gov/analyze/recommendations/${id}/decide?decision=${decision}`)
    refresh()
  }
  return (
    <div className="gov-page-in">
      <PageHeader
        crumbs={[{ label: 'Command Center', to: '/' }, { label: 'Analyze', to: '/analyze' }, { label: 'AI Recommendations' }]}
        title="AI Recommendations"
        description="Every recommendation includes priority, reason, confidence, expected impact and the responsible department — approve or decline directly."
      />
      <div className="gov-responsive-grid grid grid-cols-2 gap-4 p-5">
        {(recs ?? []).map((r) => (
          <div key={r.id} className="gov-card gov-card-hover p-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <SeverityBadge severity={r.priority} />
                  <span className="gov-badge gov-badge-neutral">{titleCase(r.category)}</span>
                  <StatusBadge status={r.status} />
                </div>
                <h3 className="mt-2 text-[14px] font-semibold text-gov-text">{r.title}</h3>
              </div>
              <div className="shrink-0 text-right">
                <div className="text-[15px] font-semibold tabular-nums text-gov-text">{formatINR(r.estimated_cost)}</div>
                <div className="text-[10px] text-gov-faint">est. cost · {(r.confidence * 100).toFixed(0)}% conf.</div>
              </div>
            </div>
            <p className="mt-2 text-[12px] leading-relaxed text-gov-muted"><span className="text-gov-faint">Reason: </span>{r.reasoning}</p>
            <p className="mt-1.5 text-[12px] text-emerald-300">{r.estimated_impact}</p>
            <p className="mt-1.5 text-[11.5px] text-gov-faint">
              Responsible: <span className="text-gov-muted">{REC_DEPARTMENT[r.rec_type] ?? 'Public Works Department (PWD)'}</span>
            </p>
            {r.status === 'proposed' && (
              <div className="mt-3 flex gap-2">
                <button onClick={() => decide(r.id, 'approved')} className="gov-btn gov-btn-primary px-3 py-1 text-[12px]">Approve</button>
                <button onClick={() => decide(r.id, 'declined')} className="gov-btn gov-btn-ghost px-3 py-1 text-[12px]">Decline</button>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}

// ---------------------------------------------------------------- Reports + Settings

interface DistrictComparison {
  district: string; open_issues: number; incidents_30d: number; complaints_open: number
  avg_safety_score: number; risk_level: string
  [k: string]: unknown
}

export function SmartReports() {
  const { data: districts } = usePolling<DistrictComparison[]>(() => govApi.get('/gov/analyze/district-comparison'), 120000)
  const { data: spots } = usePolling<BlackSpot[]>(() => govApi.get('/gov/analyze/black-spots'), 120000)
  const { data: risk } = usePolling<RiskAssessmentData>(() => govApi.get('/gov/analyze/risk'), 120000)

  const specs = [
    { name: 'Daily Report', desc: 'Today’s risk posture, issues and district status.', build: () => ({
      title: 'Daily Road Safety Report', subtitle: 'Analyze Module — Greater Chennai', filename: 'daily-safety-report',
      summary: [
        { label: 'City risk', value: String(risk?.city.score ?? '—') },
        { label: 'High-risk roads', value: String((risk?.roads ?? []).filter((r) => r.level === 'high' || r.level === 'critical').length) },
      ],
      tables: [{ title: 'District Status', columns: ['District', 'Avg Safety', 'Open Issues', 'Incidents (30d)', 'Open Complaints', 'Risk'],
        rows: (districts ?? []).map((d) => [d.district, d.avg_safety_score, d.open_issues, d.incidents_30d, d.complaints_open, d.risk_level]) }],
    }) },
    { name: 'Weekly Report', desc: 'District comparison across all 15 zones.', build: () => ({
      title: 'Weekly District Road Safety Report', subtitle: 'Analyze Module — Greater Chennai', filename: 'weekly-district-report',
      tables: [{ title: 'District Comparison', columns: ['District', 'Avg Safety', 'Open Issues', 'Incidents (30d)', 'Open Complaints', 'Risk'],
        rows: (districts ?? []).map((d) => [d.district, d.avg_safety_score, d.open_issues, d.incidents_30d, d.complaints_open, d.risk_level]) }],
    }) },
    { name: 'Monthly Report', desc: 'Ranked black spots with contributing factors.', build: () => ({
      title: 'Monthly Black Spot Intelligence Report', subtitle: 'Analyze Module — Greater Chennai', filename: 'monthly-black-spot-report',
      tables: [{ title: 'Ranked Black Spots', columns: ['Rank', 'Road', 'District', 'Risk Score', 'Accidents (12m)', 'Open Issues'],
        rows: (spots ?? []).map((s) => [s.rank, s.road_name, s.district, s.risk_score, s.accident_count, s.open_issues]) }],
    }) },
    { name: 'Emergency Report', desc: 'Corridors at critical risk needing intervention.', build: () => ({
      title: 'Emergency Risk Report', subtitle: 'Analyze Module — Greater Chennai', filename: 'emergency-risk-report',
      tables: [{ title: 'Critical & High Risk Roads', columns: ['Road', 'Risk Score', 'Level', 'Reason', 'Recommendation'],
        rows: (risk?.roads ?? []).filter((r) => r.level === 'high' || r.level === 'critical').map((r) => [r.entity_name, r.score, r.level, r.reason, r.recommendation]) }],
    }) },
    { name: 'Road Condition Report', desc: 'Every assessed road with score and reasoning.', build: () => ({
      title: 'Road Condition Report', subtitle: 'Analyze Module — Greater Chennai', filename: 'road-condition-report',
      tables: [{ title: 'Road Risk Register', columns: ['Road', 'Score', 'Level', 'Confidence', 'Recommendation'],
        rows: (risk?.roads ?? []).map((r) => [r.entity_name, r.score, r.level, `${(r.confidence * 100).toFixed(0)}%`, r.recommendation]) }],
    }) },
  ]

  return (
    <div className="gov-page-in">
      <PageHeader
        crumbs={[{ label: 'Command Center', to: '/' }, { label: 'Analyze', to: '/analyze' }, { label: 'Reports' }]}
        title="Reports"
        description="Generated from live platform data — export as PDF or Excel, print or download."
      />
      <div className="space-y-4 p-5">
        <div className="gov-stagger gov-responsive-grid grid grid-cols-3 gap-4">
          {specs.map((s) => (
            <div key={s.name} className="gov-card gov-card-hover p-4">
              <div className="text-[14px] font-semibold text-gov-text">{s.name}</div>
              <p className="mt-1 text-[11.5px] text-gov-muted">{s.desc}</p>
              <div className="mt-3"><ExportMenu buildSpec={s.build} /></div>
            </div>
          ))}
        </div>
        <div>
          <div className="gov-section-title mb-2">District Comparison</div>
          <DataTable rows={districts ?? []} pageSize={15} searchKeys={['district']}
            columns={[
              { key: 'district', header: 'District' },
              { key: 'avg_safety_score', header: 'Avg Safety', align: 'right' },
              { key: 'open_issues', header: 'Open Issues', align: 'right' },
              { key: 'incidents_30d', header: 'Incidents 30d', align: 'right' },
              { key: 'complaints_open', header: 'Open Complaints', align: 'right' },
              { key: 'risk_level', header: 'Risk', render: (r) => <SeverityBadge severity={r.risk_level} /> },
            ]} />
        </div>
      </div>
    </div>
  )
}

export function AnalyzeSettings() {
  return (
    <SettingsPage module="Analyze" groups={[
      { title: 'Risk Formula', fields: [
        { key: 'w_health', label: 'Road Health Weight (%)', type: 'number', default: 40 },
        { key: 'w_traffic', label: 'Traffic Weight (%)', type: 'number', default: 35 },
        { key: 'w_infra', label: 'Infrastructure Weight (%)', type: 'number', default: 25 },
      ]},
      { title: 'Thresholds & Reports', fields: [
        { key: 'pred_threshold', label: 'Prediction Threshold (%)', type: 'number', default: 65 },
        { key: 'conf_threshold', label: 'Confidence Threshold (%)', type: 'number', default: 80 },
        { key: 'heatmap_radius', label: 'Heat Map Radius', type: 'select', options: ['Small', 'Medium', 'Large'], default: 'Medium' },
        { key: 'report_freq', label: 'Report Frequency', type: 'select', options: ['Daily', 'Weekly', 'Monthly'], default: 'Weekly' },
      ]},
    ]} />
  )
}
