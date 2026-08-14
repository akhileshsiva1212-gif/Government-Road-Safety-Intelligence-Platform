import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { govApi } from '../lib/govApi'

export interface PlatformNotification {
  id: string
  category: string
  title: string
  body: string
  severity: string
  channel: string
  read: boolean
  link: string
  created_at: string
}

const CATEGORY_DOT: Record<string, string> = {
  emergency: '#ef4444',
  complaint: '#f97316',
  repair: '#FBBF24',
  traffic: '#eab308',
  weather: '#22d3ee',
  system: '#8b98ab',
}

function timeAgo(iso: string): string {
  const ms = Date.now() - new Date(iso).getTime()
  const mins = Math.floor(ms / 60000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins}m ago`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours}h ago`
  return `${Math.floor(hours / 24)}d ago`
}

/** Bell + dropdown fed by the central notification system (polls every 30s). */
export function NotificationsDropdown() {
  const [open, setOpen] = useState(false)
  const [items, setItems] = useState<PlatformNotification[]>([])
  const boxRef = useRef<HTMLDivElement>(null)
  const navigate = useNavigate()

  async function refresh() {
    try {
      setItems(await govApi.get<PlatformNotification[]>('/gov/respond/notifications?limit=30'))
    } catch {
      /* auth redirect handles expiry; leave list as-is on transient errors */
    }
  }

  useEffect(() => {
    refresh()
    const t = setInterval(refresh, 30_000)
    return () => clearInterval(t)
  }, [])

  useEffect(() => {
    function onDocClick(e: MouseEvent) {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onDocClick)
    return () => document.removeEventListener('mousedown', onDocClick)
  }, [])

  const unread = items.filter((n) => !n.read).length

  return (
    <div ref={boxRef} className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        className="relative rounded-md border border-gov-line bg-gov-surface p-2 text-gov-muted transition-colors hover:text-gov-text"
        aria-label="Notifications"
      >
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
          <path d="M13.7 21a2 2 0 0 1-3.4 0" />
        </svg>
        {unread > 0 && (
          <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-gov-crit px-1 text-[9px] font-bold text-white">
            {unread > 99 ? '99+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="gov-card absolute right-0 top-11 z-50 w-[400px] overflow-hidden">
          <div className="flex items-center justify-between border-b border-gov-line px-4 py-2.5">
            <span className="text-[12.5px] font-semibold text-gov-text">Notifications</span>
            <button
              onClick={async () => {
                await govApi.post('/gov/respond/notifications/read-all')
                refresh()
              }}
              className="text-[11px] text-blue-400 hover:text-blue-300"
            >
              Mark all read
            </button>
          </div>
          <div className="gov-scroll max-h-[380px] overflow-y-auto">
            {items.length === 0 && (
              <div className="px-4 py-6 text-[12px] text-gov-muted">No notifications yet.</div>
            )}
            {items.map((n) => (
              <button
                key={n.id}
                onClick={async () => {
                  if (!n.read) await govApi.post(`/gov/respond/notifications/${n.id}/read`).catch(() => undefined)
                  setOpen(false)
                  if (n.link) navigate(n.link)
                  refresh()
                }}
                className={`flex w-full items-start gap-3 border-b border-gov-line/50 px-4 py-2.5 text-left transition-colors hover:bg-white/5 ${
                  n.read ? 'opacity-60' : ''
                }`}
              >
                <span
                  className="gov-dot mt-1.5 shrink-0"
                  style={{ background: CATEGORY_DOT[n.category] ?? '#8b98ab' }}
                />
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="truncate text-[12.5px] font-medium text-gov-text">{n.title}</span>
                    <span className="shrink-0 text-[10.5px] text-gov-faint">{timeAgo(n.created_at)}</span>
                  </span>
                  <span className="mt-0.5 block text-[11.5px] leading-snug text-gov-muted">{n.body}</span>
                  <span className="mt-1 flex items-center gap-1.5">
                    <span className="gov-badge gov-badge-neutral">{n.category}</span>
                    <span className={`gov-badge ${
                      { low: 'gov-badge-ok', medium: 'gov-badge-warn', high: 'gov-badge-orange', critical: 'gov-badge-crit' }[n.severity] ?? 'gov-badge-neutral'
                    }`}>{n.severity}</span>
                    {!n.read && <span className="gov-badge gov-badge-info">New</span>}
                  </span>
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
