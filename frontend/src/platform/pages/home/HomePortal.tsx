import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../../auth/AuthContext'
import { SeverityBadge } from '../../components/Badges'
import { MapView, CHENNAI_CENTER } from '../../components/MapView'
import { usePolling } from '../../hooks/usePolling'
import { govApi } from '../../lib/govApi'
import { titleCase } from '../../lib/format'

interface HomeData {
  stats: {
    total_roads: number; live_cameras: number; active_alerts: number; emergency_cases: number
    road_health_score: number; traffic_density: number; resolved_today: number; pending_complaints: number
  }
  critical_alerts: { kind: string; title: string; detail: string; severity: string; link: string }[]
  recent_activities: { at: string; label: string; detail: string; category: string }[]
  high_risk_roads: { name: string; safety_score: number; risk_level: string }[]
}
interface EnvSummary {
  current: { temperature_c: number; condition: string; weather_risk: string } | null
  visibility_index: number; road_weather_score: number; flood_alert: boolean; advisory: string
}
interface RiskEntry { score: number; level: string; reason: string; recommendation: string; confidence: number }
interface RiskAssessmentData { city: RiskEntry; roads: (RiskEntry & { entity_name: string })[] }
interface Recommendation {
  id: string; title: string; reasoning: string; priority: string; confidence: number
  estimated_impact: string; category: string; status: string
}

const MODULE_CARDS = [
  { to:'/prevent',  label:'Prevent',  desc:'Accident Prevention',    detail:'In-vehicle driver & road intelligence',        icon:'M12 3l8 4v5c0 4.6-3.2 8.4-8 9-4.8-.6-8-4.4-8-9V7l8-4z',                            color:'from-blue-600/25 to-blue-900/10',  ring:'rgba(59,130,246,0.55)' },
  { to:'/monitor',  label:'Monitor',  desc:'Live Road Intelligence',  detail:'Cameras, detection & GIS visibility',          icon:'M12 5c5 0 9 4 10 7-1 3-5 7-10 7S3 15 2 12c1-3 5-7 10-7zm0 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8z', color:'from-cyan-600/25 to-cyan-900/10',  ring:'rgba(34,211,238,0.55)' },
  { to:'/analyze',  label:'Analyze',  desc:'AI Decision Engine',      detail:'Risk, black spots & recommendations',          icon:'M12 3a9 9 0 1 0 9 9h-9V3z M14 2v8h8a8 8 0 0 0-8-8z',                                color:'from-violet-600/25 to-violet-900/10', ring:'rgba(139,92,246,0.55)' },
  { to:'/respond',  label:'Respond',  desc:'Emergency Operations',    detail:'Dispatch, complaints & work orders',           icon:'M12 2 3 14h7l-1 8 9-12h-7l1-8z',                                                   color:'from-red-600/25 to-red-900/10',    ring:'rgba(220,38,38,0.55)' },
  { to:'/manage',   label:'Manage',   desc:'Government Operations',   detail:'Departments, fleet, assets & access',         icon:'M3 21V8l7-5 7 5v13h-4v-6H7v6H3z M17 21h4v-9l-4-3v12z',                            color:'from-amber-600/25 to-amber-900/10',ring:'rgba(245,158,11,0.55)' },
  { to:'/improve',  label:'Improve',  desc:'Continuous Improvement',  detail:'Budgets, policy & safety scoring',            icon:'M3 17l6-6 4 4 8-8v5h2V3h-9v2h5l-6 6-4-4-8 8 2 2z',                               color:'from-emerald-600/25 to-emerald-900/10', ring:'rgba(52,211,153,0.55)' },
]

const ICON_COLORS = ['text-blue-400','text-cyan-400','text-violet-400','text-red-400','text-amber-400','text-emerald-400']

function greeting(d: Date) {
  const h = d.getHours()
  return h < 12 ? 'Good Morning' : h < 17 ? 'Good Afternoon' : 'Good Evening'
}

export function HomePortal() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [now, setNow] = useState(new Date())
  const { data }    = usePolling<HomeData>(() => govApi.get('/gov/home'), 20000)
  const { data: env }  = usePolling<EnvSummary>(() => govApi.get('/gov/environment/summary'), 60000)
  const { data: risk } = usePolling<RiskAssessmentData>(() => govApi.get('/gov/analyze/risk'), 60000)
  const { data: recs } = usePolling<Recommendation[]>(() => govApi.get('/gov/analyze/recommendations'), 60000)

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(t)
  }, [])

  const s = data?.stats
  const proposed  = (recs ?? []).filter((r) => r.status === 'proposed')
  const topRec    = proposed[0] ?? (recs ?? [])[0] ?? null

  const actionQueue = [
    ...(data?.critical_alerts ?? []).slice(0,2).map((a) => ({
      title: a.title, sub: a.detail, dept: a.kind, severity: a.severity, link: a.link, eta: 'Immediate',
    })),
    ...proposed.slice(0,4).map((r) => ({
      title: r.title, sub: r.reasoning, dept: titleCase(r.category), severity: r.priority,
      link: '/analyze/recommendations', eta: r.estimated_impact,
    })),
  ].slice(0,5)

  const safetyStatus =
    !risk ? { label:'Loading…', tone:'text-gov-faint', crit:false }
    : risk.city.level==='critical' ? { label:'CRITICAL — IMMEDIATE ACTION', tone:'text-red-400', crit:true }
    : risk.city.level==='high'     ? { label:'HIGH RISK — Monitor Closely',  tone:'text-orange-400', crit:false }
    : risk.city.level==='medium'   ? { label:'Under Watch',                  tone:'text-amber-400', crit:false }
    : { label:'Stable Operations', tone:'text-emerald-400', crit:false }

  const emergencyStatus = s
    ? s.emergency_cases>0 ? { label:`${s.emergency_cases} ACTIVE`, tone:'text-red-400', crit:true }
                           : { label:'All Clear', tone:'text-emerald-400', crit:false }
    : { label:'—', tone:'text-gov-faint', crit:false }

  const weatherStatus = env?.current
    ? (env.current.weather_risk==='high'||env.flood_alert
        ? { label: env.flood_alert?'FLOOD ALERT':'High Impact', tone:'text-red-400', crit:true }
        : env.current.weather_risk==='medium' ? { label:'Moderate Impact', tone:'text-amber-400', crit:false }
        : { label:'Nominal', tone:'text-emerald-400', crit:false })
    : { label:'—', tone:'text-gov-faint', crit:false }

  const riskMarkers = (data?.high_risk_roads ?? []).slice(0,8).map((r, i) => ({
    id:`risk-${i}`,
    lat: CHENNAI_CENTER[0] + (((i*17+5)%20)-10)*0.012,
    lng: CHENNAI_CENTER[1] + (((i*13+3)%20)-10)*0.012,
    severity: r.risk_level,
    searchText: r.name,
    popup: <div><b>{r.name}</b><br/>Safety: {r.safety_score}/100 · {titleCase(r.risk_level)}</div>,
  }))

  const statusCards = [
    { label:'ROAD SAFETY',    value: safetyStatus.label,    tone: safetyStatus.tone,    crit: safetyStatus.crit },
    { label:'EMERGENCY OPS',  value: emergencyStatus.label, tone: emergencyStatus.tone, crit: emergencyStatus.crit },
    { label:'WEATHER IMPACT', value: weatherStatus.label,   tone: weatherStatus.tone,   crit: weatherStatus.crit },
    { label:'SYSTEM HEALTH',  value:'OPERATIONAL',          tone:'text-emerald-400',    crit: false },
  ]

  return (
    <div className="gov-page-in space-y-5 p-6">

      {/* ═══════════ GOVERNMENT BRIEFING HERO ═══════════ */}
      <div className="gov-card gov-scanline relative overflow-hidden">
        <div className="gov-hero-grid opacity-60" />
        <div className="relative px-8 py-7">
          <div className="flex flex-wrap items-start justify-between gap-6">
            {/* Left — greeting + brief */}
            <div className="min-w-0 flex-1">
              <div className="gov-section-title mb-1">Command Center Briefing</div>
              <h1 className="text-[42px] font-black leading-none tracking-tight text-gov-text">
                {greeting(now)}, {user?.full_name?.split(' ')[0] ?? 'Officer'}
              </h1>
              <div className="mt-2.5 flex flex-wrap items-center gap-x-5 gap-y-1 text-[13px]">
                <span className="text-gov-faint">Officer: <span className="font-semibold text-gov-text">{user?.full_name}</span></span>
                <span className="text-gov-faint">Dept: <span className="font-semibold text-gov-text">{user?.department}</span></span>
                <span className="text-gov-faint">Role: <span className="font-semibold text-gov-text">{user?.designation}</span></span>
                <span className="text-gov-faint">Shift: <span className="font-semibold text-gov-text">{now.toLocaleTimeString('en-IN',{hour:'2-digit',minute:'2-digit'})}</span></span>
              </div>

              {/* AI Brief */}
              <div className="mt-5 max-w-3xl space-y-2.5">
                <div className="flex items-center gap-3">
                  <span className="gov-badge gov-badge-ai text-[10px]">AI EXECUTIVE BRIEF</span>
                  <div className="h-px flex-1 bg-gradient-to-r from-emerald-400/40 to-transparent"/>
                </div>
                <div className="space-y-1.5 text-[13.5px] leading-relaxed text-gov-muted">
                  <p><span className="font-bold text-emerald-300">Today's Situation: </span>
                    {risk ? <>Chennai road network risk is <span className="font-semibold text-gov-text">{risk.city.score}/100 ({titleCase(risk.city.level)})</span>. {risk.city.reason}</> : 'Aggregating live intelligence…'}</p>
                  <p><span className="font-bold text-emerald-300">Emergency Status: </span>
                    {s ? (s.emergency_cases>0 ? <><span className="font-semibold text-red-400">{s.emergency_cases} active emergency operations</span> require immediate attention. {s.active_alerts>0&&<><span className="font-semibold text-amber-400">{s.active_alerts} road incidents</span> across monitored corridors.</>}</> : <span className="font-semibold text-emerald-400">No active emergencies.</span>) : '—'}</p>
                  <p><span className="font-bold text-emerald-300">Weather Impact: </span>
                    {env?.current ? <>{titleCase(env.current.condition)}, {env.current.temperature_c.toFixed(0)}°C. {env.advisory}</> : 'Fetching live Chennai weather…'}</p>
                  <p><span className="font-bold text-emerald-300">Highest Priority: </span>
                    {topRec ? <>{topRec.title} — <em className="text-gov-faint">{topRec.estimated_impact}</em></> : data?.high_risk_roads?.[0] ? <>{data.high_risk_roads[0].name} requires attention</> : '—'}</p>
                  <p><span className="font-bold text-emerald-300">AI Recommendation: </span>
                    {risk ? risk.city.recommendation : 'Compiling recommendations…'}</p>
                </div>
              </div>
            </div>

            {/* Right — live status cluster */}
            <div className="grid shrink-0 grid-cols-2 gap-3">
              {statusCards.map((c) => (
                <div key={c.label} className="relative min-w-[170px] overflow-hidden rounded-xl border border-gov-line bg-gov-surface p-4">
                  {c.crit && <div className="absolute inset-0 animate-pulse bg-gradient-to-br from-red-500/12 to-transparent"/>}
                  <div className="relative">
                    <div className="text-[9px] font-bold uppercase tracking-widest text-gov-faint">{c.label}</div>
                    <div className={`mt-2 text-[15px] font-bold leading-snug ${c.tone}`}>{c.value}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* ═══════════ OPERATIONAL MODULES — premium 3D tiles (immediately after briefing) ═══════════ */}
      <div>
        <div className="mb-3 flex items-end justify-between">
          <div>
            <h2 className="text-[20px] font-bold text-gov-text">Government Operational Modules</h2>
            <p className="mt-0.5 text-[12px] text-gov-faint">Select a module to open its operational interface</p>
          </div>
          <div className="flex items-center gap-1.5 text-[11px] text-gov-faint">
            <div className="gov-dot gov-dot-live bg-emerald-400"/>
            <span>All Systems Operational</span>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
          {MODULE_CARDS.map((m, i) => (
            <Link key={m.to} to={m.to}
              className="gov-card gov-card-hover group relative flex flex-col overflow-hidden p-5"
              style={{animationDelay:`${i*50}ms`}}>
              <div className={`absolute inset-0 bg-gradient-to-br ${m.color} opacity-0 transition-opacity group-hover:opacity-100`}/>
              <div className="absolute inset-0 rounded-[0.875rem] opacity-0 transition-opacity group-hover:opacity-100"
                   style={{boxShadow:`inset 0 0 0 1.5px ${m.ring}`}}/>
              <div className="relative">
                <div className="flex items-start justify-between">
                  <div className="flex h-14 w-14 items-center justify-center rounded-xl transition-transform group-hover:scale-110 group-hover:-translate-y-0.5"
                       style={{background:`linear-gradient(145deg, ${m.ring.replace('0.55','0.25')}, ${m.ring.replace('0.55','0.08')})`,
                               boxShadow:`0 4px 14px ${m.ring.replace('0.55','0.35')}, inset 0 1px 0 rgba(255,255,255,0.12), inset 0 -2px 0 rgba(0,0,0,0.3)`}}>
                    <svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor" aria-hidden className={ICON_COLORS[i]}>
                      <path d={m.icon}/>
                    </svg>
                  </div>
                  <div className="gov-dot gov-dot-live bg-emerald-400"/>
                </div>
                <h3 className="mt-4 text-[17px] font-black text-gov-text">{m.label}</h3>
                <div className={`mt-0.5 text-[12px] font-semibold ${ICON_COLORS[i]}`}>{m.desc}</div>
                <p className="mt-1.5 text-[11px] leading-snug text-gov-muted">{m.detail}</p>
                <div className="mt-3 flex items-center gap-1.5 text-[11px] font-semibold opacity-0 transition-opacity group-hover:opacity-100"
                     style={{color: m.ring.replace('rgba(','').replace(', 0.55)','')}}>
                  Open Module
                  <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                    <path d="M5 12h14M13 6l6 6-6 6"/>
                  </svg>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>

      {/* ═══════════ LIVE METRICS STRIP ═══════════ */}
      <div className="grid grid-cols-4 gap-3 lg:grid-cols-8">
        {[
          { label:'Roads Monitored',   value: s?`${s.total_roads}`:    '—', tone:'text-blue-400' },
          { label:'Cameras Online',    value: s?`${s.live_cameras}`:   '—', tone:'text-emerald-400' },
          { label:'Active Incidents',  value: s?.active_alerts??       '—', tone:'text-amber-400' },
          { label:'Emergency Ops',     value: s?.emergency_cases??     '—', tone:'text-red-400' },
          { label:'Road Safety Index', value: s?`${s.road_health_score}/100`:'—', tone:'text-blue-300' },
          { label:'Traffic Density',   value: s?`${s.traffic_density}%`:'—', tone:'text-cyan-400' },
          { label:'Resolved Today',    value: s?.resolved_today??      '—', tone:'text-emerald-400' },
          { label:'Pending Complaints',value: s?.pending_complaints??  '—', tone:'text-orange-400' },
        ].map((st) => (
          <div key={st.label} className="gov-card px-3.5 py-3">
            <div className="gov-section-title text-[8.5px]">{st.label}</div>
            <div className={`mt-1.5 truncate text-[22px] font-black tabular-nums leading-none ${st.tone}`}>{st.value}</div>
          </div>
        ))}
      </div>

      {/* ═══════════ PRIORITY ACTION CENTER ═══════════ */}
      <div className="gov-card p-6">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-[20px] font-bold text-gov-text">Priority Action Center</h2>
            <p className="mt-0.5 text-[12px] text-gov-faint">Highest-priority government tasks requiring immediate officer attention</p>
          </div>
          <span className="gov-badge gov-badge-warn">{actionQueue.length} PRIORITY TASKS</span>
        </div>
        <div className="space-y-2.5">
          {actionQueue.map((a, i) => (
            <button key={i} onClick={() => navigate(a.link)}
              className="group relative block w-full overflow-hidden rounded-xl border border-gov-line bg-gov-surface p-4 text-left transition-all hover:border-blue-500/50 hover:bg-gov-raised hover:shadow-lg">
              <div className="absolute left-0 top-0 h-full w-1 bg-gradient-to-b from-blue-400/60 via-blue-400/80 to-blue-400/60 opacity-0 transition-opacity group-hover:opacity-100"/>
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <SeverityBadge severity={a.severity}/>
                    <span className="text-[14px] font-bold text-gov-text">{a.title}</span>
                  </div>
                  <p className="mt-1.5 text-[12px] leading-relaxed text-gov-muted line-clamp-2">{a.sub}</p>
                  <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-gov-faint">
                    <span>Dept: <span className="text-gov-muted">{a.dept}</span></span>
                    <span>·</span>
                    <span>ETA: <span className="text-gov-muted">{a.eta}</span></span>
                  </div>
                </div>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
                  className="shrink-0 text-blue-400 opacity-0 transition-opacity group-hover:opacity-100 mt-1">
                  <path d="M5 12h14M13 6l6 6-6 6"/>
                </svg>
              </div>
            </button>
          ))}
          {data && actionQueue.length===0 && (
            <div className="rounded-xl border border-gov-line bg-gov-surface px-4 py-8 text-center">
              <div className="text-[14px] font-bold text-emerald-400">All Priority Queues Clear</div>
              <p className="mt-1 text-[12px] text-gov-faint">No immediate actions pending</p>
            </div>
          )}
        </div>
      </div>

      {/* ═══════════ CITY OVERVIEW + AI SUMMARY ═══════════ */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* GIS Map */}
        <div className="gov-card overflow-hidden p-5">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h3 className="text-[16px] font-bold text-gov-text">Greater Chennai — Live Network</h3>
              <p className="mt-0.5 text-[11px] text-gov-faint">Click to open Monitor module</p>
            </div>
            <span className="gov-badge gov-badge-info">{s?.live_cameras??0} Cameras Online</span>
          </div>
          <div role="button" tabIndex={0}
            onClick={() => navigate('/monitor')}
            onKeyDown={(e) => e.key==='Enter' && navigate('/monitor')}
            className="gov-map block w-full cursor-pointer rounded-xl overflow-hidden">
            <MapView height={300} markers={riskMarkers}/>
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <div className="flex items-center gap-3">
              {[['bg-emerald-400','Low'],['bg-amber-400','Medium'],['bg-red-400','High/Critical']].map(([bg,lb])=>(
                <span key={lb} className="flex items-center gap-1.5 text-gov-faint">
                  <div className={`h-2.5 w-2.5 rounded-full ${bg}`}/>{lb}
                </span>
              ))}
            </div>
            <span className="text-gov-faint">{s?.total_roads??0} Roads Monitored</span>
          </div>
        </div>

        {/* AI Decision Summary */}
        <div className="space-y-3">
          <div className="gov-ai-panel p-5">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-[16px] font-bold text-emerald-300">AI Decision Summary</h3>
              <span className="gov-badge gov-badge-ai">LIVE</span>
            </div>
            <div className="space-y-2.5 text-[13px] leading-relaxed text-gov-muted">
              {[
                {label:'Highest Risk Area',   value: data?.high_risk_roads?.[0] ? `${data.high_risk_roads[0].name} — Score ${data.high_risk_roads[0].safety_score}/100 (${titleCase(data.high_risk_roads[0].risk_level)})` : 'Analyzing…'},
                {label:'Traffic Situation',   value: s ? `${s.traffic_density}% avg density. ${s.traffic_density>70?'Heavy congestion.':s.traffic_density>50?'Moderate flow.':'Free-flowing.'}` : '—'},
                {label:'Road Health',         value: s ? `City-wide score ${s.road_health_score}/100. ${s.active_alerts>10?'Multiple maintenance issues detected.':'Network in acceptable condition.'}` : '—'},
                {label:'Weather Effect',      value: env ? `Road weather score ${env.road_weather_score}/100. ${env.flood_alert?'FLOOD RISK active.':'Conditions manageable.'}` : '—'},
                {label:'AI Recommendation',   value: topRec ? topRec.title : risk?.city.recommendation ?? 'Generating…'},
                {label:'Next Priority',       value: actionQueue[0] ? `${actionQueue[0].title} (${actionQueue[0].dept})` : 'No pending actions'},
              ].map((row) => (
                <div key={row.label}>
                  <span className="font-bold text-emerald-300">{row.label}: </span>
                  {row.value}
                </div>
              ))}
            </div>
          </div>

          <div className="gov-card p-5">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-[14px] font-bold text-gov-text">High Risk Roads</h3>
              <Link to="/analyze/blackspots" className="text-[11px] font-semibold text-blue-400 hover:text-blue-300">View All →</Link>
            </div>
            <div className="space-y-2">
              {(data?.high_risk_roads??[]).slice(0,5).map((r,i)=>(
                <Link key={i} to="/analyze/blackspots"
                  className="flex items-center justify-between rounded-lg border border-gov-line bg-gov-surface px-3 py-2 transition-all hover:border-blue-500/40 hover:bg-gov-raised">
                  <span className="truncate text-[13px] text-gov-muted">{r.name}</span>
                  <div className="flex shrink-0 items-center gap-2.5">
                    <span className="tabular-nums text-[11.5px] text-gov-faint">{r.safety_score}/100</span>
                    <SeverityBadge severity={r.risk_level}/>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
