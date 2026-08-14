import { useEffect, useState } from 'react'
import { NavLink, Link } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'

function PlatformMark() {
  return (
    <svg width="36" height="36" viewBox="0 0 32 32" fill="none" aria-hidden>
      <defs>
        <linearGradient id="gm3" x1="0" y1="0" x2="32" y2="32">
          <stop stopColor="#3B82F6"/><stop offset="1" stopColor="#1E3A8A"/>
        </linearGradient>
      </defs>
      <rect x="1" y="1" width="30" height="30" rx="7" fill="url(#gm3)" stroke="rgba(99,132,199,0.4)"/>
      <path d="M16 7l7 3v2H9V10l7-3z" fill="#F0F4FF"/>
      <rect x="10" y="13" width="2.2" height="8" fill="#F0F4FF"/>
      <rect x="14.9" y="13" width="2.2" height="8" fill="#F0F4FF"/>
      <rect x="19.8" y="13" width="2.2" height="8" fill="#F0F4FF"/>
      <rect x="8.5" y="22" width="15" height="2.2" fill="#F0F4FF"/>
    </svg>
  )
}

const ALL_TABS = [
  { to: '/',         label: 'Command Center', end: true,  icon: 'M3 13h8V3H3v10zm0 8h8v-6H3v6zm10 0h8V11h-8v10zm0-18v6h8V3h-8z' },
  { to: '/prevent',  label: 'Prevent',        end: false, icon: 'M12 3l8 4v5c0 4.6-3.2 8.4-8 9-4.8-.6-8-4.4-8-9V7l8-4z' },
  { to: '/monitor',  label: 'Monitor',        end: false, icon: 'M12 5c5 0 9 4 10 7-1 3-5 7-10 7S3 15 2 12c1-3 5-7 10-7zm0 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8z' },
  { to: '/analyze',  label: 'Analyze',        end: false, icon: 'M12 3a9 9 0 1 0 9 9h-9V3z M14 2v8h8a8 8 0 0 0-8-8z' },
  { to: '/respond',  label: 'Respond',        end: false, icon: 'M12 2 3 14h7l-1 8 9-12h-7l1-8z' },
  { to: '/manage',   label: 'Manage',         end: false, icon: 'M3 21V8l7-5 7 5v13h-4v-6H7v6H3z M17 21h4v-9l-4-3v12z' },
  { to: '/improve',  label: 'Improve',        end: false, icon: 'M3 17l6-6 4 4 8-8v5h2V3h-9v2h5l-6 6-4-4-8 8 2 2z' },
]

function HeaderClock() {
  const [now, setNow] = useState(new Date())
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(t)
  }, [])
  return (
    <div className="hidden flex-col items-end leading-tight xl:flex">
      <div className="text-[15px] font-bold tabular-nums text-gov-text">
        {now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
      </div>
      <div className="text-[9px] font-medium uppercase tracking-wider text-gov-faint">
        {now.toLocaleDateString('en-IN', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' })}
      </div>
    </div>
  )
}

function SystemStatus() {
  const [ago, setAgo] = useState(0)
  useEffect(() => {
    const t = setInterval(() => setAgo((s) => (s >= 20 ? 0 : s + 1)), 1000)
    return () => clearInterval(t)
  }, [])
  return (
    <div className="hidden items-center gap-2 rounded-lg border border-gov-line bg-gov-surface px-3 py-1.5 lg:flex">
      <span className="gov-dot gov-dot-live bg-gov-ok" />
      <div className="leading-tight">
        <div className="text-[10.5px] font-semibold text-emerald-400">All Systems Operational</div>
        <div className="text-[8.5px] text-gov-faint">Updated {ago}s ago</div>
      </div>
    </div>
  )
}

/**
 * Fixed two-row command header.
 * Row 1: logo-left | officer-identity-centred | utilities-right (no duplicate name)
 * Row 2: all 7 tabs spread full-width with equal flex-1 slots
 */
export function TopNav({ rightSlot }: { rightSlot?: React.ReactNode }) {
  const { user } = useAuth()
  const initials = user?.full_name?.split(' ').map((n) => n[0]).slice(0, 2).join('') ?? '?'

  return (
    <header
      className="fixed inset-x-0 top-0 z-40"
      style={{ background: 'rgba(6,12,24,0.97)', borderBottom: '1px solid rgba(99,132,199,0.18)', backdropFilter: 'blur(18px)' }}
    >
      {/* ── Row 1: platform identity | officer | utilities ── */}
      <div className="flex h-[60px] items-center gap-4 border-b px-5" style={{ borderColor: 'rgba(99,132,199,0.12)' }}>

        {/* LEFT — logo + platform name */}
        <Link to="/" className="flex shrink-0 items-center gap-3">
          <PlatformMark />
          <div className="hidden leading-tight lg:block">
            <div className="text-[14px] font-bold tracking-wide text-gov-text">
              Government Road Safety Intelligence Platform
            </div>
            <div className="text-[9px] font-semibold uppercase tracking-[0.22em] text-blue-400">
              Powered by NexaSecure AI
            </div>
          </div>
        </Link>

        {/* CENTRE — officer identity (prominent, no duplicate on right) */}
        {user && (
          <div className="mx-auto flex items-center gap-3 rounded-xl border border-gov-line bg-gov-surface px-4 py-2">
            <div
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[14px] font-black text-white shadow-lg"
              style={{ background: 'linear-gradient(135deg,#3B82F6,#1D4ED8)', boxShadow: '0 0 0 2px rgba(59,130,246,0.35), 0 4px 12px rgba(0,0,0,0.4)' }}
            >
              {initials}
            </div>
            <div className="leading-tight">
              <div className="text-[14px] font-bold text-gov-text">{user.full_name}</div>
              <div className="text-[11px] text-gov-muted">{user.designation}</div>
              <div className="text-[9px] font-semibold uppercase tracking-widest text-gov-faint">{user.department}</div>
            </div>
          </div>
        )}

        {/* RIGHT — clock, status, search/bell injected from layout */}
        <div className="ml-auto flex shrink-0 items-center gap-3">
          <HeaderClock />
          <SystemStatus />
          <div className="flex items-center gap-2">{rightSlot}</div>
        </div>
      </div>

      {/* ── Row 2: full-width equal tabs ── */}
      <nav className="flex h-[44px] items-stretch">
        {ALL_TABS.map((tab) => (
          <NavLink
            key={tab.to}
            to={tab.to}
            end={tab.end}
            className={({ isActive }) =>
              `group relative flex flex-1 items-center justify-center gap-1.5 text-[12px] font-semibold transition-colors ${
                isActive
                  ? 'bg-blue-600/15 text-blue-300'
                  : 'text-gov-muted hover:bg-white/5 hover:text-gov-text'
              }`
            }
            style={{ borderRight: '1px solid rgba(99,132,199,0.10)' }}
          >
            {({ isActive }) => (
              <>
                {/* Active underline */}
                {isActive && (
                  <span className="absolute bottom-0 left-0 right-0 h-[2px] rounded-t bg-blue-400" />
                )}
                <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
                  <path d={tab.icon} />
                </svg>
                <span>{tab.label}</span>
              </>
            )}
          </NavLink>
        ))}
      </nav>
    </header>
  )
}
