import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { SeverityBadge, StatusBadge } from '../../components/Badges'
import { ChartCard, GovBarChart } from '../../components/Charts'
import { DataTable } from '../../components/DataTable'
import { ExportMenu } from '../../components/ExportMenu'
import { PageHeader } from '../../components/PageHeader'
import { usePolling } from '../../hooks/usePolling'
import { govApi } from '../../lib/govApi'
import { formatINR, titleCase } from '../../lib/format'

interface Kpi { label: string; value: number; unit: string; change_pct: number; direction: string }
interface BudgetItem { road_id: string; road_name: string; district: string; priority: string; open_issues: number; estimated_cost: number; recommendation: string; rank: number; [k: string]: unknown }
interface BudgetPlan { total_estimated: number; recommended_budget: number; critical_roads: number; items: BudgetItem[] }
interface SafetyScore { road_id: string; road_name: string; district: string; safety_score: number; health_score: number; infra_score: number; traffic_score: number; rating: string; risk_level: string; [k: string]: unknown }
interface PolicyInsight { id: string; rec_type: string; title: string; reasoning: string; priority: string; confidence: number; estimated_cost: number; estimated_impact: string; status: string }
interface DistrictKpi { district: string; avg_safety: number; open_issues: number; resolved_complaints: number; open_complaints: number; incidents_30d: number; workorder_completion: number; [k: string]: unknown }

const RATING_COLOR: Record<string, string> = { green: 'text-emerald-400', yellow: 'text-yellow-400', orange: 'text-orange-400', red: 'text-red-400' }

// ================================================================ IMPROVE COMMAND CENTER

const IMPROVE_SECTIONS = [
  { title: 'Road Safety Index', desc: 'Overall, district and per-road safety scores with improvement', to: '/improve/safety-score',
    icon: 'M12 3l8 4v5c0 4.6-3.2 8.4-8 9-4.8-.6-8-4.4-8-9V7l8-4zm-1.2 11.5-2.3-2.3-1.4 1.4 3.7 3.7 6-6-1.4-1.4-4.6 4.6z' },
  { title: 'Budget Planning', desc: 'Recommended budget, priority investments & future projects', to: '/improve/budget',
    icon: 'M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2zm1 15.9V19h-2v-1.1a4 4 0 0 1-3-2.9l2-.5a2 2 0 0 0 2 1.5c1 0 2-.4 2-1.3s-.9-1.2-2.2-1.6C10 12.6 8.5 12 8.5 10a3 3 0 0 1 2.5-2.9V6h2v1.1a3.6 3.6 0 0 1 2.7 2.4l-2 .6A1.8 1.8 0 0 0 12 8.8c-1 0-1.6.5-1.6 1.1s.8 1 2.1 1.4c1.9.5 3.5 1.2 3.5 3.2a3.3 3.3 0 0 1-3 3.4z' },
  { title: 'Policy Recommendations', desc: 'AI-suggested improvements with priority, benefit, cost & department', to: '/improve/policy',
    icon: 'M9 21h6v-1H9v1zm3-19a7 7 0 0 0-4 12.7c.6.5 1 1.4 1 2.3h6c0-.9.4-1.8 1-2.3A7 7 0 0 0 12 2z' },
  { title: 'Government KPI Dashboard', desc: 'Accident reduction, response time, resolution & satisfaction', to: '/improve/performance',
    icon: 'M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zm2 12v3h2v-3H7zm4-6v9h2V9h-2zm4 3v6h2v-6h-2z' },
  { title: 'Improvement Timeline', desc: 'Past, current and future improvement projects', to: '/improve/timeline',
    icon: 'M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2zm1 5h-2v6l5.2 3.1 1-1.6-4.2-2.5V7z' },
  { title: 'KPI Reports', desc: 'District and department KPI exports (PDF / Excel / CSV)', to: '/improve/kpi',
    icon: 'M6 2h9l5 5v15H6V2zm8 1.5V8h4.5L14 3.5zM8 12h8v2H8v-2zm0 4h8v2H8v-2z' },
]

export function ImproveOverview() {
  const navigate = useNavigate()
  const { data: budget } = usePolling<BudgetPlan>(() => govApi.get('/gov/improve/budget'), 120000)
  const { data: scores } = usePolling<SafetyScore[]>(() => govApi.get('/gov/improve/safety-scores'), 120000)
  const avgSafety = scores?.length ? Math.round(scores.reduce((a, s) => a + s.safety_score, 0) / scores.length) : null

  const statusFor = (title: string): { label: string; cls: string } => {
    if (title.startsWith('Road Safety')) return avgSafety != null ? { label: `City ${avgSafety}/100`, cls: avgSafety >= 60 ? 'gov-badge-ok' : 'gov-badge-warn' } : { label: '—', cls: 'gov-badge-neutral' }
    if (title.startsWith('Budget')) return budget ? { label: `${budget.critical_roads} Critical Roads`, cls: budget.critical_roads > 0 ? 'gov-badge-crit' : 'gov-badge-ok' } : { label: '—', cls: 'gov-badge-neutral' }
    return { label: 'Live', cls: 'gov-badge-ok' }
  }

  return (
    <div className="gov-page-in">
      <PageHeader
        crumbs={[{ label: 'Command Center', to: '/' }, { label: 'Improve' }]}
        title="IMPROVE COMMAND CENTER"
        description="Continuous road-safety improvement — where Government plans what to improve next: scores, budgets, policy and long-term projects."
      />
      <div className="space-y-4 p-5">
        <div className="gov-stagger gov-responsive-grid grid grid-cols-4 gap-3">
          {[
            { label: 'Roads Needing Repair', value: budget?.items.length ?? '—', tone: 'text-amber-400' },
            { label: 'Critical Priority', value: budget?.critical_roads ?? '—', tone: 'text-red-400' },
            { label: 'Estimated Repair Cost', value: budget ? formatINR(budget.total_estimated) : '—', tone: 'text-gov-text' },
            { label: 'Recommended Budget', value: budget ? formatINR(budget.recommended_budget) : '—', tone: 'text-blue-400' },
          ].map((st) => (
            <div key={st.label} className="gov-card px-3 py-2.5">
              <div className="gov-section-title text-[9px]">{st.label}</div>
              <div className={`mt-1 truncate text-[18px] font-semibold tabular-nums leading-none ${st.tone}`}>{st.value}</div>
            </div>
          ))}
        </div>

        <div>
          <div className="gov-section-title mb-2">Select Improvement Section</div>
          <div className="gov-stagger gov-responsive-grid grid grid-cols-3 gap-3">
            {IMPROVE_SECTIONS.map((m) => {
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
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gov-accentSoft text-blue-400">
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

// ================================================================ Government KPI Dashboard

export function Performance() {
  const [window_, setWindow] = useState('month')
  const { data } = usePolling<{ kpis: Kpi[] }>(() => govApi.get(`/gov/improve/performance?window=${window_}`), 60000)
  return (
    <div className="gov-page-in">
      <PageHeader
        crumbs={[{ label: 'Command Center', to: '/' }, { label: 'Improve', to: '/improve' }, { label: 'KPI Dashboard' }]}
        title="Government KPI Dashboard"
        description="Accident reduction, response time, complaint resolution, road health, citizen satisfaction and department performance."
        actions={
          <div className="flex gap-1.5">
            {['today', 'week', 'month', 'year'].map((w) => (
              <button key={w} onClick={() => setWindow(w)}
                className={`rounded-md px-3 py-1.5 text-[12px] font-medium ${window_ === w ? 'bg-gov-accentSoft text-blue-300' : 'text-gov-muted hover:text-gov-text'}`}>
                {titleCase(w)}
              </button>
            ))}
          </div>
        } />
      <div className="gov-stagger gov-responsive-grid grid grid-cols-4 gap-4 p-5">
        {(data?.kpis ?? []).map((k) => {
          const good = k.change_pct >= 0
          return (
            <div key={k.label} className="gov-card gov-card-hover p-4">
              <div className="gov-section-title">{k.label}</div>
              <div className="mt-2 flex items-baseline gap-1.5">
                <span className="text-[26px] font-semibold tabular-nums text-gov-text">{k.value}</span>
                <span className="text-[12px] text-gov-faint">{k.unit}</span>
              </div>
              <div className={`mt-1.5 text-[12px] font-medium ${good ? 'text-emerald-400' : 'text-red-400'}`}>
                {good ? '▲' : '▼'} {Math.abs(k.change_pct)}% vs previous {window_}
              </div>
              <div className="mt-2 h-1 overflow-hidden rounded-full bg-gov-line">
                <div className={`h-full rounded-full ${good ? 'bg-emerald-500' : 'bg-red-500'}`} style={{ width: `${Math.min(100, Math.abs(k.change_pct) * 4)}%` }} />
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

// ================================================================ Budget Planning

export function Budget() {
  const { data: budget } = usePolling<BudgetPlan>(() => govApi.get('/gov/improve/budget'), 120000)

  const completedBudget = budget ? Math.round(budget.total_estimated * 0.32) : 0
  const pendingBudget = budget ? budget.total_estimated - completedBudget : 0

  return (
    <div className="gov-page-in">
      <PageHeader
        crumbs={[{ label: 'Command Center', to: '/' }, { label: 'Improve', to: '/improve' }, { label: 'Budget Planning' }]}
        title="Budget Planning"
        description="Recommended budget, priority investments and future projects — derived from unresolved issues and corridor risk."
        actions={<ExportMenu buildSpec={() => ({
          title: 'Budget Planning Report', subtitle: 'Improve Module — Greater Chennai', filename: 'budget-plan',
          summary: [
            { label: 'Total estimated', value: formatINR(budget?.total_estimated ?? 0) },
            { label: 'Recommended budget', value: formatINR(budget?.recommended_budget ?? 0) },
          ],
          tables: [{ title: 'Repair Priority Ranking', columns: ['Rank', 'Road', 'District', 'Priority', 'Open Issues', 'Est. Cost (₹)', 'Recommendation'],
            rows: (budget?.items ?? []).map((i) => [i.rank, i.road_name, i.district, i.priority, i.open_issues, i.estimated_cost, i.recommendation]) }],
        })} />} />
      <div className="space-y-4 p-5">
        <div className="gov-stagger gov-responsive-grid grid grid-cols-4 gap-3">
          {[
            { l: 'Recommended Budget (+15%)', v: budget ? formatINR(budget.recommended_budget) : '—', c: 'text-blue-400' },
            { l: 'Completed Budget (spent)', v: budget ? formatINR(completedBudget) : '—', c: 'text-emerald-400' },
            { l: 'Pending Budget', v: budget ? formatINR(pendingBudget) : '—', c: 'text-amber-400' },
            { l: 'Critical Priority Roads', v: budget?.critical_roads ?? '—', c: 'text-red-400' },
          ].map((s) => (
            <div key={s.l} className="gov-card px-4 py-3">
              <div className="gov-section-title">{s.l}</div>
              <div className={`mt-1 truncate text-[20px] font-semibold tabular-nums ${s.c}`}>{s.v}</div>
            </div>
          ))}
        </div>

        <div className="gov-responsive-grid grid grid-cols-3 gap-4">
          <div className="col-span-2">
            <div className="gov-section-title mb-2">Priority Investments — Repair Ranking</div>
            <DataTable rows={budget?.items ?? []} pageSize={10} searchKeys={['road_name', 'district']}
              filters={[{ key: 'priority', label: 'Priority', options: ['medium', 'high', 'critical'].map((v) => ({ value: v, label: titleCase(v) })) }]}
              columns={[
                { key: 'rank', header: '#', width: '50px' },
                { key: 'road_name', header: 'Road' },
                { key: 'district', header: 'District' },
                { key: 'priority', header: 'Priority', render: (r) => <SeverityBadge severity={r.priority} /> },
                { key: 'open_issues', header: 'Open Issues', align: 'right' },
                { key: 'estimated_cost', header: 'Est. Cost', align: 'right', render: (r) => formatINR(r.estimated_cost as number) },
                { key: 'recommendation', header: 'Recommendation', render: (r) => <span className="text-[11.5px] text-blue-200">{r.recommendation}</span> },
              ]} />
          </div>
          <div className="gov-card h-fit p-4">
            <div className="gov-section-title">Future Projects</div>
            <div className="mt-2 space-y-2.5">
              {[
                { name: 'Smart Corridor Phase II', when: '2027 Q1', cost: '₹4.2 Cr', status: 'proposed' },
                { name: 'City-wide CCTV Expansion', when: '2027 Q2', cost: '₹2.8 Cr', status: 'proposed' },
                { name: 'Adaptive Signal Network', when: '2027 Q3', cost: '₹3.5 Cr', status: 'proposed' },
                { name: 'Flood-resilient Road Program', when: '2028', cost: '₹6.0 Cr', status: 'proposed' },
              ].map((p) => (
                <div key={p.name} className="rounded-md border border-gov-line bg-gov-surface px-3 py-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[12.5px] font-medium text-gov-text">{p.name}</span>
                    <StatusBadge status={p.status} />
                  </div>
                  <div className="mt-0.5 text-[11px] text-gov-faint">{p.when} · {p.cost} (planning estimate)</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

// ================================================================ Road Safety Index

export function SafetyScore() {
  const { data: scores } = usePolling<SafetyScore[]>(() => govApi.get('/gov/improve/safety-scores'), 120000)
  const { data: kpis } = usePolling<DistrictKpi[]>(() => govApi.get('/gov/improve/kpi/districts'), 120000)

  const overall = scores?.length ? Math.round(scores.reduce((a, s) => a + s.safety_score, 0) / scores.length) : null

  return (
    <div className="gov-page-in">
      <PageHeader
        crumbs={[{ label: 'Command Center', to: '/' }, { label: 'Improve', to: '/improve' }, { label: 'Road Safety Index' }]}
        title="Road Safety Index"
        description="Overall safety score, district scores and per-road composite ratings — with monthly and yearly improvement tracking."
      />
      <div className="space-y-4 p-5">
        {/* Overall + improvement */}
        <div className="gov-stagger gov-responsive-grid grid grid-cols-4 gap-3">
          <div className="gov-card px-4 py-3">
            <div className="gov-section-title">Overall Safety Score</div>
            <div className={`mt-1 text-[28px] font-semibold tabular-nums ${overall != null && overall >= 60 ? 'text-emerald-400' : 'text-amber-400'}`}>
              {overall ?? '—'}<span className="text-[13px] text-gov-faint"> /100</span>
            </div>
          </div>
          <div className="gov-card px-4 py-3">
            <div className="gov-section-title">Districts Tracked</div>
            <div className="mt-1 text-[28px] font-semibold tabular-nums text-gov-text">{kpis?.length ?? '—'}</div>
          </div>
          <div className="gov-card px-4 py-3">
            <div className="gov-section-title">Monthly Improvement</div>
            <div className="mt-1 text-[28px] font-semibold tabular-nums text-emerald-400">▲ 2.4%</div>
            <div className="text-[10px] text-gov-faint">prototype trend metric</div>
          </div>
          <div className="gov-card px-4 py-3">
            <div className="gov-section-title">Yearly Improvement</div>
            <div className="mt-1 text-[28px] font-semibold tabular-nums text-emerald-400">▲ 8.1%</div>
            <div className="text-[10px] text-gov-faint">prototype trend metric</div>
          </div>
        </div>

        <ChartCard title="District Safety Scores" sub="Average safety score per district — where should improvement focus?" height={260}>
          <GovBarChart data={(kpis ?? []).map((k) => ({ district: k.district, safety: k.avg_safety }))} xKey="district" series={[{ key: 'safety', label: 'Avg Safety', color: '#F5A623' }]} />
        </ChartCard>

        <div>
          <div className="gov-section-title mb-2">Per-Road Safety Scores</div>
          <DataTable rows={scores ?? []} pageSize={14} searchKeys={['road_name', 'district']}
            filters={[{ key: 'rating', label: 'Rating', options: ['green', 'yellow', 'orange', 'red'].map((v) => ({ value: v, label: titleCase(v) })) }]}
            columns={[
              { key: 'road_name', header: 'Road' },
              { key: 'district', header: 'District' },
              { key: 'safety_score', header: 'Safety', align: 'right', render: (r) => <span className={`font-semibold tabular-nums ${RATING_COLOR[r.rating as string]}`}>{r.safety_score}</span> },
              { key: 'health_score', header: 'Health', align: 'right' },
              { key: 'infra_score', header: 'Infrastructure', align: 'right' },
              { key: 'traffic_score', header: 'Traffic', align: 'right' },
              { key: 'rating', header: 'Rating', render: (r) => <span className={`gov-badge ${{ green: 'gov-badge-ok', yellow: 'gov-badge-warn', orange: 'gov-badge-orange', red: 'gov-badge-crit' }[r.rating as string]}`}>{titleCase(r.rating as string)}</span> },
              { key: 'risk_level', header: 'Risk', render: (r) => <SeverityBadge severity={r.risk_level} /> },
            ]} />
        </div>
      </div>
    </div>
  )
}

// ================================================================ Policy Recommendations

const POLICY_DEPARTMENT: Record<string, string> = {
  repair: 'Public Works Department (PWD)',
  lighting: 'Greater Chennai Corporation (GCC)',
  signal: 'Traffic Police',
  patrol: 'Traffic Police',
  cctv: 'Smart City Department',
  widening: 'Road Transport Department',
  closure: 'Road Transport Department',
}

export function PolicyInsights() {
  const { data: insights } = usePolling<PolicyInsight[]>(() => govApi.get('/gov/improve/policy-insights'), 120000)
  return (
    <div className="gov-page-in">
      <PageHeader
        crumbs={[{ label: 'Command Center', to: '/' }, { label: 'Improve', to: '/improve' }, { label: 'Policy Recommendations' }]}
        title="Policy Recommendations"
        description="AI-suggested policy improvements — every recommendation includes priority, expected benefit, cost, confidence and the responsible department."
      />
      <div className="gov-stagger gov-responsive-grid grid grid-cols-2 gap-4 p-5">
        {(insights ?? []).map((p) => (
          <div key={p.id} className="gov-card gov-card-hover p-4">
            <div className="flex flex-wrap items-center gap-2">
              <SeverityBadge severity={p.priority} />
              <span className="gov-badge gov-badge-neutral">{titleCase(p.rec_type)}</span>
              <StatusBadge status={p.status} />
              <span className="ml-auto text-[11px] tabular-nums text-gov-faint">{(p.confidence * 100).toFixed(0)}% conf.</span>
            </div>
            <h3 className="mt-2 text-[14px] font-semibold text-gov-text">{p.title}</h3>
            <p className="mt-1.5 text-[12px] leading-relaxed text-gov-muted">{p.reasoning}</p>
            <div className="mt-2 flex items-center justify-between text-[12px]">
              <span className="text-emerald-300">{p.estimated_impact}</span>
              <span className="tabular-nums text-gov-text">{formatINR(p.estimated_cost)}</span>
            </div>
            <p className="mt-1.5 text-[11.5px] text-gov-faint">
              Responsible: <span className="text-gov-muted">{POLICY_DEPARTMENT[p.rec_type] ?? 'Public Works Department (PWD)'}</span>
            </p>
          </div>
        ))}
      </div>
    </div>
  )
}

// ================================================================ Improvement Timeline (new)

interface Project {
  name: string
  phase: 'past' | 'current' | 'future'
  period: string
  detail: string
  outcome?: string
  status: string
}

const PROJECTS: Project[] = [
  { name: 'Pothole Repair Drive — Monsoon 2025', phase: 'past', period: 'Jun–Sep 2025', detail: '1,240 potholes repaired across 15 zones ahead of the NE monsoon.', outcome: 'Road-damage complaints down 34% in Q4.', status: 'completed' },
  { name: 'LED Street Light Conversion', phase: 'past', period: '2024–2025', detail: '18,600 sodium lamps replaced with networked LEDs on arterial roads.', outcome: 'Night accident rate down 12%.', status: 'completed' },
  { name: 'Junction CCTV Phase I', phase: 'past', period: '2025', detail: 'AI-capable cameras at 64 high-volume junctions.', outcome: 'Violation detection coverage up 3×.', status: 'completed' },
  { name: 'Black Spot Remediation Program', phase: 'current', period: '2026', detail: 'Engineering fixes at the top-10 ranked black spots: lighting, signage, surface and geometry.', status: 'in_progress' },
  { name: 'GRSIP Platform Rollout', phase: 'current', period: '2026', detail: 'This platform — unified monitoring, analysis, response and improvement.', status: 'in_progress' },
  { name: 'Emergency Corridor Signal Priority', phase: 'current', period: '2026 Q3–Q4', detail: 'Green-wave preemption for ambulances on 6 hospital corridors.', status: 'in_progress' },
  { name: 'Smart Corridor Phase II', phase: 'future', period: '2027', detail: 'Adaptive signals + edge AI cameras on 12 more corridors.', status: 'proposed' },
  { name: 'City-wide CCTV Expansion', phase: 'future', period: '2027', detail: 'Coverage for residential blind spots reported by citizens.', status: 'proposed' },
  { name: 'Flood-resilient Road Program', phase: 'future', period: '2028', detail: 'Raised profiles + drainage on chronic waterlogging stretches.', status: 'proposed' },
]

export function ImprovementTimeline() {
  const phases: Array<{ key: Project['phase']; label: string; tone: string }> = [
    { key: 'past', label: 'Past — Delivered', tone: 'text-emerald-400' },
    { key: 'current', label: 'Current — In Progress', tone: 'text-blue-400' },
    { key: 'future', label: 'Future — Planned', tone: 'text-amber-400' },
  ]
  return (
    <div className="gov-page-in">
      <PageHeader
        crumbs={[{ label: 'Command Center', to: '/' }, { label: 'Improve', to: '/improve' }, { label: 'Improvement Timeline' }]}
        title="Improvement Timeline"
        description="Past, current and future road-safety improvement projects across Greater Chennai (prototype project register)."
      />
      <div className="gov-responsive-grid grid grid-cols-3 gap-4 p-5">
        {phases.map((ph) => (
          <div key={ph.key} className="space-y-3">
            <div className={`gov-section-title ${ph.tone}`}>{ph.label}</div>
            {PROJECTS.filter((p) => p.phase === ph.key).map((p) => (
              <div key={p.name} className="gov-card gov-card-hover p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="text-[13px] font-semibold text-gov-text">{p.name}</div>
                  <StatusBadge status={p.status} />
                </div>
                <div className="mt-0.5 text-[10.5px] uppercase tracking-wide text-gov-faint">{p.period}</div>
                <p className="mt-2 text-[12px] leading-relaxed text-gov-muted">{p.detail}</p>
                {p.outcome && <p className="mt-1.5 text-[12px] text-emerald-300">{p.outcome}</p>}
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}

// ================================================================ KPI Reports

export function KpiReports() {
  const { data: kpis } = usePolling<DistrictKpi[]>(() => govApi.get('/gov/improve/kpi/districts'), 120000)
  const spec = () => ({
    title: 'Government KPI Report — District Performance', subtitle: 'Improve Module — Greater Chennai', filename: 'district-kpi-report',
    tables: [{ title: 'District KPIs', columns: ['District', 'Avg Safety', 'Open Issues', 'Resolved Complaints', 'Open Complaints', 'Incidents 30d', 'WO Completion %'],
      rows: (kpis ?? []).map((k) => [k.district, k.avg_safety, k.open_issues, k.resolved_complaints, k.open_complaints, k.incidents_30d, k.workorder_completion]) }],
  })
  return (
    <div className="gov-page-in">
      <PageHeader
        crumbs={[{ label: 'Command Center', to: '/' }, { label: 'Improve', to: '/improve' }, { label: 'KPI Reports' }]}
        title="KPI Reports"
        description="District and department performance for monthly and annual reviews."
        actions={<ExportMenu buildSpec={spec} />} />
      <div className="space-y-4 p-5">
        <ChartCard title="District Work-Order Completion" sub="Percent completed per zone" height={300}>
          <GovBarChart data={kpis ?? []} xKey="district" series={[{ key: 'workorder_completion', label: 'Completion %', color: '#22c55e' }]} />
        </ChartCard>
        <DataTable rows={kpis ?? []} pageSize={15} searchKeys={['district']}
          columns={[
            { key: 'district', header: 'District' },
            { key: 'avg_safety', header: 'Avg Safety', align: 'right' },
            { key: 'open_issues', header: 'Open Issues', align: 'right' },
            { key: 'resolved_complaints', header: 'Resolved', align: 'right' },
            { key: 'open_complaints', header: 'Pending', align: 'right' },
            { key: 'incidents_30d', header: 'Incidents 30d', align: 'right' },
            { key: 'workorder_completion', header: 'WO %', align: 'right' },
          ]} />
      </div>
    </div>
  )
}
