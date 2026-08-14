import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { StatusBadge } from '../../components/Badges'
import { ChartCard, GovBarChart, GovPieChart } from '../../components/Charts'
import { DataTable } from '../../components/DataTable'
import { DetailDrawer, DetailRow } from '../../components/DetailDrawer'
import { ExportMenu } from '../../components/ExportMenu'
import { MapView, type MapLayerDef } from '../../components/MapView'
import { SettingsPage } from '../../components/ModuleScaffold'
import { PageHeader } from '../../components/PageHeader'
import { usePolling } from '../../hooks/usePolling'
import { govApi } from '../../lib/govApi'
import { formatDateTime, titleCase } from '../../lib/format'

interface ManageStats { roads: number; vehicles: number; departments: number; assets: number; officers: number; cameras: number; live_alerts: number }
interface Vehicle { id: string; reg_no: string; vehicle_type: string; driver_name: string; lat: number; lng: number; speed_kph: number; fuel_pct: number; health_pct: number; current_route: string; status: string; [k: string]: unknown }
interface Asset { id: string; asset_code: string; asset_type: string; name: string; lat: number; lng: number; condition: string; last_inspection_at: string | null; install_year: number; maintenance_history: { at: string; work: string; cost: number }[]; status: string; [k: string]: unknown }
interface Dept { id: string; name: string; code: string; head_officer: string; contact: string; description: string; officers: number; open_work_orders: number; completed_work_orders: number; open_complaints: number; fleet_vehicles: number; completion_rate: number; [k: string]: unknown }
interface CityLayers {
  road_health: { id: string; name: string; polyline: [number, number][]; health: number; risk_level: string; district: string }[]
  traffic: { road_id: string; road: string; density: number; level: string }[]
  infrastructure: { id: string; code: string; name: string; lat: number; lng: number; condition: string }[]
  complaints: { id: string; ref: string; title: string; lat: number; lng: number; priority: string }[]
  emergencies: { id: string; ref: string; type: string; lat: number; lng: number; severity: string }[]
  cameras: { id: string; code: string; name: string; lat: number; lng: number; status: string }[]
}

// ================================================================ MANAGE COMMAND CENTER

const MANAGE_SECTIONS = [
  { title: 'Live City Dashboard', desc: 'Interactive Chennai map with 6 toggleable operational layers', to: '/manage/city',
    icon: 'M3 21V10h4V3h6v7h4v5h4v6H3zm6-11h2V5H9v5z' },
  { title: 'Government Departments', desc: 'Traffic Police, Municipality, Transport, Emergency & Smart City', to: '/manage/departments',
    icon: 'M12 2 2 8h20L12 2zM4 10v8H2v2h20v-2h-2v-8h-3v8h-3v-8h-4v8H7v-8H4z' },
  { title: 'Fleet Management', desc: 'Police vehicles, ambulances, inspection & maintenance units', to: '/manage/fleet',
    icon: 'M5 11l1.5-4.5A2 2 0 0 1 8.4 5h7.2a2 2 0 0 1 1.9 1.5L19 11v7h-2v-1H7v1H5v-7zm2.5-1h9l-1-3h-7l-1 3zM7 14.5A1.5 1.5 0 1 0 8.5 13 1.5 1.5 0 0 0 7 14.5zm8.5 0A1.5 1.5 0 1 0 17 13a1.5 1.5 0 0 0-1.5 1.5z' },
  { title: 'Asset Management', desc: 'Roads, signals, street lights, CCTV, bridges & barriers', to: '/manage/assets',
    icon: 'M3 21V8l7-5 7 5v13h-4v-6H7v6H3zM17 21h4v-9l-4-3v12z' },
  { title: 'User Management', desc: '6 roles with permissions, profiles and audit logging', to: '/manage/users',
    icon: 'M12 12a5 5 0 1 0-5-5 5 5 0 0 0 5 5zm0 2c-5 0-9 2-9 5v3h18v-3c0-3-4-5-9-5z' },
  { title: 'Reports & Analytics', desc: 'Department, performance, asset & government reports', to: '/manage/analytics',
    icon: 'M6 2h9l5 5v15H6V2zm8 1.5V8h4.5L14 3.5zM8 12h8v2H8v-2zm0 4h8v2H8v-2z' },
]

export function ManageOverview() {
  const navigate = useNavigate()
  const { data: s } = usePolling<ManageStats>(() => govApi.get('/gov/manage/stats'), 30000)
  const { data: depts } = usePolling<Dept[]>(() => govApi.get('/gov/manage/departments'), 60000)

  const statusFor = (title: string): { label: string; cls: string } => {
    if (!s) return { label: '—', cls: 'gov-badge-neutral' }
    if (title.startsWith('Live City')) return s.live_alerts > 0 ? { label: `${s.live_alerts} Live Alerts`, cls: 'gov-badge-warn' } : { label: 'Nominal', cls: 'gov-badge-ok' }
    if (title.startsWith('Government Departments')) return { label: `${s.departments} Departments`, cls: 'gov-badge-info' }
    if (title.startsWith('Fleet')) return { label: `${s.vehicles} Vehicles`, cls: 'gov-badge-info' }
    if (title.startsWith('Asset')) return { label: `${s.assets} Assets`, cls: 'gov-badge-info' }
    if (title.startsWith('User')) return { label: `${s.officers} Officers`, cls: 'gov-badge-info' }
    return { label: 'Live', cls: 'gov-badge-ok' }
  }

  const avgCompletion = depts?.length
    ? Math.round(depts.reduce((a, d) => a + d.completion_rate, 0) / depts.length)
    : null

  return (
    <div className="gov-page-in">
      <PageHeader
        crumbs={[{ label: 'Command Center', to: '/' }, { label: 'Manage' }]}
        title="MANAGE COMMAND CENTER"
        description="Operational management of all Government resources — departments, fleet, assets, access and reporting — from one place."
      />
      <div className="space-y-4 p-5">
        <div className="gov-stagger gov-responsive-grid grid grid-cols-7 gap-3">
          {[
            { label: 'Roads', value: s?.roads ?? '—', tone: 'text-gov-text' },
            { label: 'Vehicles', value: s?.vehicles ?? '—', tone: 'text-cyan-400' },
            { label: 'Departments', value: s?.departments ?? '—', tone: 'text-gov-text' },
            { label: 'Assets', value: s?.assets ?? '—', tone: 'text-gov-text' },
            { label: 'Officers', value: s?.officers ?? '—', tone: 'text-gov-text' },
            { label: 'Cameras', value: s?.cameras ?? '—', tone: 'text-emerald-400' },
            { label: 'Dept Performance', value: avgCompletion != null ? `${avgCompletion}%` : '—', tone: 'text-blue-400' },
          ].map((st) => (
            <div key={st.label} className="gov-card px-3 py-2.5">
              <div className="gov-section-title text-[9px]">{st.label}</div>
              <div className={`mt-1 text-[19px] font-semibold tabular-nums leading-none ${st.tone}`}>{st.value}</div>
            </div>
          ))}
        </div>

        <div>
          <div className="gov-section-title mb-2">Select Management Section</div>
          <div className="gov-stagger gov-responsive-grid grid grid-cols-3 gap-3">
            {MANAGE_SECTIONS.map((m) => {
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

// ================================================================ Live City Dashboard

export function CityDashboard() {
  const { data: layers } = usePolling<CityLayers>(() => govApi.get('/gov/manage/city-layers'), 20000)
  const { data: fleet } = usePolling<Vehicle[]>(() => govApi.get('/gov/manage/fleet'), 8000)

  const mapLayers = useMemo<MapLayerDef[]>(() => {
    if (!layers) return []
    return [
      { key: 'infrastructure', label: 'Infrastructure', color: '#f97316', markers: layers.infrastructure.map((a) => ({ id: `i-${a.id}`, lat: a.lat, lng: a.lng, severity: a.condition === 'critical' ? 'critical' : 'high', searchText: `${a.code} ${a.name}`, popup: <div><b>{a.code}</b> {a.name}<br />Condition: {a.condition}</div> })) },
      { key: 'complaints', label: 'Complaints', color: '#F59E0B', markers: layers.complaints.map((c) => ({ id: `c-${c.id}`, lat: c.lat, lng: c.lng, severity: c.priority, searchText: `${c.ref} ${c.title}`, popup: <div><b>{c.ref}</b><br />{c.title}</div> })) },
      { key: 'emergency', label: 'Emergency', color: '#DC2626', markers: layers.emergencies.map((e) => ({ id: `e-${e.id}`, lat: e.lat, lng: e.lng, severity: e.severity, pulse: true, searchText: `${e.ref} ${titleCase(e.type)}`, popup: <div><b>{e.ref}</b> · {titleCase(e.type)}</div> })) },
      { key: 'cameras', label: 'CCTV Cameras', color: '#F5A623', markers: layers.cameras.map((c) => ({ id: `cam-${c.id}`, lat: c.lat, lng: c.lng, camera: true, color: c.status === 'online' ? '#F5A623' : '#64748b', searchText: `${c.code} ${c.name}`, popup: <div><b>{c.code}</b> {c.name}<br />{c.status}</div> })), defaultOn: false },
      { key: 'fleet', label: 'Fleet (Live GPS)', color: '#22d3ee', markers: (fleet ?? []).map((v) => ({ id: `v-${v.id}`, lat: v.lat, lng: v.lng, color: { ambulance: '#DC2626', police: '#F5A623', bus: '#F59E0B', inspection: '#22d3ee' }[v.vehicle_type] ?? '#22d3ee', label: v.vehicle_type[0].toUpperCase(), searchText: `${v.reg_no} ${v.current_route}`, popup: <div><b>{v.reg_no}</b> · {titleCase(v.vehicle_type)}<br />{v.current_route}<br />{v.speed_kph.toFixed(0)} km/h · fuel {v.fuel_pct}%</div> })) },
    ]
  }, [layers, fleet])

  const polylines = useMemo(() => {
    const riskColor: Record<string, string> = { low: '#22c55e', medium: '#F59E0B', high: '#f97316', critical: '#DC2626' }
    return (layers?.road_health ?? []).map((r) => ({
      id: r.id, positions: r.polyline, color: riskColor[r.risk_level] ?? '#22c55e',
      popup: <div><b>{r.name}</b><br />{r.district} · health {r.health}/100 · {r.risk_level} risk</div>,
    }))
  }, [layers])

  return (
    <div className="gov-page-in">
      <PageHeader
        crumbs={[{ label: 'Command Center', to: '/' }, { label: 'Manage', to: '/manage' }, { label: 'Live City Dashboard' }]}
        title="Live City Dashboard"
        description="Unified Chennai overview — road health polylines colored by risk, with toggleable layers for infrastructure, complaints, emergencies, cameras and live fleet GPS."
      />
      <div className="p-5">
        <MapView height="calc(100vh - 260px)" layers={mapLayers} polylines={polylines} />
      </div>
    </div>
  )
}

// ================================================================ Departments

export function Departments() {
  const { data: depts } = usePolling<Dept[]>(() => govApi.get('/gov/manage/departments'), 60000)
  return (
    <div className="gov-page-in">
      <PageHeader
        crumbs={[{ label: 'Command Center', to: '/' }, { label: 'Manage', to: '/manage' }, { label: 'Departments' }]}
        title="Government Departments"
        description="Each department has its own workload dashboard: status, active tasks, pending tasks, completed tasks and performance."
        actions={<ExportMenu buildSpec={() => ({
          title: 'Department Performance Report', subtitle: 'Manage Module — Greater Chennai', filename: 'department-report',
          tables: [{ title: 'Departments', columns: ['Department', 'Head', 'Officers', 'Open WO', 'Done WO', 'Open Complaints', 'Completion %'],
            rows: (depts ?? []).map((d) => [d.name, d.head_officer, d.officers, d.open_work_orders, d.completed_work_orders, d.open_complaints, d.completion_rate]) }],
        })} />}
      />
      <div className="gov-stagger gov-responsive-grid grid grid-cols-3 gap-4 p-5">
        {(depts ?? []).map((d) => (
          <div key={d.id} className="gov-card gov-card-hover p-4">
            <div className="flex items-center justify-between">
              <div className="text-[14px] font-semibold text-gov-text">{d.name}</div>
              <span className="gov-badge gov-badge-info">{d.code}</span>
            </div>
            <p className="mt-1 text-[11.5px] text-gov-muted">{d.description}</p>
            <div className="mt-2 text-[11.5px] text-gov-faint">{d.head_officer} · {d.contact}</div>

            {/* Performance bar */}
            <div className="mt-3">
              <div className="flex items-center justify-between text-[10.5px] text-gov-faint">
                <span>Task completion</span>
                <span className={`font-semibold tabular-nums ${d.completion_rate >= 70 ? 'text-emerald-400' : d.completion_rate >= 40 ? 'text-amber-400' : 'text-red-400'}`}>{d.completion_rate}%</span>
              </div>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-gov-line">
                <div className="h-full rounded-full transition-all" style={{ width: `${d.completion_rate}%`, background: d.completion_rate >= 70 ? '#22c55e' : d.completion_rate >= 40 ? '#F59E0B' : '#DC2626' }} />
              </div>
            </div>

            <div className="mt-3 grid grid-cols-3 gap-2">
              {[
                { l: 'Active Tasks', v: d.open_work_orders }, { l: 'Pending', v: d.open_complaints }, { l: 'Completed', v: d.completed_work_orders },
                { l: 'Officers', v: d.officers }, { l: 'Fleet', v: d.fleet_vehicles }, { l: 'Status', v: 'Active' },
              ].map((m) => (
                <div key={m.l} className="rounded-md border border-gov-line bg-gov-surface px-2 py-1.5 text-center">
                  <div className="text-[9.5px] uppercase tracking-wide text-gov-faint">{m.l}</div>
                  <div className="text-[14px] font-semibold tabular-nums text-gov-text">{m.v}</div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

// ================================================================ Fleet

export function Fleet() {
  const { data: fleet } = usePolling<Vehicle[]>(() => govApi.get('/gov/manage/fleet'), 5000)
  const [selected, setSelected] = useState<Vehicle | null>(null)
  const typeColor: Record<string, string> = { ambulance: '#DC2626', police: '#F5A623', bus: '#F59E0B', inspection: '#22d3ee' }
  return (
    <div className="gov-page-in">
      <PageHeader
        crumbs={[{ label: 'Command Center', to: '/' }, { label: 'Manage', to: '/manage' }, { label: 'Fleet' }]}
        title="Fleet Management"
        description="Government vehicles with live status, assignment, availability, location and driver. Working prototype: simulated GPS along real Chennai corridors (5s refresh); GPS-device integration is provisioned."
      />
      <div className="gov-responsive-grid grid grid-cols-5 gap-4 p-5">
        <div className="col-span-3">
          <MapView height={520} markers={(fleet ?? []).map((v) => ({
            id: v.id, lat: v.lat, lng: v.lng, color: typeColor[v.vehicle_type] ?? '#22d3ee', label: v.vehicle_type[0].toUpperCase(),
            searchText: `${v.reg_no} ${v.current_route} ${v.driver_name}`,
            popup: <div><b>{v.reg_no}</b> · {titleCase(v.vehicle_type)}<br />Driver: {v.driver_name}<br />Route: {v.current_route}<br />{v.speed_kph.toFixed(0)} km/h · Fuel {v.fuel_pct}% · Health {v.health_pct}%</div>,
          }))} />
        </div>
        <div className="col-span-2">
          <DataTable rows={fleet ?? []} pageSize={10} searchKeys={['reg_no', 'driver_name', 'current_route']} onRowClick={setSelected}
            filters={[
              { key: 'vehicle_type', label: 'Type', options: ['ambulance', 'police', 'bus', 'inspection'].map((v) => ({ value: v, label: titleCase(v) })) },
              { key: 'status', label: 'Status', options: ['on_duty', 'idle', 'maintenance'].map((v) => ({ value: v, label: titleCase(v) })) },
            ]}
            columns={[
              { key: 'reg_no', header: 'Vehicle' },
              { key: 'vehicle_type', header: 'Type', render: (r) => titleCase(r.vehicle_type) },
              { key: 'driver_name', header: 'Driver' },
              { key: 'speed_kph', header: 'Speed', align: 'right', render: (r) => `${(r.speed_kph as number).toFixed(0)}` },
              { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
            ]} />
        </div>
      </div>

      <DetailDrawer
        open={selected !== null}
        onClose={() => setSelected(null)}
        title={selected ? `${selected.reg_no} — ${titleCase(selected.vehicle_type)}` : ''}
        subtitle={selected?.current_route}
      >
        {selected && (
          <div className="space-y-4">
            <div className="flex items-center gap-2"><StatusBadge status={selected.status} /></div>
            <div>
              <DetailRow label="Driver">{selected.driver_name}</DetailRow>
              <DetailRow label="Current Assignment">{selected.current_route}</DetailRow>
              <DetailRow label="Speed"><span className="tabular-nums">{selected.speed_kph.toFixed(0)} km/h</span></DetailRow>
              <DetailRow label="Fuel"><span className="tabular-nums">{selected.fuel_pct}%</span></DetailRow>
              <DetailRow label="Vehicle Health"><span className="tabular-nums">{selected.health_pct}%</span></DetailRow>
              <DetailRow label="Location"><span className="tabular-nums">{selected.lat.toFixed(4)}, {selected.lng.toFixed(4)}</span></DetailRow>
              <DetailRow label="Availability">{selected.status === 'idle' ? 'Available for dispatch' : selected.status === 'on_duty' ? 'On assignment' : 'In workshop'}</DetailRow>
            </div>
          </div>
        )}
      </DetailDrawer>
    </div>
  )
}

// ================================================================ Assets

export function Assets() {
  const { data: assets } = usePolling<Asset[]>(() => govApi.get('/gov/manage/assets'), 60000)
  const [selected, setSelected] = useState<Asset | null>(null)
  return (
    <div className="gov-page-in">
      <PageHeader
        crumbs={[{ label: 'Command Center', to: '/' }, { label: 'Manage', to: '/manage' }, { label: 'Assets' }]}
        title="Asset Management"
        description="Roads, traffic signals, street lights, CCTV cameras, bridges and barriers — each with condition, last maintenance and assigned department."
        actions={<ExportMenu buildSpec={() => ({
          title: 'Asset Register Report', subtitle: 'Manage Module — Greater Chennai', filename: 'asset-report',
          tables: [{ title: 'Assets', columns: ['ID', 'Name', 'Type', 'Condition', 'Status', 'Last Inspection'],
            rows: (assets ?? []).map((a) => [a.asset_code, a.name, titleCase(a.asset_type), a.condition, a.status, a.last_inspection_at ? formatDateTime(a.last_inspection_at) : '—']) }],
        })} />}
      />
      <div className="p-5">
        <DataTable rows={assets ?? []} pageSize={12} searchKeys={['asset_code', 'name']} onRowClick={setSelected}
          filters={[
            { key: 'asset_type', label: 'Type', options: ['traffic_signal', 'street_light', 'cctv_camera', 'bridge', 'guard_rail', 'road_sign'].map((v) => ({ value: v, label: titleCase(v) })) },
            { key: 'condition', label: 'Condition', options: ['good', 'fair', 'poor', 'critical'].map((v) => ({ value: v, label: titleCase(v) })) },
          ]}
          columns={[
            { key: 'asset_code', header: 'Asset ID' },
            { key: 'name', header: 'Name' },
            { key: 'asset_type', header: 'Type', render: (r) => titleCase(r.asset_type) },
            { key: 'condition', header: 'Condition', render: (r) => <StatusBadge status={r.condition} /> },
            { key: 'last_inspection_at', header: 'Last Maintenance', render: (r) => r.last_inspection_at ? formatDateTime(r.last_inspection_at as string) : '—' },
            { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
          ]} />
      </div>

      <DetailDrawer
        open={selected !== null}
        onClose={() => setSelected(null)}
        title={selected ? `${selected.asset_code} — ${selected.name}` : ''}
        subtitle={selected ? titleCase(selected.asset_type) : undefined}
      >
        {selected && (
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <StatusBadge status={selected.condition} />
              <StatusBadge status={selected.status} />
            </div>
            <div>
              <DetailRow label="Installed">{selected.install_year}</DetailRow>
              <DetailRow label="GPS"><span className="tabular-nums">{selected.lat.toFixed(4)}, {selected.lng.toFixed(4)}</span></DetailRow>
              <DetailRow label="Last Maintenance">{selected.last_inspection_at ? formatDateTime(selected.last_inspection_at) : 'No record'}</DetailRow>
              <DetailRow label="Assigned Department">
                {{ traffic_signal: 'Traffic Police', street_light: 'GCC', cctv_camera: 'Smart City Dept', bridge: 'PWD', guard_rail: 'PWD', road_sign: 'Road Transport' }[selected.asset_type] ?? 'PWD'}
              </DetailRow>
            </div>
            <div>
              <div className="gov-section-title mb-2">Maintenance History</div>
              <div className="space-y-2">
                {selected.maintenance_history.length === 0 && <p className="text-[12px] text-gov-muted">No maintenance recorded.</p>}
                {selected.maintenance_history.map((h, i) => (
                  <div key={i} className="rounded-md border border-gov-line bg-gov-surface px-3 py-2 text-[12px]">
                    <div className="flex justify-between"><span className="text-gov-text">{h.work}</span><span className="tabular-nums text-gov-faint">₹{h.cost.toLocaleString('en-IN')}</span></div>
                    <div className="text-[10.5px] text-gov-faint">{h.at}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </DetailDrawer>
    </div>
  )
}

// ================================================================ Users

export function Users() {
  const { data: users } = usePolling<{ id: string; username: string; full_name: string; role: string; role_label: string; designation: string; department: string; email: string; status: string; last_login_at: string | null; [k: string]: unknown }[]>(
    () => govApi.get('/gov/manage/users'), 60000)
  const PERMS: Record<string, string[]> = {
    admin: ['Full system access', 'User management', 'All reports', 'Settings'],
    officer: ['Department dashboard', 'Approve recommendations', 'Assign work orders'],
    engineer: ['Work orders', 'Asset inspections', 'Repair updates'],
    operator: ['Live monitoring', 'Register incidents', 'Dispatch coordination'],
    viewer: ['Read-only dashboards', 'View reports'],
  }
  return (
    <div className="gov-page-in">
      <PageHeader
        crumbs={[{ label: 'Command Center', to: '/' }, { label: 'Manage', to: '/manage' }, { label: 'Users' }]}
        title="User Management"
        description="Role-based access control — Administrator, Officer, Engineer, Operator and Viewer roles with per-role permissions and audit logging."
      />
      <div className="space-y-4 p-5">
        <DataTable rows={users ?? []} pageSize={10} searchKeys={['full_name', 'username', 'designation', 'department']}
          filters={[{ key: 'role', label: 'Role', options: ['admin', 'officer', 'engineer', 'operator', 'viewer'].map((v) => ({ value: v, label: titleCase(v) })) }]}
          columns={[
            { key: 'full_name', header: 'Officer' },
            { key: 'username', header: 'Username', render: (r) => <span className="font-mono text-[12px]">{r.username}</span> },
            { key: 'role_label', header: 'Role', render: (r) => <span className="gov-badge gov-badge-info">{r.role_label}</span> },
            { key: 'department', header: 'Department' },
            { key: 'designation', header: 'Designation' },
            { key: 'last_login_at', header: 'Last Login', render: (r) => r.last_login_at ? formatDateTime(r.last_login_at as string) : 'Never' },
            { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
          ]} />
        <div className="gov-stagger gov-responsive-grid grid grid-cols-5 gap-3">
          {Object.entries(PERMS).map(([role, perms]) => (
            <div key={role} className="gov-card p-3.5">
              <div className="text-[12.5px] font-semibold text-gov-text">{titleCase(role)}</div>
              <ul className="mt-2 space-y-1">
                {perms.map((p) => <li key={p} className="flex items-center gap-1.5 text-[11px] text-gov-muted"><span className="gov-dot bg-emerald-400" />{p}</li>)}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

// ================================================================ Analytics & Reports

interface ManageAnalyticsData {
  fleet_by_type: { type: string; count: number }[]
  fleet_health: { reg_no: string; health: number; fuel: number }[]
  asset_condition: { condition: string; count: number }[]
  camera_coverage: { district: string; cameras: number }[]
  dept_completion: { department: string; total: number; completed: number }[]
}

export function ManageAnalytics() {
  const { data: a } = usePolling<ManageAnalyticsData>(() => govApi.get('/gov/manage/analytics'), 120000)
  const { data: depts } = usePolling<Dept[]>(() => govApi.get('/gov/manage/departments'), 120000)
  const { data: assets } = usePolling<Asset[]>(() => govApi.get('/gov/manage/assets'), 120000)
  const { data: fleet } = usePolling<Vehicle[]>(() => govApi.get('/gov/manage/fleet'), 60000)

  const reportSpecs = [
    { name: 'Department Reports', desc: 'Workload & completion by department.', build: () => ({
      title: 'Department Report', subtitle: 'Manage Module — Greater Chennai', filename: 'department-report',
      tables: [{ title: 'Departments', columns: ['Department', 'Officers', 'Open WO', 'Done WO', 'Completion %'],
        rows: (depts ?? []).map((d) => [d.name, d.officers, d.open_work_orders, d.completed_work_orders, d.completion_rate]) }] }) },
    { name: 'Performance Reports', desc: 'Fleet health & utilisation.', build: () => ({
      title: 'Fleet Performance Report', subtitle: 'Manage Module — Greater Chennai', filename: 'fleet-report',
      tables: [{ title: 'Fleet', columns: ['Vehicle', 'Type', 'Driver', 'Fuel %', 'Health %', 'Status'],
        rows: (fleet ?? []).map((v) => [v.reg_no, v.vehicle_type, v.driver_name, v.fuel_pct, v.health_pct, v.status]) }] }) },
    { name: 'Asset Reports', desc: 'Condition register for all assets.', build: () => ({
      title: 'Asset Report', subtitle: 'Manage Module — Greater Chennai', filename: 'asset-report',
      tables: [{ title: 'Assets', columns: ['ID', 'Name', 'Type', 'Condition', 'Status'],
        rows: (assets ?? []).map((x) => [x.asset_code, x.name, titleCase(x.asset_type), x.condition, x.status]) }] }) },
    { name: 'Government Reports', desc: 'Combined operations summary.', build: () => ({
      title: 'Government Operations Report', subtitle: 'Manage Module — Greater Chennai', filename: 'government-operations-report',
      summary: [
        { label: 'Departments', value: String(depts?.length ?? 0) },
        { label: 'Fleet vehicles', value: String(fleet?.length ?? 0) },
        { label: 'Assets', value: String(assets?.length ?? 0) },
      ],
      tables: [{ title: 'Department Summary', columns: ['Department', 'Completion %'],
        rows: (depts ?? []).map((d) => [d.name, d.completion_rate]) }] }) },
  ]

  return (
    <div className="gov-page-in">
      <PageHeader
        crumbs={[{ label: 'Command Center', to: '/' }, { label: 'Manage', to: '/manage' }, { label: 'Reports & Analytics' }]}
        title="Reports & Analytics"
        description="Fleet, asset, camera coverage and department performance — with exportable government reports."
      />
      <div className="space-y-4 p-5">
        <div className="gov-stagger gov-responsive-grid grid grid-cols-4 gap-4">
          {reportSpecs.map((s) => (
            <div key={s.name} className="gov-card gov-card-hover p-4">
              <div className="text-[14px] font-semibold text-gov-text">{s.name}</div>
              <p className="mt-1 text-[11.5px] text-gov-muted">{s.desc}</p>
              <div className="mt-3"><ExportMenu buildSpec={s.build} /></div>
            </div>
          ))}
        </div>
        <div className="gov-responsive-grid grid grid-cols-2 gap-4">
          <ChartCard title="Fleet by Type"><GovPieChart data={(a?.fleet_by_type ?? []).map((r) => ({ ...r, type: titleCase(r.type) }))} nameKey="type" valueKey="count" /></ChartCard>
          <ChartCard title="Lowest Vehicle Health" sub="Bottom 10 vehicles"><GovBarChart data={a?.fleet_health ?? []} xKey="reg_no" series={[{ key: 'health', label: 'Health %', color: '#22c55e' }, { key: 'fuel', label: 'Fuel %', color: '#F59E0B' }]} /></ChartCard>
          <ChartCard title="Asset Condition"><GovPieChart data={(a?.asset_condition ?? []).map((r) => ({ ...r, condition: titleCase(r.condition) }))} nameKey="condition" valueKey="count" /></ChartCard>
          <ChartCard title="Camera Coverage by Zone"><GovBarChart data={a?.camera_coverage ?? []} xKey="district" series={[{ key: 'cameras', label: 'Cameras' }]} /></ChartCard>
        </div>
      </div>
    </div>
  )
}

export function ManageSettings() {
  return (
    <SettingsPage module="Manage" groups={[
      { title: 'Fleet', fields: [
        { key: 'gps_interval', label: 'GPS Refresh (seconds)', type: 'number', default: 5 },
        { key: 'fuel_alert', label: 'Low Fuel Alert (%)', type: 'number', default: 15 },
      ]},
      { title: 'Assets & Access', fields: [
        { key: 'inspection_cycle', label: 'Inspection Cycle (days)', type: 'number', default: 90 },
        { key: 'audit_log', label: 'Audit Logging', type: 'toggle', default: true },
        { key: 'session_hours', label: 'Session Duration (hours)', type: 'number', default: 8 },
      ]},
    ]} />
  )
}
