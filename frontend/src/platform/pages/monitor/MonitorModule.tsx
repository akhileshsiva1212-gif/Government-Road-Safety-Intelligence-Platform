import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { SeverityBadge, StatusBadge } from '../../components/Badges'
import { ChartCard, GovAreaChart, GovBarChart, GovLineChart, GovPieChart } from '../../components/Charts'
import { DataTable } from '../../components/DataTable'
import { ExportMenu } from '../../components/ExportMenu'
import { IssueDrawer, type RoadIssue } from '../../components/IssueDrawer'
import { MapView } from '../../components/MapView'
import { MonitorCamera } from '../../components/MonitorCamera'
import { SettingsPage } from '../../components/ModuleScaffold'
import { PageHeader } from '../../components/PageHeader'
import { usePolling } from '../../hooks/usePolling'
import { govApi, type Camera, type Road } from '../../lib/govApi'
import { formatDateTime, titleCase } from '../../lib/format'

interface MonitorStats {
  roads_monitored: number; cameras_connected: number; cameras_total: number; active_alerts: number
  high_risk_roads: number; avg_traffic_density: number; weather_alerts: number; live_incidents: number
}
interface TrafficSnap {
  id: string; road_id: string; recorded_at: string; vehicle_count: number; density_pct: number
  avg_speed_kph: number; congestion_level: string; violations: number
  [k: string]: unknown
}

function useRoads() {
  const { data } = usePolling<Road[]>(() => govApi.get('/gov/roads'), 60000)
  const byId: Record<string, Road> = {}
  for (const r of data ?? []) byId[r.id] = r
  return { roads: data ?? [], byId }
}

/** Issue markers with search text + popup — shared by all monitoring maps. */
function issueMarkers(issues: RoadIssue[], byId: Record<string, Road>, onOpen: (i: RoadIssue) => void) {
  return issues.filter((i) => i.status !== 'resolved').map((i) => ({
    id: i.id, lat: i.lat, lng: i.lng, severity: i.severity,
    searchText: `${byId[i.road_id]?.name ?? ''} ${titleCase(i.issue_type)}`,
    popup: (
      <div>
        <div className="font-semibold">{titleCase(i.issue_type)}</div>
        <div>{byId[i.road_id]?.name ?? ''}</div>
        <div>Severity: {i.severity} · {(i.confidence * 100).toFixed(0)}%</div>
        <div>{formatDateTime(i.detected_at)}</div>
        <button className="mt-1.5 font-medium text-blue-400" onClick={() => onOpen(i)}>Open Details →</button>
      </div>
    ),
  }))
}

/** Camera network markers (live registry from gov_core). */
function useCameraMarkers() {
  const { data: cameras } = usePolling<Camera[]>(() => govApi.get('/gov/cameras'), 120000)
  return useMemo(() => (cameras ?? []).map((c) => ({
    id: `cam-${c.id}`, lat: c.lat, lng: c.lng, camera: true,
    color: c.status === 'online' ? '#F5A623' : '#64748b',
    searchText: `${c.name} ${c.code}`,
    popup: <div><b>{c.code}</b> {c.name}<br />{titleCase(c.status)} · {c.resolution}</div>,
  })), [cameras])
}

/** Shared severity/status filter definitions for issue tables. */
const ISSUE_FILTERS = [
  { key: 'severity', label: 'Severity', options: ['low', 'medium', 'high', 'critical'].map((v) => ({ value: v, label: titleCase(v) })) },
  { key: 'status', label: 'Status', options: ['open', 'verified', 'in_repair', 'resolved'].map((v) => ({ value: v, label: titleCase(v) })) },
]

/** Standard issue-table columns (Part-2 spec: ID / type / road / location / severity / confidence / time / status / action). */
function issueColumns(byId: Record<string, Road>, onOpen: (i: RoadIssue) => void) {
  return [
    { key: 'id', header: 'Issue ID', width: '90px', render: (r: RoadIssue) => <span className="font-mono text-[11px]">{r.id.slice(0, 8).toUpperCase()}</span> },
    { key: 'issue_type', header: 'Issue Type', render: (r: RoadIssue) => titleCase(r.issue_type) },
    { key: 'road_id', header: 'Road', render: (r: RoadIssue) => byId[r.road_id]?.name ?? '—' },
    { key: 'lat', header: 'Location', render: (r: RoadIssue) => <span className="tabular-nums text-[11px] text-gov-faint">{r.lat.toFixed(3)}, {r.lng.toFixed(3)}</span> },
    { key: 'severity', header: 'Severity', render: (r: RoadIssue) => <SeverityBadge severity={r.severity} /> },
    { key: 'confidence', header: 'Confidence', align: 'right' as const, render: (r: RoadIssue) => `${(r.confidence * 100).toFixed(0)}%` },
    { key: 'detected_at', header: 'Detected', render: (r: RoadIssue) => formatDateTime(r.detected_at) },
    { key: 'status', header: 'Status', render: (r: RoadIssue) => <StatusBadge status={r.status} /> },
    { key: '_action', header: '', sortable: false, render: (r: RoadIssue) => (
      <button className="text-[11.5px] font-medium text-blue-400 hover:text-blue-300" onClick={(e) => { e.stopPropagation(); onOpen(r) }}>
        Details →
      </button>
    ) },
  ]
}

// ================================================================ Monitor Home

const MONITOR_SOURCES = [
  { title: 'Road Monitoring', desc: 'Potholes, cracks, blockages & surface condition', to: '/monitor/road',
    icon: 'M4 20 10 4h4l6 16h-4l-1.2-3.6H9.2L8 20H4zm6.4-7h3.2L12 8.4 10.4 13z' },
  { title: 'Traffic Monitoring', desc: 'Live density, congestion, speed & violations', to: '/monitor/traffic',
    icon: 'M12 2a3 3 0 0 1 3 3h2v3h-2v2h2v3h-2v2h2v3h-2a3 3 0 0 1-6 0H7v-3h2v-2H7v-3h2V8H7V5h2a3 3 0 0 1 3-3z' },
  { title: 'Infrastructure Monitoring', desc: 'Signals, signs, street lights & guard rails', to: '/monitor/infrastructure',
    icon: 'M3 21V8l7-5 7 5v13h-4v-6H7v6H3zM17 21h4v-9l-4-3v12z' },
  { title: 'Emergency Monitoring', desc: 'Accidents, collisions, fire & road blocks', to: '/monitor/emergency',
    icon: 'M12 2 3 14h7l-1 8 9-12h-7l1-8z' },
  { title: 'Environment Monitoring', desc: 'Live weather, visibility & flood risk', to: '/monitor/environment',
    icon: 'M6 19a4 4 0 1 1 .6-7.96A6 6 0 0 1 18 8a5 5 0 0 1 1 9.9V19H6z' },
  { title: 'Analytics Monitoring', desc: 'Detection trends & department performance', to: '/monitor/analytics',
    icon: 'M4 20V10h3v10H4zm6.5 0V4h3v16h-3zM17 20v-7h3v7h-3z' },
]

/** MONITOR COMMAND CENTER — select a monitoring source (whole card clickable). */
export function MonitorOverview() {
  const navigate = useNavigate()
  const { data: s } = usePolling<MonitorStats>(() => govApi.get('/gov/monitor/stats'), 20000)

  const statusFor = (title: string): { label: string; cls: string } => {
    if (!s) return { label: '—', cls: 'gov-badge-neutral' }
    if (title.startsWith('Road')) return s.active_alerts > 0 ? { label: `${s.active_alerts} Active Alerts`, cls: 'gov-badge-warn' } : { label: 'Nominal', cls: 'gov-badge-ok' }
    if (title.startsWith('Traffic')) return { label: `${s.avg_traffic_density}% Density`, cls: 'gov-badge-info' }
    if (title.startsWith('Emergency')) return s.live_incidents > 0 ? { label: `${s.live_incidents} Live`, cls: 'gov-badge-crit' } : { label: 'Clear', cls: 'gov-badge-ok' }
    if (title.startsWith('Environment')) return s.weather_alerts > 0 ? { label: `${s.weather_alerts} Weather Alerts`, cls: 'gov-badge-warn' } : { label: 'Clear', cls: 'gov-badge-ok' }
    if (title.startsWith('Infrastructure')) return { label: 'Monitoring', cls: 'gov-badge-info' }
    return { label: 'Live', cls: 'gov-badge-ok' }
  }

  return (
    <div className="gov-page-in">
      <PageHeader
        crumbs={[{ label: 'Command Center', to: '/' }, { label: 'Monitor' }]}
        title="MONITOR COMMAND CENTER"
        description="Observe → Detect → Visualize → Forward to Analyze. Monitoring observes the network — it never resolves; confirmed issues are forwarded to the Analyze module."
      />
      <div className="space-y-4 p-5">
        {/* Live posture strip */}
        <div className="gov-stagger gov-responsive-grid grid grid-cols-7 gap-3">
          {[
            { label: 'Roads Monitored', value: s?.roads_monitored ?? '—', tone: 'text-gov-text' },
            { label: 'Cameras Connected', value: s ? `${s.cameras_connected}/${s.cameras_total}` : '—', tone: 'text-emerald-400' },
            { label: 'Active Alerts', value: s?.active_alerts ?? '—', tone: 'text-amber-400' },
            { label: 'High Risk Roads', value: s?.high_risk_roads ?? '—', tone: 'text-red-400' },
            { label: 'Traffic Density', value: s ? `${s.avg_traffic_density}%` : '—', tone: 'text-cyan-400' },
            { label: 'Weather Alerts', value: s?.weather_alerts ?? '—', tone: 'text-amber-400' },
            { label: 'Live Incidents', value: s?.live_incidents ?? '—', tone: 'text-red-400' },
          ].map((st) => (
            <div key={st.label} className="gov-card px-3 py-2.5">
              <div className="gov-section-title text-[9px]">{st.label}</div>
              <div className={`mt-1 text-[19px] font-semibold tabular-nums leading-none ${st.tone}`}>{st.value}</div>
            </div>
          ))}
        </div>

        <div>
          <div className="gov-section-title mb-2">Select Monitoring Source</div>
          <div className="gov-stagger gov-responsive-grid grid grid-cols-3 gap-3">
            {MONITOR_SOURCES.map((m) => {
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
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-[15px] font-semibold text-gov-text">{m.title}</h3>
                    </div>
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

        <div className="gov-card flex items-center justify-between px-4 py-3 text-[12px] text-gov-muted">
          <span>
            <span className="gov-badge gov-badge-ok mr-2">Working</span>
            Laptop camera · image/video upload · GIS map · AI detection
          </span>
          <span>
            <span className="gov-badge gov-badge-warn mr-2">Architecture Ready</span>
            Public CCTV · RTSP/IP · Smart City · Municipality · Traffic networks
          </span>
        </div>
      </div>
    </div>
  )
}

// ================================================================ Shared page shell

/** Part-2 standard layout: toolbar → camera → AI summary → GIS map → issues table → drawer. */
function MonitoringPage({
  crumb, title, description, context, category, graphs, extraToolbar,
}: {
  crumb: string
  title: string
  description: string
  context: string
  category: string
  /** Chart section rendered between map and table. */
  graphs?: (issues: RoadIssue[]) => React.ReactNode
  extraToolbar?: React.ReactNode
}) {
  const { byId } = useRoads()
  const { data: issues, refresh } = usePolling<RoadIssue[]>(
    () => govApi.get(`/gov/monitor/road-issues?category=${category}`), 30000)
  const [selected, setSelected] = useState<RoadIssue | null>(null)
  const cameraMarkers = useCameraMarkers()

  const open = (issues ?? []).filter((i) => i.status !== 'resolved')

  return (
    <div className="gov-page-in">
      <PageHeader
        crumbs={[{ label: 'Command Center', to: '/' }, { label: 'Monitor', to: '/monitor' }, { label: crumb }]}
        title={title}
        description={description}
        actions={
          <div className="flex items-center gap-2">
            {extraToolbar}
            <ExportMenu buildSpec={() => ({
              title: `${crumb} Report`, subtitle: 'Monitor Module — Greater Chennai', filename: `${category}-monitoring-report`,
              summary: [{ label: 'Open issues', value: String(open.length) }],
              tables: [{
                title: 'Detected Issues', columns: ['ID', 'Type', 'Road', 'Severity', 'Confidence', 'Status', 'Detected'],
                rows: (issues ?? []).map((i) => [i.id.slice(0, 8).toUpperCase(), titleCase(i.issue_type), byId[i.road_id]?.name ?? '', i.severity, `${(i.confidence * 100).toFixed(0)}%`, i.status, formatDateTime(i.detected_at)]),
              }],
            })} />
          </div>
        }
      />
      <div className="space-y-4 p-5">
        {/* Camera + AI summary */}
        <MonitorCamera context={context} onResult={refresh} />

        {/* GIS map */}
        <div>
          <div className="mb-2 flex items-center justify-between">
            <div className="gov-section-title">Interactive GIS Map — Greater Chennai</div>
            <span className="text-[11px] text-gov-faint">{open.length} open issue{open.length === 1 ? '' : 's'} plotted</span>
          </div>
          <MapView
            height={430}
            markers={issueMarkers(issues ?? [], byId, setSelected)}
            layers={[{ key: 'cameras', label: 'Camera Network', color: '#F5A623', markers: cameraMarkers, defaultOn: false }]}
          />
        </div>

        {/* Graphs */}
        {graphs && <div className="gov-responsive-grid grid grid-cols-3 gap-4">{graphs(issues ?? [])}</div>}

        {/* Issues table */}
        <div>
          <div className="gov-section-title mb-2">Detected Issues</div>
          <DataTable<RoadIssue>
            rows={issues ?? []}
            pageSize={8}
            searchKeys={['issue_type', 'description', 'id']}
            filters={ISSUE_FILTERS}
            onRowClick={setSelected}
            columns={issueColumns(byId, setSelected)}
          />
        </div>
      </div>

      {/* Details drawer */}
      <IssueDrawer
        issue={selected}
        roadName={selected ? byId[selected.road_id]?.name : undefined}
        onClose={() => setSelected(null)}
        onChanged={refresh}
      />
    </div>
  )
}

/** Severity distribution used across several graph sections. */
function severityCounts(issues: RoadIssue[]) {
  const by: Record<string, number> = {}
  for (const i of issues) by[i.severity] = (by[i.severity] ?? 0) + 1
  return ['low', 'medium', 'high', 'critical'].filter((s) => by[s]).map((s) => ({ severity: titleCase(s), count: by[s] }))
}
function typeCounts(issues: RoadIssue[], top = 8) {
  const by: Record<string, number> = {}
  for (const i of issues) by[i.issue_type] = (by[i.issue_type] ?? 0) + 1
  return Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, top).map(([t, n]) => ({ type: titleCase(t), count: n }))
}

// ================================================================ Road Monitoring

export function RoadMonitoring() {
  const { data: a } = usePolling<{ road_health_trend: { date: string; avg_health: number }[] }>(
    () => govApi.get('/gov/monitor/analytics'), 120000)
  return (
    <MonitoringPage
      crumb="Road Monitoring"
      title="Road Monitoring"
      description="Detects potholes, cracks, waterlogging, obstacles, fallen trees, debris, lane-marking visibility, construction zones, broken surfaces and blockages."
      context="road"
      category="road"
      graphs={(issues) => (
        <>
          <ChartCard title="Road Damage Trend" sub="New road issues detected per day">
            <GovAreaChart
              data={dailyCounts(issues)}
              xKey="date"
              series={[{ key: 'count', label: 'Issues', color: '#f97316' }]}
            />
          </ChartCard>
          <ChartCard title="Issue Severity" sub="Open issues by severity">
            <GovPieChart data={severityCounts(issues.filter((i) => i.status !== 'resolved'))} nameKey="severity" valueKey="count" />
          </ChartCard>
          <ChartCard title="Road Health" sub="City-average health score (30 days)">
            <GovLineChart data={a?.road_health_trend ?? []} xKey="date" series={[{ key: 'avg_health', label: 'Avg Health', color: '#22c55e' }]} />
          </ChartCard>
        </>
      )}
    />
  )
}

function dailyCounts(issues: RoadIssue[]) {
  const by: Record<string, number> = {}
  for (const i of issues) {
    const d = i.detected_at.slice(0, 10)
    by[d] = (by[d] ?? 0) + 1
  }
  return Object.keys(by).sort().map((date) => ({ date: date.slice(5), count: by[date] }))
}

// ================================================================ Traffic Monitoring

export function TrafficMonitoring() {
  const { byId } = useRoads()
  const { data: snaps } = usePolling<TrafficSnap[]>(() => govApi.get('/gov/monitor/traffic/latest'), 20000)
  const { data: trend } = usePolling<{ date: string; avg_density: number; avg_speed: number; total_violations: number }[]>(
    () => govApi.get('/gov/monitor/traffic/trend?days=30'), 120000)
  const cameraMarkers = useCameraMarkers()

  const rows = (snaps ?? []).map((s) => ({ ...s, road_name: byId[s.road_id]?.name ?? '' }))
  const congested = rows.filter((r) => r.congestion_level === 'severe' || r.congestion_level === 'heavy')

  // Corridor congestion plotted at each road's midpoint.
  const congestionMarkers = rows.map((r) => {
    const road = byId[r.road_id]
    const mid = road?.polyline?.[Math.floor((road.polyline.length - 1) / 2)]
    if (!mid) return null
    const sev = ({ free: 'low', moderate: 'medium', heavy: 'high', severe: 'critical' } as Record<string, string>)[r.congestion_level] ?? 'low'
    return {
      id: r.id, lat: mid[0], lng: mid[1], severity: sev,
      searchText: `${road.name} traffic`,
      popup: <div><b>{road.name}</b><br />{titleCase(r.congestion_level)} · {r.density_pct}% density<br />{r.avg_speed_kph.toFixed(0)} km/h · {r.violations} violations</div>,
    }
  }).filter(Boolean) as Parameters<typeof MapView>[0]['markers']

  return (
    <div className="gov-page-in">
      <PageHeader
        crumbs={[{ label: 'Command Center', to: '/' }, { label: 'Monitor', to: '/monitor' }, { label: 'Traffic Monitoring' }]}
        title="Traffic Monitoring"
        description="Live vehicle counts, density, average speed, congestion levels and violations per corridor. Camera vehicle counting is real (in-browser); corridor telemetry is realistic prototype data."
      />
      <div className="space-y-4 p-5">
        <MonitorCamera context="road" />

        <div className="gov-responsive-grid grid grid-cols-3 gap-3">
          {[
            { label: 'Corridors Reporting', value: rows.length },
            { label: 'Congested Corridors', value: congested.length },
            { label: 'Violations (latest)', value: rows.reduce((a, r) => a + r.violations, 0) },
          ].map((s) => (
            <div key={s.label} className="gov-card px-4 py-3">
              <div className="gov-section-title">{s.label}</div>
              <div className="mt-1 text-[20px] font-semibold tabular-nums text-gov-text">{s.value}</div>
            </div>
          ))}
        </div>

        <div>
          <div className="gov-section-title mb-2">Congestion Map — Live Corridor Status</div>
          <MapView
            height={400}
            markers={congestionMarkers}
            layers={[{ key: 'cameras', label: 'Camera Network', color: '#F5A623', markers: cameraMarkers, defaultOn: false }]}
          />
        </div>

        <div className="gov-responsive-grid grid grid-cols-2 gap-4">
          <ChartCard title="Traffic Density & Speed" sub="30-day averages — answers: is congestion worsening?">
            <GovLineChart data={trend ?? []} xKey="date" series={[{ key: 'avg_density', label: 'Density %' }, { key: 'avg_speed', label: 'Avg Speed km/h', color: '#22c55e' }]} />
          </ChartCard>
          <ChartCard title="Violations Trend" sub="Daily violations — answers: is enforcement needed?">
            <GovAreaChart data={trend ?? []} xKey="date" series={[{ key: 'total_violations', label: 'Violations', color: '#f97316' }]} />
          </ChartCard>
        </div>

        <div>
          <div className="gov-section-title mb-2">Live Corridor Status</div>
          <DataTable rows={rows} pageSize={10} searchKeys={['road_name']}
            filters={[{ key: 'congestion_level', label: 'Congestion', options: ['free', 'moderate', 'heavy', 'severe'].map((v) => ({ value: v, label: titleCase(v) })) }]}
            columns={[
              { key: 'road_name', header: 'Corridor' },
              { key: 'vehicle_count', header: 'Vehicles/hr', align: 'right' },
              { key: 'density_pct', header: 'Density %', align: 'right' },
              { key: 'avg_speed_kph', header: 'Avg Speed', align: 'right' },
              { key: 'congestion_level', header: 'Congestion', render: (r) => <SeverityBadge severity={{ free: 'low', moderate: 'medium', heavy: 'high', severe: 'critical' }[r.congestion_level as string] ?? 'low'} /> },
              { key: 'violations', header: 'Violations', align: 'right' },
              { key: 'recorded_at', header: 'Updated', render: (r) => formatDateTime(r.recorded_at as string) },
            ]} />
        </div>
      </div>
    </div>
  )
}

// ================================================================ Infrastructure

export function InfrastructureMonitoring() {
  return (
    <MonitoringPage
      crumb="Infrastructure Monitoring"
      title="Infrastructure Monitoring"
      description="Broken traffic lights, damaged road signs, street-light failures, guard-rail, divider and signal-pole damage across the network."
      context="infrastructure"
      category="infrastructure"
      graphs={(issues) => {
        const open = issues.filter((i) => i.status !== 'resolved')
        const repairs = issues.filter((i) => i.status === 'in_repair' || i.status === 'resolved')
        return (
          <>
            <ChartCard title="Asset Health" sub="Open infrastructure issues by type">
              <GovBarChart colorByIndex data={typeCounts(open)} xKey="type" series={[{ key: 'count', label: 'Issues' }]} />
            </ChartCard>
            <ChartCard title="Signal & Asset Status" sub="Issue severity distribution">
              <GovPieChart data={severityCounts(open)} nameKey="severity" valueKey="count" />
            </ChartCard>
            <ChartCard title="Repair History" sub="Issues entering repair / resolved per day">
              <GovAreaChart data={dailyCounts(repairs)} xKey="date" series={[{ key: 'count', label: 'Repairs', color: '#22c55e' }]} />
            </ChartCard>
          </>
        )
      }}
    />
  )
}

// ================================================================ Emergency Monitoring

interface Emergency {
  id: string; ref_no: string; emergency_type: string; severity: string; lat: number; lng: number
  description: string; nearest_hospital: string; nearest_police: string; eta_minutes: number
  status: string; occurred_at: string; dispatch_log: { at: string; unit: string; action: string }[]
  [k: string]: unknown
}

export function EmergencyMonitoring() {
  const { data: emergencies } = usePolling<Emergency[]>(() => govApi.get('/gov/respond/emergencies?limit=60'), 15000)
  const cameraMarkers = useCameraMarkers()
  const active = (emergencies ?? []).filter((e) => e.status !== 'resolved')

  const byDay: Record<string, number> = {}
  for (const e of emergencies ?? []) {
    const d = e.occurred_at.slice(0, 10)
    byDay[d] = (byDay[d] ?? 0) + 1
  }
  const freq = Object.keys(byDay).sort().map((d) => ({ date: d.slice(5), count: byDay[d] }))
  const byType: Record<string, number> = {}
  for (const e of active) byType[e.emergency_type] = (byType[e.emergency_type] ?? 0) + 1

  return (
    <div className="gov-page-in">
      <PageHeader
        crumbs={[{ label: 'Command Center', to: '/' }, { label: 'Monitor', to: '/monitor' }, { label: 'Emergency Monitoring' }]}
        title="Emergency Monitoring"
        description="Observes accidents, collisions, road blocks, fire and emergency vehicle movement — including cases escalated live from the Prevent (NexaSecure) module. Response actions live in the Respond module."
      />
      <div className="space-y-4 p-5">
        <MonitorCamera context="emergency" />

        <div>
          <div className="gov-section-title mb-2">Emergency Map — Active Cases</div>
          <MapView
            height={420}
            markers={active.map((e) => ({
              id: e.id, lat: e.lat, lng: e.lng, severity: e.severity, pulse: true,
              searchText: `${e.ref_no} ${titleCase(e.emergency_type)}`,
              popup: <div><b>{e.ref_no}</b> · {titleCase(e.emergency_type)}<br />{e.description}<br />ETA {e.eta_minutes} min</div>,
            }))}
            layers={[{ key: 'cameras', label: 'Camera Network', color: '#F5A623', markers: cameraMarkers, defaultOn: false }]}
          />
        </div>

        <div className="gov-responsive-grid grid grid-cols-3 gap-4">
          <ChartCard title="Active Emergencies" sub="Open cases by type">
            <GovBarChart colorByIndex data={Object.entries(byType).map(([t, n]) => ({ type: titleCase(t), count: n }))} xKey="type" series={[{ key: 'count', label: 'Cases' }]} />
          </ChartCard>
          <ChartCard title="Emergency Frequency" sub="Cases per day — answers: is the trend rising?">
            <GovAreaChart data={freq} xKey="date" series={[{ key: 'count', label: 'Cases', color: '#DC2626' }]} />
          </ChartCard>
          <ChartCard title="Response ETA" sub="Estimated response minutes (latest cases)">
            <GovBarChart data={(emergencies ?? []).slice(0, 10).map((e) => ({ refNo: e.ref_no.slice(-4), eta: e.eta_minutes }))} xKey="refNo" series={[{ key: 'eta', label: 'ETA min', color: '#F59E0B' }]} />
          </ChartCard>
        </div>

        <div>
          <div className="gov-section-title mb-2">Recent Emergencies</div>
          <DataTable rows={emergencies ?? []} pageSize={8} searchKeys={['ref_no', 'emergency_type', 'description']}
            filters={[
              { key: 'severity', label: 'Severity', options: ['low', 'medium', 'high', 'critical'].map((v) => ({ value: v, label: titleCase(v) })) },
              { key: 'status', label: 'Status', options: ['detected', 'dispatched', 'responding', 'resolved'].map((v) => ({ value: v, label: titleCase(v) })) },
            ]}
            columns={[
              { key: 'ref_no', header: 'Ref' },
              { key: 'emergency_type', header: 'Type', render: (r) => titleCase(r.emergency_type) },
              { key: 'severity', header: 'Severity', render: (r) => <SeverityBadge severity={r.severity} /> },
              { key: 'eta_minutes', header: 'ETA', align: 'right', render: (r) => `${r.eta_minutes}m` },
              { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
              { key: 'occurred_at', header: 'Time', render: (r) => formatDateTime(r.occurred_at) },
            ]} />
        </div>
      </div>
    </div>
  )
}

// ================================================================ Environment

interface EnvSummary {
  current: { temperature_c: number; humidity_pct: number; precipitation_mm: number; wind_kph: number; visibility_km: number; condition: string; weather_risk: string; recorded_at: string } | null
  visibility_index: number; road_weather_score: number; flood_alert: boolean; advisory: string
}

export function EnvironmentMonitoring() {
  const { data: env } = usePolling<EnvSummary>(() => govApi.get('/gov/environment/summary'), 60000)
  const c = env?.current
  return (
    <div className="gov-page-in">
      <PageHeader
        crumbs={[{ label: 'Command Center', to: '/' }, { label: 'Monitor', to: '/monitor' }, { label: 'Environment Monitoring' }]}
        title="Environment Monitoring"
        description="Live Chennai weather via Open-Meteo (working integration) — rain, fog, flooding, visibility and their impact on road safety."
      />
      <div className="space-y-4 p-5">
        <div className="gov-stagger gov-responsive-grid grid grid-cols-6 gap-3">
          {[
            { label: 'Condition', value: c ? titleCase(c.condition) : '—' },
            { label: 'Temperature', value: c ? `${c.temperature_c.toFixed(0)}°C` : '—' },
            { label: 'Humidity', value: c ? `${c.humidity_pct.toFixed(0)}%` : '—' },
            { label: 'Wind', value: c ? `${c.wind_kph.toFixed(0)} km/h` : '—' },
            { label: 'Visibility Index', value: env ? `${env.visibility_index}` : '—' },
            { label: 'Road Weather Score', value: env ? `${env.road_weather_score}` : '—' },
          ].map((s) => (
            <div key={s.label} className="gov-card px-4 py-3">
              <div className="gov-section-title text-[9.5px]">{s.label}</div>
              <div className="mt-1 text-[19px] font-semibold tabular-nums text-gov-text">{s.value}</div>
            </div>
          ))}
        </div>

        {env && (
          <div className={`gov-card flex items-center justify-between p-4 ${env.flood_alert ? 'border-red-500/40' : ''}`}>
            <div>
              <div className="flex items-center gap-2">
                <span className="gov-section-title">Weather Advisory</span>
                <SeverityBadge severity={c?.weather_risk ?? 'low'} />
                {env.flood_alert && <span className="gov-badge gov-badge-crit">Flood Alert</span>}
              </div>
              <p className="mt-1.5 text-[13px] text-gov-text">{env.advisory}</p>
              {c && <p className="mt-1 text-[11px] text-gov-faint">Source: Open-Meteo · Observed {formatDateTime(c.recorded_at)}</p>}
            </div>
          </div>
        )}

        <div className="gov-responsive-grid grid grid-cols-3 gap-4">
          <ChartCard title="Weather Impact" sub="Road weather score vs risk level">
            <GovBarChart
              data={[
                { metric: 'Road Weather', score: env?.road_weather_score ?? 0 },
                { metric: 'Visibility', score: env?.visibility_index ?? 0 },
              ]}
              xKey="metric" series={[{ key: 'score', label: 'Score /100', color: '#22d3ee' }]} />
          </ChartCard>
          <ChartCard title="Visibility" sub="Current visibility (km)">
            <GovBarChart data={[{ metric: 'Visibility km', v: c?.visibility_km ?? 0 }, { metric: 'Wind km/h', v: c?.wind_kph ?? 0 }]} xKey="metric" series={[{ key: 'v', label: 'Value', color: '#F5A623' }]} />
          </ChartCard>
          <ChartCard title="Flood Risk" sub="Precipitation & humidity">
            <GovBarChart data={[{ metric: 'Rain mm', v: c?.precipitation_mm ?? 0 }, { metric: 'Humidity %', v: c?.humidity_pct ?? 0 }]} xKey="metric" series={[{ key: 'v', label: 'Value', color: '#F59E0B' }]} />
          </ChartCard>
        </div>

        <MonitorCamera context="environment" />
      </div>
    </div>
  )
}

// ================================================================ Analytics + Reports + Settings

interface MonitorAnalyticsData {
  road_health_trend: { date: string; avg_health: number }[]
  issues_by_type: { type: string; count: number }[]
  issues_by_severity: { severity: string; count: number }[]
  issues_by_district: { district: string; count: number }[]
  incident_frequency: { date: string; count: number }[]
}

export function MonitorAnalytics() {
  const { data: a } = usePolling<MonitorAnalyticsData>(() => govApi.get('/gov/monitor/analytics'), 120000)
  const { data: trend } = usePolling<{ date: string; avg_density: number; avg_speed: number }[]>(() => govApi.get('/gov/monitor/traffic/trend?days=30'), 120000)
  return (
    <div className="gov-page-in">
      <PageHeader
        crumbs={[{ label: 'Command Center', to: '/' }, { label: 'Monitor', to: '/monitor' }, { label: 'Analytics' }]}
        title="Analytics Monitoring"
        description="Overall monitoring trends: road health, detection volumes, zone hotspots and incident frequency — every chart answers a government question."
      />
      <div className="gov-responsive-grid grid grid-cols-2 gap-4 p-5">
        <ChartCard title="Overall Monitoring Trend" sub="City-average road health (is the network improving?)">
          <GovAreaChart data={a?.road_health_trend ?? []} xKey="date" series={[{ key: 'avg_health', label: 'Avg Health', color: '#22c55e' }]} />
        </ChartCard>
        <ChartCard title="Traffic Trend" sub="Density vs average speed (is congestion worsening?)">
          <GovLineChart data={trend ?? []} xKey="date" series={[{ key: 'avg_density', label: 'Density %' }, { key: 'avg_speed', label: 'Speed km/h', color: '#22d3ee' }]} />
        </ChartCard>
        <ChartCard title="Detection Trend" sub="Issues by type (what is AI finding most?)">
          <GovBarChart colorByIndex data={(a?.issues_by_type ?? []).slice(0, 8).map((r) => ({ ...r, type: titleCase(r.type) }))} xKey="type" series={[{ key: 'count' }]} />
        </ChartCard>
        <ChartCard title="Issue Severity Distribution" sub="How serious is the backlog?">
          <GovPieChart data={(a?.issues_by_severity ?? []).map((r) => ({ ...r, severity: titleCase(r.severity) }))} nameKey="severity" valueKey="count" />
        </ChartCard>
        <ChartCard title="Department Load by Zone" sub="Open issues per zone (where should crews go?)">
          <GovBarChart data={a?.issues_by_district ?? []} xKey="district" series={[{ key: 'count', color: '#f97316' }]} />
        </ChartCard>
        <ChartCard title="Incident Frequency" sub="Daily incidents, 30 days (is safety improving?)">
          <GovAreaChart data={a?.incident_frequency ?? []} xKey="date" series={[{ key: 'count', label: 'Incidents', color: '#DC2626' }]} />
        </ChartCard>
      </div>
    </div>
  )
}

export function MonitorReports() {
  const { byId } = useRoads()
  const { data: issues } = usePolling<RoadIssue[]>(() => govApi.get('/gov/monitor/road-issues'), 60000)
  const { data: s } = usePolling<MonitorStats>(() => govApi.get('/gov/monitor/stats'), 60000)

  const spec = (period: string) => () => ({
    title: `${period} Monitoring Report`,
    subtitle: 'Monitor Module — Government Road Safety Intelligence Platform, Greater Chennai',
    filename: `${period.toLowerCase()}-monitoring-report`,
    summary: [
      { label: 'Roads monitored', value: String(s?.roads_monitored ?? 0) },
      { label: 'Cameras online', value: String(s?.cameras_connected ?? 0) },
      { label: 'Active alerts', value: String(s?.active_alerts ?? 0) },
      { label: 'High-risk roads', value: String(s?.high_risk_roads ?? 0) },
    ],
    tables: [{
      title: 'Detected Issues', columns: ['Type', 'Category', 'Road', 'Severity', 'Status', 'Detected'],
      rows: (issues ?? []).map((i) => [titleCase(i.issue_type), i.category, byId[i.road_id]?.name ?? '', i.severity, i.status, formatDateTime(i.detected_at)]),
    }],
  })

  return (
    <div className="gov-page-in">
      <PageHeader
        crumbs={[{ label: 'Command Center', to: '/' }, { label: 'Monitor', to: '/monitor' }, { label: 'Reports' }]}
        title="Monitor Reports"
        description="Generate and export monitoring reports as PDF, Excel or CSV."
      />
      <div className="gov-responsive-grid grid max-w-3xl grid-cols-3 gap-4 p-5">
        {['Daily', 'Weekly', 'Monthly'].map((p) => (
          <div key={p} className="gov-card gov-card-hover p-4">
            <div className="text-[14px] font-semibold text-gov-text">{p} Monitoring Report</div>
            <p className="mt-1 text-[11.5px] text-gov-muted">Issues, alerts, camera status and traffic summary for the {p.toLowerCase()} window.</p>
            <div className="mt-3"><ExportMenu buildSpec={spec(p)} label={`Export ${p}`} /></div>
          </div>
        ))}
      </div>
    </div>
  )
}

export function MonitorSettings() {
  return (
    <SettingsPage module="Monitor" groups={[
      { title: 'Detection', fields: [
        { key: 'threshold', label: 'Detection Threshold (%)', type: 'number', default: 70, help: 'Minimum confidence to register a detection' },
        { key: 'camera_source', label: 'Default Camera Source', type: 'select', options: ['Laptop Camera', 'Public CCTV', 'Smart City Camera', 'Highway Camera'], default: 'Laptop Camera' },
      ]},
      { title: 'Refresh & Alerts', fields: [
        { key: 'refresh', label: 'Dashboard Refresh (seconds)', type: 'number', default: 20 },
        { key: 'alert_threshold', label: 'Alert Severity Threshold', type: 'select', options: ['low', 'medium', 'high', 'critical'], default: 'medium' },
        { key: 'notify_email', label: 'Email Notifications', type: 'toggle', default: true },
        { key: 'notify_sms', label: 'SMS Notifications (prototype)', type: 'toggle', default: false },
      ]},
    ]} />
  )
}
