import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { SeverityBadge, StatusBadge } from '../../components/Badges'
import { ChartCard, GovBarChart, GovLineChart, GovPieChart } from '../../components/Charts'
import { DataTable } from '../../components/DataTable'
import { DetailDrawer, DetailRow } from '../../components/DetailDrawer'
import { ExportMenu } from '../../components/ExportMenu'
import { MapView } from '../../components/MapView'
import { SettingsPage } from '../../components/ModuleScaffold'
import { PageHeader } from '../../components/PageHeader'
import { Timeline } from '../../components/Timeline'
import { usePolling } from '../../hooks/usePolling'
import { govApi } from '../../lib/govApi'
import { formatDateTime, titleCase } from '../../lib/format'

interface RespondStats {
  active_incidents: number; open_complaints: number; pending_work_orders: number
  active_emergencies: number; notifications_today: number; avg_response_minutes: number
}
interface Emergency {
  id: string; ref_no: string; emergency_type: string; severity: string; lat: number; lng: number
  description: string; nearest_hospital: string; nearest_police: string; eta_minutes: number
  dispatch_log: { at: string; unit: string; action: string }[]; status: string; occurred_at: string
  [k: string]: unknown
}
interface Complaint {
  id: string; ref_no: string; title: string; category: string; source: string; priority: string
  citizen_name: string; assigned_to: string; status: string; created_at: string; description?: string
  [k: string]: unknown
}
interface WorkOrder {
  id: string; ref_no: string; title: string; priority: string; assigned_engineer: string
  estimated_cost: number; deadline: string | null; status: string; created_at: string
  [k: string]: unknown
}
interface Incident {
  id: string; ref_no: string; incident_type: string; title: string; severity: string
  status: string; timeline: { at: string; label: string; detail: string }[]; occurred_at: string
  [k: string]: unknown
}

// ================================================================ RESPOND COMMAND CENTER

const RESPOND_SECTIONS = [
  { title: 'Emergency Response', desc: 'Active emergencies, dispatch timeline & unit status', to: '/respond/emergency',
    icon: 'M12 2 3 14h7l-1 8 9-12h-7l1-8z' },
  { title: 'Incident Management', desc: 'Unified incident tracking with evidence & timeline', to: '/respond/incidents',
    icon: 'M12 2 1 21h22L12 2zm-1 12v-4h2v4h-2zm0 4v-2h2v2h-2z' },
  { title: 'Complaint Management', desc: 'AI, citizen & officer complaints — full lifecycle', to: '/respond/complaints',
    icon: 'M4 4h16v12H7l-3 3V4zm4 4v2h8V8H8z' },
  { title: 'Citizen Engagement', desc: 'Feedback, complaints, CCTV & road improvement requests', to: '/respond/citizen',
    icon: 'M16 11a4 4 0 1 0-8 0 4 4 0 0 0 8 0zm-4 6c-4.4 0-8 1.8-8 4v1h16v-1c0-2.2-3.6-4-8-4z' },
  { title: 'Notifications', desc: 'Categorized alerts routed to departments', to: '/respond/notifications',
    icon: 'M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9zm-4.3 13a2 2 0 0 1-3.4 0h3.4z' },
  { title: 'Work Orders', desc: 'Inspection, repair, emergency & maintenance orders', to: '/respond/workorders',
    icon: 'M22 19l-6.5-6.5a6 6 0 1 0-3 3L19 22l3-3zM6 8a3 3 0 1 1 6 0 3 3 0 0 1-6 0z' },
]

export function RespondOverview() {
  const navigate = useNavigate()
  const { data: s } = usePolling<RespondStats>(() => govApi.get('/gov/respond/stats'), 20000)

  const statusFor = (title: string): { label: string; cls: string } => {
    if (!s) return { label: '—', cls: 'gov-badge-neutral' }
    if (title.startsWith('Emergency')) return s.active_emergencies > 0 ? { label: `${s.active_emergencies} Active`, cls: 'gov-badge-crit' } : { label: 'Clear', cls: 'gov-badge-ok' }
    if (title.startsWith('Incident')) return s.active_incidents > 0 ? { label: `${s.active_incidents} Open`, cls: 'gov-badge-warn' } : { label: 'Clear', cls: 'gov-badge-ok' }
    if (title.startsWith('Complaint')) return { label: `${s.open_complaints} Open`, cls: s.open_complaints > 0 ? 'gov-badge-warn' : 'gov-badge-ok' }
    if (title.startsWith('Work')) return { label: `${s.pending_work_orders} Pending`, cls: 'gov-badge-info' }
    if (title.startsWith('Notifications')) return { label: `${s.notifications_today} Today`, cls: 'gov-badge-info' }
    return { label: 'Open Channel', cls: 'gov-badge-ok' }
  }

  return (
    <div className="gov-page-in">
      <PageHeader
        crumbs={[{ label: 'Command Center', to: '/' }, { label: 'Respond' }]}
        title="RESPOND COMMAND CENTER"
        description="Analyze thinks — Respond acts. Issue → Department Assignment → Work Order → Progress → Resolved."
      />
      <div className="space-y-4 p-5">
        <div className="gov-stagger gov-responsive-grid grid grid-cols-6 gap-3">
          {[
            { label: 'Active Incidents', value: s?.active_incidents ?? '—', tone: 'text-red-400' },
            { label: 'Open Complaints', value: s?.open_complaints ?? '—', tone: 'text-amber-400' },
            { label: 'Pending Work Orders', value: s?.pending_work_orders ?? '—', tone: 'text-gov-text' },
            { label: 'Active Emergencies', value: s?.active_emergencies ?? '—', tone: 'text-red-400' },
            { label: 'Notifications Today', value: s?.notifications_today ?? '—', tone: 'text-blue-400' },
            { label: 'Avg Response', value: s ? `${s.avg_response_minutes} min` : '—', tone: 'text-emerald-400' },
          ].map((st) => (
            <div key={st.label} className="gov-card px-3 py-2.5">
              <div className="gov-section-title text-[9px]">{st.label}</div>
              <div className={`mt-1 text-[19px] font-semibold tabular-nums leading-none ${st.tone}`}>{st.value}</div>
            </div>
          ))}
        </div>

        <div>
          <div className="gov-section-title mb-2">Select Operations Section</div>
          <div className="gov-stagger gov-responsive-grid grid grid-cols-3 gap-3">
            {RESPOND_SECTIONS.map((m) => {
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

// ================================================================ Emergency Response

export function EmergencyResponse() {
  const { data: emergencies, refresh } = usePolling<Emergency[]>(() => govApi.get('/gov/respond/emergencies?limit=50'), 15000)
  const [selected, setSelected] = useState<Emergency | null>(null)
  const active = (emergencies ?? []).filter((e) => e.status !== 'resolved')

  const byDay: Record<string, number> = {}
  for (const e of emergencies ?? []) {
    const d = e.occurred_at.slice(0, 10)
    byDay[d] = (byDay[d] ?? 0) + 1
  }

  return (
    <div className="gov-page-in">
      <PageHeader
        crumbs={[{ label: 'Command Center', to: '/' }, { label: 'Respond', to: '/respond' }, { label: 'Emergency Response' }]}
        title="Emergency Response"
        description="Detect → GPS → Severity → Alert → Dispatch. Prototype dispatch gateways to 108 EMS, Police Control Room, Hospital Network and Fire Department."
      />
      <div className="space-y-4 p-5">
        {/* Unit status */}
        <div className="gov-stagger gov-responsive-grid grid grid-cols-4 gap-3">
          {[
            { n: '108 Ambulance Service', role: 'Medical response' },
            { n: 'Police Control Room', role: 'Law & traffic response' },
            { n: 'Fire & Rescue', role: 'Fire response' },
            { n: 'Hospital Network', role: 'Emergency admission' },
          ].map((u) => (
            <div key={u.n} className="gov-card flex items-center justify-between px-4 py-3">
              <div>
                <div className="text-[12.5px] font-medium text-gov-text">{u.n}</div>
                <div className="text-[10.5px] text-gov-faint">{u.role} · prototype gateway</div>
              </div>
              <span className="gov-badge gov-badge-warn">Ready</span>
            </div>
          ))}
        </div>

        <div className="gov-responsive-grid grid grid-cols-2 gap-4">
          <div>
            <div className="gov-section-title mb-2">Live Emergency Map</div>
            <MapView height={420} markers={active.map((e) => ({
              id: e.id, lat: e.lat, lng: e.lng, severity: e.severity, pulse: true,
              searchText: `${e.ref_no} ${titleCase(e.emergency_type)}`,
              popup: <div><b>{e.ref_no}</b><br />{titleCase(e.emergency_type)} · {e.severity}<br />Hospital: {e.nearest_hospital}<br />ETA {e.eta_minutes} min</div>,
            }))} />
          </div>
          <div>
            <div className="gov-section-title mb-2">Emergency Cases</div>
            <DataTable rows={emergencies ?? []} pageSize={8} searchKeys={['ref_no', 'description']} onRowClick={setSelected}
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
              ]} />
          </div>
        </div>

        <ChartCard title="Emergency Volume" sub="Cases per day — is emergency load rising?" height={200}>
          <GovLineChart data={Object.keys(byDay).sort().map((d) => ({ date: d.slice(5), count: byDay[d] }))} xKey="date" series={[{ key: 'count', label: 'Cases', color: '#DC2626' }]} />
        </ChartCard>
      </div>

      {/* Case drawer */}
      <DetailDrawer
        open={selected !== null}
        onClose={() => setSelected(null)}
        title={selected ? `${selected.ref_no} — ${titleCase(selected.emergency_type)}` : ''}
        subtitle={selected?.description}
        footer={selected && selected.status !== 'resolved' ? (
          <button className="gov-btn gov-btn-primary w-full justify-center" onClick={async () => {
            await govApi.post(`/gov/respond/emergencies/${selected.id}/resolve`)
            setSelected(null)
            refresh()
          }}>
            Mark Resolved
          </button>
        ) : undefined}
      >
        {selected && (
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <SeverityBadge severity={selected.severity} />
              <StatusBadge status={selected.status} />
            </div>
            <div>
              <DetailRow label="Nearest Hospital">{selected.nearest_hospital}</DetailRow>
              <DetailRow label="Nearest Police">{selected.nearest_police}</DetailRow>
              <DetailRow label="Estimated Response"><span className="text-emerald-300">{selected.eta_minutes} minutes</span></DetailRow>
              <DetailRow label="Occurred">{formatDateTime(selected.occurred_at)}</DetailRow>
              <DetailRow label="GPS"><span className="tabular-nums">{selected.lat.toFixed(4)}, {selected.lng.toFixed(4)}</span></DetailRow>
            </div>
            <div>
              <div className="gov-section-title mb-2">Response Timeline</div>
              <Timeline entries={selected.dispatch_log.map((d) => ({ at: d.at, label: d.unit, detail: d.action }))} />
            </div>
          </div>
        )}
      </DetailDrawer>
    </div>
  )
}

// ================================================================ Complaint Management

/** Complaint lifecycle labels — Part-3 timeline: Submitted → Verified → Assigned → Work Started → Completed. */
const COMPLAINT_STEPS = ['open', 'assigned', 'in_progress', 'resolved', 'closed']
const STEP_LABEL: Record<string, string> = {
  open: 'Submitted', assigned: 'Assigned', in_progress: 'Work Started', resolved: 'Completed', closed: 'Closed',
}

function complaintTimeline(c: Complaint) {
  const reached = COMPLAINT_STEPS.indexOf(c.status)
  return COMPLAINT_STEPS.slice(0, Math.max(reached + 1, 1)).map((s, i) => ({
    at: c.created_at,
    label: STEP_LABEL[s],
    detail: i === 0 ? `${c.source === 'ai' ? 'AI detection' : titleCase(c.source)} · ${c.category}` : s === 'assigned' ? c.assigned_to || 'Department queue' : undefined,
  }))
}

export function Complaints() {
  const { data: complaints, refresh } = usePolling<Complaint[]>(() => govApi.get('/gov/respond/complaints'), 30000)
  const [showForm, setShowForm] = useState(false)
  const [selected, setSelected] = useState<Complaint | null>(null)
  return (
    <div className="gov-page-in">
      <PageHeader
        crumbs={[{ label: 'Command Center', to: '/' }, { label: 'Respond', to: '/respond' }, { label: 'Complaint Management' }]}
        title="Complaint Management"
        description="AI-generated, citizen and officer complaints — lifecycle: Submitted → Verified → Assigned → Work Started → Completed."
        actions={<button className="gov-btn gov-btn-primary" onClick={() => setShowForm((v) => !v)}>Register Complaint</button>} />
      <div className="space-y-4 p-5">
        {showForm && <ComplaintForm onDone={() => { setShowForm(false); refresh() }} />}
        <DataTable rows={complaints ?? []} pageSize={12} searchKeys={['ref_no', 'title', 'category', 'citizen_name']} onRowClick={setSelected}
          filters={[
            { key: 'status', label: 'Status', options: ['open', 'assigned', 'in_progress', 'resolved', 'closed'].map((v) => ({ value: v, label: STEP_LABEL[v] ?? titleCase(v) })) },
            { key: 'source', label: 'Source', options: [{ value: 'ai', label: 'AI Generated' }, { value: 'citizen', label: 'Citizen' }, { value: 'officer', label: 'Officer' }] },
            { key: 'priority', label: 'Priority', options: ['low', 'medium', 'high', 'critical'].map((v) => ({ value: v, label: titleCase(v) })) },
          ]}
          columns={[
            { key: 'ref_no', header: 'Ref' },
            { key: 'title', header: 'Complaint' },
            { key: 'source', header: 'Source', render: (r) => <span className="gov-badge gov-badge-neutral">{r.source === 'ai' ? 'AI' : titleCase(r.source)}</span> },
            { key: 'priority', header: 'Priority', render: (r) => <SeverityBadge severity={r.priority} /> },
            { key: 'assigned_to', header: 'Assigned To', render: (r) => r.assigned_to || '—' },
            { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
            { key: 'created_at', header: 'Created', render: (r) => formatDateTime(r.created_at) },
            { key: 'id', header: '', sortable: false, render: (r) => r.status !== 'closed' && r.status !== 'resolved' ? (
              <button className="text-[11.5px] text-blue-400 hover:text-blue-300" onClick={async (e) => {
                e.stopPropagation()
                const next = { open: 'assigned', assigned: 'in_progress', in_progress: 'resolved' }[r.status as string]
                if (next) { await govApi.patch(`/gov/respond/complaints/${r.id}`, { status: next }); refresh() }
              }}>Advance →</button>
            ) : null },
          ]} />
      </div>

      <DetailDrawer
        open={selected !== null}
        onClose={() => setSelected(null)}
        title={selected ? `${selected.ref_no} — ${selected.title}` : ''}
        subtitle={selected ? `${titleCase(selected.category)} · ${selected.source === 'ai' ? 'AI Generated' : titleCase(selected.source)}` : undefined}
        footer={selected && selected.status !== 'closed' && selected.status !== 'resolved' ? (
          <button className="gov-btn gov-btn-primary w-full justify-center" onClick={async () => {
            const next = { open: 'assigned', assigned: 'in_progress', in_progress: 'resolved' }[selected.status]
            if (next) { await govApi.patch(`/gov/respond/complaints/${selected.id}`, { status: next }); setSelected(null); refresh() }
          }}>
            Advance to {STEP_LABEL[{ open: 'assigned', assigned: 'in_progress', in_progress: 'resolved' }[selected.status] ?? ''] ?? 'Next'}
          </button>
        ) : undefined}
      >
        {selected && (
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <SeverityBadge severity={selected.priority} />
              <StatusBadge status={selected.status} />
            </div>
            <div>
              <DetailRow label="Citizen">{selected.citizen_name || '—'}</DetailRow>
              <DetailRow label="Assigned To">{selected.assigned_to || 'Unassigned'}</DetailRow>
              <DetailRow label="Created">{formatDateTime(selected.created_at)}</DetailRow>
            </div>
            <div>
              <div className="gov-section-title mb-2">Timeline</div>
              <Timeline entries={complaintTimeline(selected)} />
            </div>
          </div>
        )}
      </DetailDrawer>
    </div>
  )
}

function ComplaintForm({ onDone, source = 'officer', citizenName }: { onDone: () => void; source?: string; citizenName?: string }) {
  const { data: districts } = usePolling<{ id: string; name: string }[]>(() => govApi.get('/gov/districts'), 300000)
  const [f, setF] = useState({ title: '', category: 'Pothole', description: '', priority: 'medium', district_id: '', citizen_name: citizenName ?? '' })
  const [photo, setPhoto] = useState<string | null>(null)
  return (
    <form className="gov-card gov-fade-in grid grid-cols-3 gap-3 p-4" onSubmit={async (e) => {
      e.preventDefault()
      await govApi.post('/gov/respond/complaints', { ...f, source, district_id: f.district_id || districts?.[0]?.id })
      onDone()
    }}>
      <input required placeholder="Complaint title" className="gov-input col-span-2" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} />
      <select className="gov-input" value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}>
        {['Pothole', 'Road Damage', 'Broken Signal', 'Street Light Failure', 'Illegal Parking', 'Flooding', 'Road Block', 'Construction Issue'].map((c) => <option key={c}>{c}</option>)}
      </select>
      <textarea placeholder="Description — what did you observe and where exactly?" className="gov-input col-span-3" rows={2} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} />
      {source === 'citizen' && (
        <input placeholder="Your name" className="gov-input" value={f.citizen_name} onChange={(e) => setF({ ...f, citizen_name: e.target.value })} />
      )}
      <select className="gov-input" value={f.district_id} onChange={(e) => setF({ ...f, district_id: e.target.value })}>
        <option value="">Select zone…</option>
        {(districts ?? []).map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
      </select>
      <select className="gov-input" value={f.priority} onChange={(e) => setF({ ...f, priority: e.target.value })}>
        {['low', 'medium', 'high', 'critical'].map((p) => <option key={p} value={p}>{titleCase(p)}</option>)}
      </select>
      <label className="gov-input flex cursor-pointer items-center gap-2 text-gov-muted">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 5v14M5 12h14" /></svg>
        {photo ? 'Photo attached ✓' : 'Attach photo (optional)'}
        <input type="file" accept="image/*" className="hidden" onChange={(e) => {
          const file = e.target.files?.[0]
          if (file) setPhoto(URL.createObjectURL(file))
        }} />
      </label>
      {photo && <img src={photo} alt="Complaint evidence" className="col-span-3 max-h-40 rounded-md border border-gov-line" />}
      <button type="submit" className="gov-btn gov-btn-primary col-span-3 justify-center">Submit Complaint</button>
    </form>
  )
}

// ================================================================ Citizen Engagement (new)

type CitizenTab = 'feedback' | 'complaints' | 'cctv' | 'improvement'

interface CitizenRecord {
  id: string
  kind: CitizenTab
  title: string
  category: string
  location: string
  description: string
  rating?: number
  priority: string
  status: string
  created_at: string
}

const CITIZEN_STORE_KEY = 'grsip_citizen_requests'

/** Seeded prototype submissions so the queues look operational on first load. */
const CITIZEN_SEED: CitizenRecord[] = [
  { id: 'cz-01', kind: 'feedback', title: 'Signal timing too short for pedestrians', category: 'Signal Timing', location: 'Anna Salai × Mount Road', description: 'Green window is ~12s; elderly cannot cross in time.', rating: 2, priority: 'medium', status: 'under_review', created_at: '2026-08-01T09:20:00' },
  { id: 'cz-02', kind: 'feedback', title: 'Resurfaced stretch is excellent', category: 'Road Quality', location: 'OMR Service Road, Perungudi', description: 'New surface and markings have improved the commute.', rating: 5, priority: 'low', status: 'acknowledged', created_at: '2026-07-28T18:05:00' },
  { id: 'cz-03', kind: 'cctv', title: 'Blind spot near school crossing', category: 'New CCTV', location: 'Velachery Main Road, Gate 3', description: 'No camera coverage at the school crossing; frequent speeding.', priority: 'high', status: 'submitted', created_at: '2026-08-02T08:10:00' },
  { id: 'cz-04', kind: 'cctv', title: 'High accident corner needs coverage', category: 'High Accident Area', location: 'Kathipara Flyover Loop', description: 'Two collisions last month, no camera evidence available.', priority: 'critical', status: 'under_review', created_at: '2026-07-30T21:40:00' },
  { id: 'cz-05', kind: 'improvement', title: 'Speed breaker before hospital gate', category: 'Speed Breaker', location: 'GST Road, Chromepet', description: 'Vehicles pass the hospital entrance at high speed.', priority: 'high', status: 'submitted', created_at: '2026-08-03T11:00:00' },
  { id: 'cz-06', kind: 'improvement', title: 'Street lights out on service lane', category: 'Street Lights', location: 'Inner Ring Road, Koyambedu', description: 'Entire service lane dark after 7pm; unsafe for two-wheelers.', priority: 'medium', status: 'approved', created_at: '2026-07-25T19:30:00' },
]

function loadCitizen(): CitizenRecord[] {
  try {
    const raw = localStorage.getItem(CITIZEN_STORE_KEY)
    const own: CitizenRecord[] = raw ? JSON.parse(raw) : []
    return [...own, ...CITIZEN_SEED]
  } catch {
    return [...CITIZEN_SEED]
  }
}
function saveCitizen(rec: CitizenRecord) {
  const raw = localStorage.getItem(CITIZEN_STORE_KEY)
  const own: CitizenRecord[] = raw ? JSON.parse(raw) : []
  localStorage.setItem(CITIZEN_STORE_KEY, JSON.stringify([rec, ...own]))
}

const CITIZEN_TABS: Array<{ key: CitizenTab; label: string; desc: string }> = [
  { key: 'feedback', label: 'Public Feedback', desc: 'Road quality, traffic & signal-timing feedback' },
  { key: 'complaints', label: 'Public Complaints', desc: 'Damage, signals, lights, flooding & blockages' },
  { key: 'cctv', label: 'CCTV Installation Requests', desc: 'New cameras, blind spots & accident areas' },
  { key: 'improvement', label: 'Road Improvement Requests', desc: 'Speed breakers, widening, signals & footpaths' },
]

const KIND_CATEGORIES: Record<Exclude<CitizenTab, 'complaints'>, string[]> = {
  feedback: ['Road Quality', 'Traffic Suggestion', 'Signal Timing', 'General Improvement'],
  cctv: ['New CCTV', 'More Cameras', 'Blind Spot Coverage', 'High Accident Area'],
  improvement: ['Speed Breaker', 'Road Widening', 'Signal Installation', 'Street Lights', 'Road Repair', 'Footpath'],
}

function CitizenRequestForm({ kind, onDone }: { kind: Exclude<CitizenTab, 'complaints'>; onDone: () => void }) {
  const [f, setF] = useState({ title: '', category: KIND_CATEGORIES[kind][0], location: '', description: '', priority: 'medium', rating: 4 })
  return (
    <form className="gov-card gov-fade-in grid grid-cols-3 gap-3 p-4" onSubmit={(e) => {
      e.preventDefault()
      saveCitizen({
        id: `cz-${Date.now()}`,
        kind,
        title: f.title,
        category: f.category,
        location: f.location,
        description: f.description,
        rating: kind === 'feedback' ? f.rating : undefined,
        priority: f.priority,
        status: 'submitted',
        created_at: new Date().toISOString(),
      })
      onDone()
    }}>
      <input required placeholder={kind === 'feedback' ? 'Feedback summary' : 'Request summary'} className="gov-input col-span-2" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} />
      <select className="gov-input" value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}>
        {KIND_CATEGORIES[kind].map((c) => <option key={c}>{c}</option>)}
      </select>
      <input required placeholder="Location (road / area / landmark)" className="gov-input col-span-2" value={f.location} onChange={(e) => setF({ ...f, location: e.target.value })} />
      {kind === 'feedback' ? (
        <div className="flex items-center gap-1.5 px-1">
          <span className="text-[11px] text-gov-faint">Rating</span>
          {[1, 2, 3, 4, 5].map((n) => (
            <button key={n} type="button" onClick={() => setF({ ...f, rating: n })}
              className={`text-[16px] ${n <= f.rating ? 'text-amber-400' : 'text-gov-line'}`}>★</button>
          ))}
        </div>
      ) : (
        <select className="gov-input" value={f.priority} onChange={(e) => setF({ ...f, priority: e.target.value })}>
          {['low', 'medium', 'high', 'critical'].map((p) => <option key={p} value={p}>{titleCase(p)}</option>)}
        </select>
      )}
      <textarea required placeholder={kind === 'cctv' ? 'Reason — why is camera coverage needed here?' : 'Reason / description'} className="gov-input col-span-3" rows={2} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} />
      <button type="submit" className="gov-btn gov-btn-primary col-span-3 justify-center">Submit</button>
    </form>
  )
}

export function CitizenEngagement() {
  const [tab, setTab] = useState<CitizenTab>('feedback')
  const [showForm, setShowForm] = useState(false)
  const [version, setVersion] = useState(0)
  const [selected, setSelected] = useState<CitizenRecord | null>(null)
  const { data: complaints, refresh } = usePolling<Complaint[]>(() => govApi.get('/gov/respond/complaints?source=citizen'), 30000)

  const records = useMemo(() => loadCitizen().filter((r) => r.kind === tab), [tab, version])
  void version

  const citizenComplaints = (complaints ?? []).filter((c) => c.source === 'citizen')

  return (
    <div className="gov-page-in">
      <PageHeader
        crumbs={[{ label: 'Command Center', to: '/' }, { label: 'Respond', to: '/respond' }, { label: 'Citizen Engagement' }]}
        title="Citizen Engagement"
        description="Citizens become additional sensors — AI cannot monitor every road, so public feedback, complaints and requests extend the network's eyes."
      />
      <div className="space-y-4 p-5">
        {/* Tabs */}
        <div className="gov-stagger gov-responsive-grid grid grid-cols-4 gap-3">
          {CITIZEN_TABS.map((t) => (
            <button key={t.key} onClick={() => { setTab(t.key); setShowForm(false) }}
              className={`gov-card gov-card-hover p-4 text-left ${tab === t.key ? 'border-blue-500/50 bg-gov-raised' : ''}`}>
              <div className="text-[13.5px] font-semibold text-gov-text">{t.label}</div>
              <div className="mt-1 text-[11px] leading-snug text-gov-muted">{t.desc}</div>
            </button>
          ))}
        </div>

        {/* Action bar */}
        <div className="flex items-center justify-between">
          <div className="gov-section-title">{CITIZEN_TABS.find((t) => t.key === tab)?.label}</div>
          <button className="gov-btn gov-btn-primary" onClick={() => setShowForm((v) => !v)}>
            {tab === 'complaints' ? 'Register Citizen Complaint' : tab === 'feedback' ? 'Submit Feedback' : 'Submit Request'}
          </button>
        </div>

        {showForm && (
          tab === 'complaints'
            ? <ComplaintForm source="citizen" onDone={() => { setShowForm(false); refresh() }} />
            : <CitizenRequestForm kind={tab} onDone={() => { setShowForm(false); setVersion((v) => v + 1) }} />
        )}

        {/* Records */}
        {tab === 'complaints' ? (
          <DataTable rows={citizenComplaints} pageSize={10} searchKeys={['ref_no', 'title', 'category', 'citizen_name']}
            filters={[
              { key: 'status', label: 'Status', options: ['open', 'assigned', 'in_progress', 'resolved', 'closed'].map((v) => ({ value: v, label: STEP_LABEL[v] ?? titleCase(v) })) },
              { key: 'priority', label: 'Priority', options: ['low', 'medium', 'high', 'critical'].map((v) => ({ value: v, label: titleCase(v) })) },
            ]}
            columns={[
              { key: 'ref_no', header: 'Ref' },
              { key: 'title', header: 'Complaint' },
              { key: 'category', header: 'Category' },
              { key: 'citizen_name', header: 'Citizen', render: (r) => r.citizen_name || 'Anonymous' },
              { key: 'priority', header: 'Priority', render: (r) => <SeverityBadge severity={r.priority} /> },
              { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
              { key: 'created_at', header: 'Submitted', render: (r) => formatDateTime(r.created_at) },
            ]} />
        ) : (
          <DataTable rows={records as unknown as Record<string, unknown>[]} pageSize={10} searchKeys={['title', 'location', 'category']}
            filters={[{ key: 'status', label: 'Status', options: ['submitted', 'under_review', 'approved', 'acknowledged'].map((v) => ({ value: v, label: titleCase(v) })) }]}
            onRowClick={(r) => setSelected(r as unknown as CitizenRecord)}
            columns={[
              { key: 'title', header: tab === 'feedback' ? 'Feedback' : 'Request' },
              { key: 'category', header: 'Category' },
              { key: 'location', header: 'Location' },
              ...(tab === 'feedback'
                ? [{ key: 'rating', header: 'Rating', render: (r: Record<string, unknown>) => <span className="text-amber-400">{'★'.repeat((r.rating as number) ?? 0)}</span> }]
                : [{ key: 'priority', header: 'Priority', render: (r: Record<string, unknown>) => <SeverityBadge severity={r.priority as string} /> }]),
              { key: 'status', header: 'Government Status', render: (r) => <StatusBadge status={r.status as string} /> },
              { key: 'created_at', header: 'Submitted', render: (r) => formatDateTime(r.created_at as string) },
            ]} />
        )}
      </div>

      {/* Request drawer */}
      <DetailDrawer
        open={selected !== null}
        onClose={() => setSelected(null)}
        title={selected?.title ?? ''}
        subtitle={selected ? `${selected.category} · ${selected.location}` : undefined}
      >
        {selected && (
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              {selected.kind !== 'feedback' && <SeverityBadge severity={selected.priority} />}
              <StatusBadge status={selected.status} />
              {selected.rating != null && <span className="text-amber-400">{'★'.repeat(selected.rating)}</span>}
            </div>
            <p className="text-[12.5px] leading-relaxed text-gov-muted">{selected.description}</p>
            <div>
              <DetailRow label="Location">{selected.location}</DetailRow>
              <DetailRow label="Category">{selected.category}</DetailRow>
              <DetailRow label="Submitted">{formatDateTime(selected.created_at)}</DetailRow>
              <DetailRow label="Government Status"><StatusBadge status={selected.status} /></DetailRow>
            </div>
            <div>
              <div className="gov-section-title mb-2">Timeline</div>
              <Timeline entries={[
                { at: selected.created_at, label: 'Submitted', detail: 'Received via citizen portal' },
                ...(selected.status !== 'submitted' ? [{ at: selected.created_at, label: titleCase(selected.status), detail: 'Processed by department' }] : []),
              ]} />
            </div>
          </div>
        )}
      </DetailDrawer>
    </div>
  )
}

// ================================================================ Work Orders

export function WorkOrders() {
  const { data: orders, refresh } = usePolling<WorkOrder[]>(() => govApi.get('/gov/respond/work-orders'), 30000)

  const byStatus: Record<string, number> = {}
  for (const o of orders ?? []) byStatus[o.status] = (byStatus[o.status] ?? 0) + 1

  return (
    <div className="gov-page-in">
      <PageHeader
        crumbs={[{ label: 'Command Center', to: '/' }, { label: 'Respond', to: '/respond' }, { label: 'Work Orders' }]}
        title="Work Orders"
        description="Inspection, repair, emergency and maintenance orders — lifecycle: Pending → Assigned → In Progress → Completed → Verified → Closed."
      />
      <div className="space-y-4 p-5">
        {/* Pipeline strip */}
        <div className="gov-stagger gov-responsive-grid grid grid-cols-4 gap-3">
          {[
            { label: 'Pending', statuses: ['created'], tone: 'text-orange-400' },
            { label: 'Assigned', statuses: ['assigned'], tone: 'text-blue-400' },
            { label: 'In Progress', statuses: ['in_progress'], tone: 'text-cyan-400' },
            { label: 'Completed', statuses: ['completed', 'verified', 'closed'], tone: 'text-emerald-400' },
          ].map((s) => (
            <div key={s.label} className="gov-card px-4 py-3">
              <div className="gov-section-title">{s.label}</div>
              <div className={`mt-1 text-[22px] font-semibold tabular-nums ${s.tone}`}>
                {s.statuses.reduce((a, st) => a + (byStatus[st] ?? 0), 0)}
              </div>
            </div>
          ))}
        </div>

        <DataTable rows={orders ?? []} pageSize={12} searchKeys={['ref_no', 'title', 'assigned_engineer']}
          filters={[
            { key: 'status', label: 'Status', options: ['created', 'assigned', 'in_progress', 'completed', 'verified', 'closed'].map((v) => ({ value: v, label: titleCase(v) })) },
            { key: 'priority', label: 'Priority', options: ['low', 'medium', 'high', 'critical'].map((v) => ({ value: v, label: titleCase(v) })) },
          ]}
          columns={[
            { key: 'ref_no', header: 'Ref' },
            { key: 'title', header: 'Work Order' },
            { key: 'priority', header: 'Priority', render: (r) => <SeverityBadge severity={r.priority} /> },
            { key: 'assigned_engineer', header: 'Engineer', render: (r) => r.assigned_engineer || '—' },
            { key: 'estimated_cost', header: 'Est. Cost', align: 'right', render: (r) => `₹${(r.estimated_cost as number).toLocaleString('en-IN')}` },
            { key: 'deadline', header: 'Deadline', render: (r) => r.deadline ? formatDateTime(r.deadline as string) : '—' },
            { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
            { key: 'id', header: '', sortable: false, render: (r) => !['closed'].includes(r.status as string) ? (
              <button className="text-[11.5px] text-blue-400 hover:text-blue-300" onClick={async () => {
                const next = { created: 'assigned', assigned: 'in_progress', in_progress: 'completed', completed: 'verified', verified: 'closed' }[r.status as string]
                if (next) { await govApi.patch(`/gov/respond/work-orders/${r.id}`, { status: next }); refresh() }
              }}>Advance →</button>
            ) : null },
          ]} />
      </div>
    </div>
  )
}

// ================================================================ Notifications

export function NotificationCenter() {
  const { data: notifications } = usePolling<{ id: string; category: string; title: string; body: string; severity: string; read: boolean; created_at: string; [k: string]: unknown }[]>(
    () => govApi.get('/gov/respond/notifications?limit=100'), 20000)

  const byCat: Record<string, number> = {}
  for (const n of notifications ?? []) byCat[n.category] = (byCat[n.category] ?? 0) + 1

  return (
    <div className="gov-page-in">
      <PageHeader
        crumbs={[{ label: 'Command Center', to: '/' }, { label: 'Respond', to: '/respond' }, { label: 'Notifications' }]}
        title="Notifications"
        description="Categorized alerts — emergency, road closures, high-risk warnings, department updates and AI recommendations — routed to Transport, Police, Municipality, PWD and Emergency Services."
      />
      <div className="space-y-4 p-5">
        <div className="gov-stagger gov-responsive-grid grid grid-cols-4 gap-3">
          {['SMS Gateway', 'Email Service', 'Mobile Push', 'Government Notification System'].map((g) => (
            <div key={g} className="gov-card flex items-center justify-between px-4 py-3">
              <div><div className="text-[12.5px] font-medium text-gov-text">{g}</div><div className="text-[10.5px] text-gov-faint">Prototype delivery channel</div></div>
              <span className="gov-badge gov-badge-warn">Ready</span>
            </div>
          ))}
        </div>

        <ChartCard title="Notification Volume by Category" height={180}>
          <GovBarChart colorByIndex data={Object.entries(byCat).map(([c, n]) => ({ category: titleCase(c), count: n }))} xKey="category" series={[{ key: 'count', label: 'Notifications' }]} />
        </ChartCard>

        <DataTable rows={notifications ?? []} pageSize={14} searchKeys={['title', 'body']}
          filters={[
            { key: 'category', label: 'Category', options: ['emergency', 'complaint', 'repair', 'traffic', 'weather', 'system'].map((v) => ({ value: v, label: titleCase(v) })) },
            { key: 'severity', label: 'Priority', options: ['low', 'medium', 'high', 'critical'].map((v) => ({ value: v, label: titleCase(v) })) },
          ]}
          columns={[
            { key: 'category', header: 'Category', render: (r) => <span className="gov-badge gov-badge-neutral">{titleCase(r.category)}</span> },
            { key: 'title', header: 'Notification' },
            { key: 'body', header: 'Detail', render: (r) => <span className="text-[11.5px] text-gov-muted">{r.body}</span> },
            { key: 'severity', header: 'Priority', render: (r) => <SeverityBadge severity={r.severity} /> },
            { key: 'read', header: 'Read', render: (r) => r.read ? <span className="text-[11px] text-gov-faint">Read</span> : <span className="gov-badge gov-badge-info">New</span> },
            { key: 'created_at', header: 'Sent', render: (r) => formatDateTime(r.created_at) },
          ]} />
      </div>
    </div>
  )
}

// ================================================================ Incidents

export function Incidents() {
  const { data: incidents, refresh } = usePolling<Incident[]>(() => govApi.get('/gov/respond/incidents'), 20000)
  const [selected, setSelected] = useState<Incident | null>(null)
  return (
    <div className="gov-page-in">
      <PageHeader
        crumbs={[{ label: 'Command Center', to: '/' }, { label: 'Respond', to: '/respond' }, { label: 'Incident Management' }]}
        title="Incident Management"
        description="Unified tracking with evidence, timeline, department and priority — accident, traffic, infrastructure, weather, emergency and complaint incidents."
      />
      <div className="p-5">
        <DataTable rows={incidents ?? []} pageSize={12} searchKeys={['ref_no', 'title']} onRowClick={setSelected}
          filters={[
            { key: 'incident_type', label: 'Type', options: ['accident', 'traffic', 'infrastructure', 'weather', 'emergency', 'complaint'].map((v) => ({ value: v, label: titleCase(v) })) },
            { key: 'status', label: 'Status', options: ['open', 'verifying', 'responding', 'resolved'].map((v) => ({ value: v, label: titleCase(v) })) },
          ]}
          columns={[
            { key: 'ref_no', header: 'Ref' },
            { key: 'incident_type', header: 'Type', render: (r) => titleCase(r.incident_type) },
            { key: 'title', header: 'Incident' },
            { key: 'severity', header: 'Severity', render: (r) => <SeverityBadge severity={r.severity} /> },
            { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
            { key: 'occurred_at', header: 'Occurred', render: (r) => formatDateTime(r.occurred_at) },
          ]} />
      </div>

      <DetailDrawer
        open={selected !== null}
        onClose={() => setSelected(null)}
        title={selected ? `${selected.ref_no} — ${selected.title}` : ''}
        subtitle={selected ? titleCase(selected.incident_type) : undefined}
        footer={selected && !['resolved', 'closed'].includes(selected.status) ? (
          <button className="gov-btn gov-btn-primary w-full justify-center" onClick={async () => {
            await govApi.post(`/gov/respond/incidents/${selected.id}/advance`)
            setSelected(null)
            refresh()
          }}>Advance Status</button>
        ) : undefined}
      >
        {selected && (
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <SeverityBadge severity={selected.severity} />
              <StatusBadge status={selected.status} />
            </div>
            <div>
              <DetailRow label="Occurred">{formatDateTime(selected.occurred_at)}</DetailRow>
              <DetailRow label="Type">{titleCase(selected.incident_type)}</DetailRow>
            </div>
            <div>
              <div className="gov-section-title mb-2">Verification & Response Timeline</div>
              <Timeline entries={selected.timeline} />
            </div>
          </div>
        )}
      </DetailDrawer>
    </div>
  )
}

// ================================================================ Analytics + Reports + Settings

interface RespondAnalyticsData {
  resolution_by_day: { date: string; created: number; resolved: number }[]
  complaints_by_status: { status: string; count: number }[]
  workorders_by_status: { status: string; count: number }[]
  incidents_by_type: { type: string; count: number }[]
  department_performance: { department: string; code: string; total_orders: number; completed: number; completion_rate: number }[]
}

export function RespondAnalytics() {
  const { data: a } = usePolling<RespondAnalyticsData>(() => govApi.get('/gov/respond/analytics'), 120000)
  return (
    <div className="gov-page-in">
      <PageHeader
        crumbs={[{ label: 'Command Center', to: '/' }, { label: 'Respond', to: '/respond' }, { label: 'Analytics' }]}
        title="Respond Analytics"
        description="Resolution performance across complaints, work orders, incidents and departments."
      />
      <div className="gov-responsive-grid grid grid-cols-2 gap-4 p-5">
        <ChartCard title="Complaints Created vs Resolved" sub="Last 30 days — is the backlog shrinking?">
          <GovLineChart data={a?.resolution_by_day ?? []} xKey="date" series={[{ key: 'created', label: 'Created', color: '#f97316' }, { key: 'resolved', label: 'Resolved', color: '#22c55e' }]} />
        </ChartCard>
        <ChartCard title="Department Work-Order Completion" sub="Which department needs support?">
          <GovBarChart data={a?.department_performance ?? []} xKey="code" series={[{ key: 'total_orders', label: 'Total' }, { key: 'completed', label: 'Completed', color: '#22c55e' }]} />
        </ChartCard>
        <ChartCard title="Complaints by Status">
          <GovPieChart data={(a?.complaints_by_status ?? []).map((r) => ({ ...r, status: titleCase(r.status) }))} nameKey="status" valueKey="count" />
        </ChartCard>
        <ChartCard title="Incidents by Type">
          <GovBarChart colorByIndex data={(a?.incidents_by_type ?? []).map((r) => ({ ...r, type: titleCase(r.type) }))} xKey="type" series={[{ key: 'count' }]} />
        </ChartCard>
      </div>
    </div>
  )
}

export function RespondReports() {
  const { data: complaints } = usePolling<Complaint[]>(() => govApi.get('/gov/respond/complaints'), 60000)
  const { data: orders } = usePolling<WorkOrder[]>(() => govApi.get('/gov/respond/work-orders'), 60000)
  const { data: emergencies } = usePolling<Emergency[]>(() => govApi.get('/gov/respond/emergencies?limit=100'), 60000)
  const specs: Array<{ name: string; desc: string; build: () => { title: string; subtitle: string; filename: string; tables: { title: string; columns: string[]; rows: (string | number)[][] }[] } }> = [
    { name: 'Emergency Report', desc: 'All emergency cases with dispatch details.', build: () => ({
      title: 'Emergency Response Report', subtitle: 'Respond Module — Greater Chennai', filename: 'emergency-report',
      tables: [{ title: 'Emergency Cases', columns: ['Ref', 'Type', 'Severity', 'Hospital', 'ETA (min)', 'Status'],
        rows: (emergencies ?? []).map((e) => [e.ref_no, e.emergency_type, e.severity, e.nearest_hospital, e.eta_minutes, e.status]) }] }) },
    { name: 'Complaint Report', desc: 'Complaint register with sources and status.', build: () => ({
      title: 'Complaint Report', subtitle: 'Respond Module — Greater Chennai', filename: 'complaint-report',
      tables: [{ title: 'Complaints', columns: ['Ref', 'Title', 'Category', 'Source', 'Priority', 'Status'],
        rows: (complaints ?? []).map((c) => [c.ref_no, c.title, c.category, c.source, c.priority, c.status]) }] }) },
    { name: 'Work Order Report', desc: 'Repair tasks with engineers and costs.', build: () => ({
      title: 'Work Order Report', subtitle: 'Respond Module — Greater Chennai', filename: 'work-order-report',
      tables: [{ title: 'Work Orders', columns: ['Ref', 'Title', 'Priority', 'Engineer', 'Est. Cost (₹)', 'Status'],
        rows: (orders ?? []).map((w) => [w.ref_no, w.title, w.priority, w.assigned_engineer, w.estimated_cost, w.status]) }] }) },
  ]
  return (
    <div className="gov-page-in">
      <PageHeader
        crumbs={[{ label: 'Command Center', to: '/' }, { label: 'Respond', to: '/respond' }, { label: 'Reports' }]}
        title="Respond Reports"
        description="Export emergency, complaint and work-order registers — PDF, Excel or CSV."
      />
      <div className="gov-responsive-grid grid max-w-4xl grid-cols-3 gap-4 p-5">
        {specs.map((s) => (
          <div key={s.name} className="gov-card gov-card-hover p-4">
            <div className="text-[14px] font-semibold text-gov-text">{s.name}</div>
            <p className="mt-1 text-[11.5px] text-gov-muted">{s.desc}</p>
            <div className="mt-3"><ExportMenu buildSpec={s.build} /></div>
          </div>
        ))}
      </div>
    </div>
  )
}

export function RespondSettings() {
  return (
    <SettingsPage module="Respond" groups={[
      { title: 'Alerts & Priority', fields: [
        { key: 'alert_threshold', label: 'Alert Threshold', type: 'select', options: ['low', 'medium', 'high', 'critical'], default: 'medium' },
        { key: 'auto_assign', label: 'Auto-assign by Department', type: 'toggle', default: true },
        { key: 'sla_days', label: 'Complaint SLA (days)', type: 'number', default: 7 },
      ]},
      { title: 'Notification Rules', fields: [
        { key: 'notify_emergency', label: 'Emergency → All Departments', type: 'toggle', default: true },
        { key: 'notify_repair', label: 'Repairs → PWD/GCC', type: 'toggle', default: true },
        { key: 'channel', label: 'Default Channel', type: 'select', options: ['Dashboard', 'SMS (prototype)', 'Email (prototype)'], default: 'Dashboard' },
      ]},
    ]} />
  )
}
