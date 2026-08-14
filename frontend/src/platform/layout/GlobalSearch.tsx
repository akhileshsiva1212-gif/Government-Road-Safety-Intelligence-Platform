import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { govApi } from '../lib/govApi'

interface SearchHit {
  entity: string
  id: string
  title: string
  subtitle: string
  severity: string | null
  link: string
}

const ENTITY_LABELS: Record<string, string> = {
  road: 'Road',
  complaint: 'Complaint',
  incident: 'Incident',
  asset: 'Asset',
  vehicle: 'Vehicle',
  department: 'Department',
  officer: 'Officer',
}

const SEVERITY_BADGE: Record<string, string> = {
  low: 'gov-badge-ok',
  medium: 'gov-badge-warn',
  high: 'gov-badge-orange',
  critical: 'gov-badge-crit',
}

/** Global platform search (roads, complaints, incidents, assets, vehicles, departments, officers). */
export function GlobalSearch() {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<SearchHit[]>([])
  const [busy, setBusy] = useState(false)
  const boxRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const navigate = useNavigate()

  // Close on outside click.
  useEffect(() => {
    function onDocClick(e: MouseEvent) {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onDocClick)
    return () => document.removeEventListener('mousedown', onDocClick)
  }, [])

  // Ctrl/Cmd+K focuses search — expected muscle memory in enterprise consoles.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        inputRef.current?.focus()
        setOpen(true)
      }
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])

  // Debounced search.
  useEffect(() => {
    if (query.trim().length < 2) {
      setResults([])
      return
    }
    setBusy(true)
    const t = setTimeout(async () => {
      try {
        const res = await govApi.get<{ results: SearchHit[] }>(`/gov/search?q=${encodeURIComponent(query.trim())}`)
        setResults(res.results)
      } catch {
        setResults([])
      } finally {
        setBusy(false)
      }
    }, 220)
    return () => clearTimeout(t)
  }, [query])

  return (
    <div ref={boxRef} className="relative">
      <div className="flex items-center gap-2 rounded-md border border-gov-line bg-gov-surface px-2.5 py-1.5">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-gov-faint">
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" />
        </svg>
        <input
          ref={inputRef}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value)
            setOpen(true)
          }}
          onFocus={() => setOpen(true)}
          placeholder="Search roads, complaints, assets…"
          className="w-52 bg-transparent text-[12.5px] text-gov-text outline-none placeholder:text-gov-faint"
        />
        <kbd className="rounded border border-gov-line px-1 text-[10px] text-gov-faint">Ctrl K</kbd>
      </div>

      {open && query.trim().length >= 2 && (
        <div className="gov-card gov-scroll absolute right-0 top-11 z-50 max-h-[420px] w-[420px] overflow-y-auto p-1.5">
          {busy && results.length === 0 && (
            <div className="px-3 py-4 text-[12px] text-gov-muted">Searching…</div>
          )}
          {!busy && results.length === 0 && (
            <div className="px-3 py-4 text-[12px] text-gov-muted">
              No records match “{query.trim()}”. Try a road name, complaint ref or vehicle number.
            </div>
          )}
          {results.map((hit) => (
            <button
              key={`${hit.entity}-${hit.id}`}
              onClick={() => {
                navigate(hit.link)
                setOpen(false)
                setQuery('')
              }}
              className="flex w-full items-center gap-3 rounded-md px-3 py-2 text-left transition-colors hover:bg-white/5"
            >
              <span className="gov-badge gov-badge-neutral w-24 justify-center">{ENTITY_LABELS[hit.entity] ?? hit.entity}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[12.5px] text-gov-text">{hit.title}</span>
                <span className="block truncate text-[11px] text-gov-muted">{hit.subtitle}</span>
              </span>
              {hit.severity && (
                <span className={`gov-badge ${SEVERITY_BADGE[hit.severity] ?? 'gov-badge-neutral'}`}>{hit.severity}</span>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
