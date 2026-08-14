import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'

/** Officer identity chip + dropdown (role, department, sign out). */
export function ProfileMenu() {
  const { user, logout } = useAuth()
  const [open, setOpen] = useState(false)
  const boxRef = useRef<HTMLDivElement>(null)
  const navigate = useNavigate()

  useEffect(() => {
    function onDocClick(e: MouseEvent) {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onDocClick)
    return () => document.removeEventListener('mousedown', onDocClick)
  }, [])

  if (!user) return null

  const initials = user.full_name
    .split(' ')
    .filter((w) => /^[A-Za-z]/.test(w))
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join('')

  return (
    <div ref={boxRef} className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        title={user.full_name}
        className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-blue-500/50 bg-gradient-to-br from-blue-600 to-blue-800 text-[12px] font-bold text-white shadow-lg shadow-blue-900/40 transition-all hover:border-blue-400 hover:scale-105"
      >
        {initials}
      </button>

      {open && (
        <div className="gov-card absolute right-0 top-11 z-50 w-72 overflow-hidden">
          <div className="border-b border-gov-line px-4 py-3">
            <div className="text-[13px] font-semibold text-gov-text">{user.full_name}</div>
            <div className="mt-0.5 text-[11.5px] text-gov-muted">{user.designation}</div>
            <div className="mt-2 flex items-center gap-2">
              <span className="gov-badge gov-badge-info">{user.role_label}</span>
            </div>
            <div className="mt-2 text-[11px] text-gov-faint">{user.department}</div>
            <div className="text-[11px] text-gov-faint">{user.email}</div>
          </div>
          <button
            onClick={() => {
              logout()
              navigate('/login')
            }}
            className="flex w-full items-center gap-2 px-4 py-2.5 text-left text-[12.5px] text-gov-muted transition-colors hover:bg-white/5 hover:text-red-300"
          >
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
              <path d="M16 17l5-5-5-5M21 12H9" />
            </svg>
            Sign out
          </button>
        </div>
      )}
    </div>
  )
}
