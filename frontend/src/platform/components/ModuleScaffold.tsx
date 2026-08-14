import { PageHeader } from './PageHeader'
import { StatCard } from './StatCard'
import { ModuleCard } from './ModuleCard'

/** Generic module overview: stats row + operational module cards. */
export function ModuleOverview({
  module,
  title,
  description,
  stats,
  cards,
  children,
}: {
  module: string
  title: string
  description: string
  stats: Array<{ label: string; value: string | number; tone?: 'neutral' | 'ok' | 'warn' | 'crit' | 'accent'; sub?: string }>
  cards: Array<{ title: string; description: string; to: string; status?: string; alerts?: number; metrics?: Array<{ label: string; value: string | number }> }>
  children?: React.ReactNode
}) {
  return (
    <div>
      <PageHeader crumbs={[{ label: 'Home', to: '/' }, { label: module }]} title={title} description={description} />
      <div className="space-y-4 p-5">
        <div className="grid gap-3" style={{ gridTemplateColumns: `repeat(${Math.min(stats.length, 7)}, minmax(0,1fr))` }}>
          {stats.map((s) => (
            <StatCard key={s.label} label={s.label} value={s.value} tone={s.tone} sub={s.sub} />
          ))}
        </div>
        <div>
          <div className="gov-section-title mb-2">Operational Modules</div>
          <div className="grid grid-cols-3 gap-3">
            {cards.map((c) => (
              <ModuleCard key={c.title} lastUpdated="just now" {...c} />
            ))}
          </div>
        </div>
        {children}
      </div>
    </div>
  )
}

/** Generic settings page: grouped controls persisted to localStorage. */
export function SettingsPage({
  module,
  groups,
}: {
  module: string
  groups: Array<{
    title: string
    fields: Array<{ key: string; label: string; type: 'number' | 'select' | 'toggle'; options?: string[]; default: string | number | boolean; help?: string }>
  }>
}) {
  const storageKey = `grsip_settings_${module.toLowerCase()}`
  const stored = JSON.parse(localStorage.getItem(storageKey) ?? '{}')
  function save(key: string, value: unknown) {
    const next = { ...JSON.parse(localStorage.getItem(storageKey) ?? '{}'), [key]: value }
    localStorage.setItem(storageKey, JSON.stringify(next))
  }
  return (
    <div>
      <PageHeader
        crumbs={[{ label: 'Home', to: '/' }, { label: module, to: `/${module.toLowerCase()}` }, { label: 'Settings' }]}
        title={`${module} Settings`}
        description="Configuration is applied to this operator console."
      />
      <div className="grid max-w-4xl grid-cols-2 gap-4 p-5">
        {groups.map((g) => (
          <div key={g.title} className="gov-card p-4">
            <div className="gov-section-title">{g.title}</div>
            <div className="mt-3 space-y-3">
              {g.fields.map((f) => (
                <div key={f.key} className="flex items-center justify-between gap-3">
                  <div>
                    <div className="text-[12.5px] text-gov-text">{f.label}</div>
                    {f.help && <div className="text-[10.5px] text-gov-faint">{f.help}</div>}
                  </div>
                  {f.type === 'toggle' ? (
                    <input type="checkbox" defaultChecked={Boolean(stored[f.key] ?? f.default)} className="h-4 w-4 accent-blue-500"
                      onChange={(e) => save(f.key, e.target.checked)} />
                  ) : f.type === 'select' ? (
                    <select defaultValue={String(stored[f.key] ?? f.default)} className="gov-input w-40" onChange={(e) => save(f.key, e.target.value)}>
                      {f.options?.map((o) => <option key={o}>{o}</option>)}
                    </select>
                  ) : (
                    <input type="number" defaultValue={Number(stored[f.key] ?? f.default)} className="gov-input w-28"
                      onChange={(e) => save(f.key, Number(e.target.value))} />
                  )}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
