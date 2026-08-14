import { useNavigate } from 'react-router-dom'
import { StatusBadge } from './Badges'

/** Optional icons for operational-module cards (keyed by title keywords). */
const CARD_ICONS: Array<{ match: RegExp; d: string }> = [
  { match: /road/i, d: 'M4 20 10 4h4l6 16h-4l-1.2-3.6H9.2L8 20H4zm6.4-7h3.2L12 8.4 10.4 13z' },
  { match: /traffic/i, d: 'M12 2a3 3 0 0 1 3 3h2v3h-2v2h2v3h-2v2h2v3h-2a3 3 0 0 1-6 0H7v-3h2v-2H7v-3h2V8H7V5h2a3 3 0 0 1 3-3z' },
  { match: /infra|asset/i, d: 'M3 21V8l7-5 7 5v13h-4v-6H7v6H3zM17 21h4v-9l-4-3v12z' },
  { match: /emerg/i, d: 'M12 2 3 14h7l-1 8 9-12h-7l1-8z' },
  { match: /environ|weather/i, d: 'M6 19a4 4 0 1 1 .6-7.96A6 6 0 0 1 18 8a5 5 0 0 1 1 9.9V19H6z' },
  { match: /analytic|trend|performance/i, d: 'M4 20V10h3v10H4zm6.5 0V4h3v16h-3zM17 20v-7h3v7h-3z' },
  { match: /risk/i, d: 'M12 2 1 21h22L12 2zm0 6.5 6.8 11H5.2L12 8.5zM11 11v4h2v-4h-2zm0 5.5v2h2v-2h-2z' },
  { match: /black ?spot/i, d: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm0 5a5 5 0 1 1 0 10 5 5 0 0 1 0-10zm0 3a2 2 0 1 0 0 4 2 2 0 0 0 0-4z' },
  { match: /recommend|policy|insight/i, d: 'M9 21h6v-1H9v1zm3-19a7 7 0 0 0-4 12.7c.6.5 1 1.4 1 2.3h6c0-.9.4-1.8 1-2.3A7 7 0 0 0 12 2z' },
  { match: /report/i, d: 'M6 2h9l5 5v15H6V2zm8 1.5V8h4.5L14 3.5zM8 12h8v2H8v-2zm0 4h8v2H8v-2z' },
  { match: /complaint/i, d: 'M4 4h16v12H7l-3 3V4zm4 4v2h8V8H8z' },
  { match: /work ?order/i, d: 'M22 19l-6.5-6.5a6 6 0 1 0-3 3L19 22l3-3zM6 8a3 3 0 1 1 6 0 3 3 0 0 1-6 0z' },
  { match: /notif/i, d: 'M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9zm-4.3 13a2 2 0 0 1-3.4 0h3.4z' },
  { match: /citizen|engage/i, d: 'M16 11a4 4 0 1 0-8 0 4 4 0 0 0 8 0zm-4 6c-4.4 0-8 1.8-8 4v1h16v-1c0-2.2-3.6-4-8-4z' },
  { match: /incident/i, d: 'M12 2 1 21h22L12 2zm-1 12v-4h2v4h-2zm0 4v-2h2v2h-2z' },
  { match: /fleet|vehicle/i, d: 'M5 11l1.5-4.5A2 2 0 0 1 8.4 5h7.2a2 2 0 0 1 1.9 1.5L19 11v7h-2v-1H7v1H5v-7zm2.5-1h9l-1-3h-7l-1 3zM7 14.5A1.5 1.5 0 1 0 8.5 13 1.5 1.5 0 0 0 7 14.5zm8.5 0A1.5 1.5 0 1 0 17 13a1.5 1.5 0 0 0-1.5 1.5z' },
  { match: /department/i, d: 'M12 2 2 8h20L12 2zM4 10v8H2v2h20v-2h-2v-8h-3v8h-3v-8h-4v8H7v-8H4z' },
  { match: /user|access/i, d: 'M12 12a5 5 0 1 0-5-5 5 5 0 0 0 5 5zm0 2c-5 0-9 2-9 5v3h18v-3c0-3-4-5-9-5z' },
  { match: /city|live/i, d: 'M3 21V10h4V3h6v7h4v5h4v6H3zm6-11h2V5H9v5z' },
  { match: /budget/i, d: 'M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2zm1 15.9V19h-2v-1.1a4 4 0 0 1-3-2.9l2-.5a2 2 0 0 0 2 1.5c1 0 2-.4 2-1.3s-.9-1.2-2.2-1.6C10 12.6 8.5 12 8.5 10a3 3 0 0 1 2.5-2.9V6h2v1.1a3.6 3.6 0 0 1 2.7 2.4l-2 .6A1.8 1.8 0 0 0 12 8.8c-1 0-1.6.5-1.6 1.1s.8 1 2.1 1.4c1.9.5 3.5 1.2 3.5 3.2a3.3 3.3 0 0 1-3 3.4z' },
  { match: /safety ?score/i, d: 'M12 3l8 4v5c0 4.6-3.2 8.4-8 9-4.8-.6-8-4.4-8-9V7l8-4zm-1.2 11.5-2.3-2.3-1.4 1.4 3.7 3.7 6-6-1.4-1.4-4.6 4.6z' },
  { match: /kpi/i, d: 'M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zm2 12v3h2v-3H7zm4-6v9h2V9h-2zm4 3v6h2v-6h-2z' },
  { match: /setting/i, d: 'M12 8a4 4 0 1 0 4 4 4 4 0 0 0-4-4zm9 4a7.8 7.8 0 0 1-.1 1.2l2 1.6-2 3.4-2.4-1a7.7 7.7 0 0 1-2 1.2l-.4 2.6h-4l-.4-2.6a7.7 7.7 0 0 1-2-1.2l-2.4 1-2-3.4 2-1.6A7.8 7.8 0 0 1 3 12a7.8 7.8 0 0 1 .1-1.2l-2-1.6 2-3.4 2.4 1a7.7 7.7 0 0 1 2-1.2L8 3h4l.4 2.6a7.7 7.7 0 0 1 2 1.2l2.4-1 2 3.4-2 1.6a7.8 7.8 0 0 1 .2 1.2z' },
  { match: /monitor/i, d: 'M12 5c5 0 9 4 10 7-1 3-5 7-10 7S3 15 2 12c1-3 5-7 10-7zm0 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8z' },
]

function iconFor(title: string): string {
  return CARD_ICONS.find((c) => c.match.test(title))?.d ?? 'M4 4h16v16H4z'
}

/**
 * Operational-module card shown on module command centers. The ENTIRE card is
 * clickable (no "Open Module" button) and carries icon, description, status
 * and hover/press animation.
 */
export function ModuleCard({
  title,
  description,
  to,
  status = 'operational',
  lastUpdated,
  alerts,
  metrics,
}: {
  title: string
  description: string
  to: string
  status?: string
  lastUpdated?: string
  alerts?: number
  metrics?: Array<{ label: string; value: string | number }>
}) {
  const navigate = useNavigate()
  return (
    <div
      role="link"
      tabIndex={0}
      onClick={() => navigate(to)}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); navigate(to) } }}
      className="gov-card gov-card-hover gov-module-card flex flex-col p-4 outline-none focus-visible:ring-2 focus-visible:ring-blue-500/60"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-gov-accentSoft text-blue-400">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
              <path d={iconFor(title)} />
            </svg>
          </span>
          <div>
            <h3 className="text-[14px] font-semibold text-gov-text">{title}</h3>
            <p className="mt-1 text-[11.5px] leading-snug text-gov-muted">{description}</p>
          </div>
        </div>
        <StatusBadge status={status} />
      </div>

      {metrics && metrics.length > 0 && (
        <div className="mt-3 grid grid-cols-2 gap-2">
          {metrics.map((m) => (
            <div key={m.label} className="rounded-md border border-gov-line bg-gov-surface px-2.5 py-1.5">
              <div className="text-[10px] uppercase tracking-wide text-gov-faint">{m.label}</div>
              <div className="text-[15px] font-semibold tabular-nums text-gov-text">{m.value}</div>
            </div>
          ))}
        </div>
      )}

      <div className="mt-auto flex items-center justify-between pt-3">
        <div className="text-[10.5px] text-gov-faint">
          {alerts !== undefined && (
            <span className={alerts > 0 ? 'font-medium text-amber-400' : ''}>
              {alerts} active alert{alerts === 1 ? '' : 's'}
            </span>
          )}
          {alerts !== undefined && lastUpdated && <span> · </span>}
          {lastUpdated && <span>Updated {lastUpdated}</span>}
        </div>
        <span className="flex items-center gap-1 text-[11.5px] font-medium text-blue-400">
          Open
          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <path d="M5 12h14M13 6l6 6-6 6" />
          </svg>
        </span>
      </div>
    </div>
  )
}
