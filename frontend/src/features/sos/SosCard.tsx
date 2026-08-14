import { useEffect, useRef, useState } from 'react'
import { api } from '../../lib/api'
import { SOS_STYLE } from '../../lib/levelStyle'
import type { SosStatus } from '../../lib/types'

/** Try Geolocation once, resolve with coords or null (never rejects). */
async function getGps(): Promise<{ lat: number; lng: number } | null> {
  return new Promise((resolve) => {
    if (!navigator.geolocation) return resolve(null)
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude }),
      () => resolve(null),
      { timeout: 4000, maximumAge: 30000 },
    )
  })
}

function mapsUrl(lat: number, lng: number) {
  return `https://www.google.com/maps?q=${lat},${lng}`
}

function now() {
  return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
}

export function SosCard() {
  const [data, setData] = useState<SosStatus | null>(null)
  const [busy, setBusy] = useState(false)
  const [gpsLabel, setGpsLabel] = useState<string | null>(null)
  const [dispatchedAt, setDispatchedAt] = useState<string | null>(null)
  const prevState = useRef<string>('idle')
  const gpsRef = useRef<{ lat: number; lng: number } | null>(null)

  const refresh = () => api.sos().then(setData).catch(() => {})

  // Warm up GPS on mount.
  useEffect(() => {
    getGps().then((pos) => {
      gpsRef.current = pos
      setGpsLabel(pos ? `${pos.lat.toFixed(5)}, ${pos.lng.toFixed(5)}` : null)
    })
  }, [])

  useEffect(() => {
    let active = true
    const tick = () =>
      api.sos().then((d) => {
        if (!active) return
        // Capture dispatch time the moment state transitions to dispatched.
        if (d.state === 'dispatched' && prevState.current !== 'dispatched') {
          setDispatchedAt(now())
        }
        if (d.state === 'idle') setDispatchedAt(null)
        prevState.current = d.state
        setData(d)
      }).catch(() => {})
    tick()
    const id = setInterval(tick, 1000)
    return () => { active = false; clearInterval(id) }
  }, [])

  const act = async (fn: () => Promise<Response>) => {
    setBusy(true)
    try { await fn(); await refresh() } finally { setBusy(false) }
  }

  const handleArm = async () => {
    const pos = await getGps()
    gpsRef.current = pos
    setGpsLabel(pos ? `${pos.lat.toFixed(5)}, ${pos.lng.toFixed(5)}` : null)
    await act(() => api.armSos('Manual SOS', pos?.lat, pos?.lng))
  }

  const state = data?.state ?? 'idle'
  const style = SOS_STYLE[state]
  const remaining = data?.seconds_remaining ?? 0
  const dispLat = data?.lat ?? null
  const dispLng = data?.lng ?? null
  const hasGps = dispLat != null && dispLng != null

  return (
    <section className={`glass animate-float-in p-4 ${style.glow}`}>
      <header className="mb-3 flex items-center justify-between">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-300">
          Emergency SOS
        </h2>
        <span className={`chip ${style.chip} ${state === 'armed' ? 'animate-pulse-soft' : ''}`}>
          {style.label}
        </span>
      </header>

      {/* ── IDLE ── */}
      {state === 'idle' && (
        <div className="flex flex-col items-center gap-3 py-2">
          <p className="text-center text-sm text-slate-400">
            No emergency active. Press to start a {data?.countdown_seconds ?? 15}s cancelable countdown.
          </p>
          <p className={`text-[11px] ${gpsLabel ? 'text-emerald-400/80' : 'text-slate-500'}`}>
            📍 {gpsLabel ? `GPS ready — ${gpsLabel}` : 'GPS unavailable — allow location for precise dispatch'}
          </p>
          <button
            onClick={handleArm}
            disabled={busy}
            className="grid h-20 w-20 place-items-center rounded-full bg-nexa-crit text-lg font-bold text-white shadow-glow-crit transition hover:brightness-110 disabled:opacity-50"
          >
            SOS
          </button>
        </div>
      )}

      {/* ── ARMED (countdown) ── */}
      {state === 'armed' && (
        <div className="flex flex-col items-center gap-3 py-2">
          <div className="text-center">
            <div className="text-5xl font-bold tabular-nums text-nexa-warn">
              {Math.ceil(remaining)}s
            </div>
            <p className="mt-1 text-xs text-slate-400">
              {data?.auto ? '⚠️ Auto-armed — ' : 'Manual — '}{data?.reason}
            </p>
          </div>
          {hasGps && (
            <a
              href={mapsUrl(dispLat!, dispLng!)}
              target="_blank"
              rel="noreferrer"
              className="text-[11px] text-emerald-400/80 underline"
            >
              📍 {dispLat!.toFixed(5)}, {dispLng!.toFixed(5)} — View on map ↗
            </a>
          )}
          {!hasGps && <p className="text-[11px] text-slate-500">📍 Location unavailable</p>}
          <button
            onClick={() => act(api.cancelSos)}
            disabled={busy}
            className="rounded-xl bg-white px-8 py-2.5 text-sm font-bold text-black transition hover:brightness-95 disabled:opacity-50"
          >
            Cancel
          </button>
        </div>
      )}

      {/* ── DISPATCHED (full emergency details box) ── */}
      {state === 'dispatched' && (
        <div className="flex flex-col gap-3 py-1">
          {/* Red alert header */}
          <div className="flex items-center gap-2 rounded-lg bg-nexa-crit/15 px-3 py-2 border border-nexa-crit/40">
            <span className="text-xl">🚨</span>
            <div>
              <div className="text-sm font-bold text-nexa-crit">EMERGENCY DISPATCHED</div>
              <div className="text-[11px] text-slate-400">Emergency services have been notified</div>
            </div>
          </div>

          {/* Dispatch detail box */}
          <div className="rounded-xl border border-white/10 bg-black/30 divide-y divide-white/5">
            <div className="flex items-start justify-between px-3 py-2">
              <span className="text-[11px] text-slate-500 uppercase tracking-wide">Trigger</span>
              <span className="text-xs font-medium text-slate-200 text-right max-w-[65%]">{data?.reason}</span>
            </div>
            <div className="flex items-center justify-between px-3 py-2">
              <span className="text-[11px] text-slate-500 uppercase tracking-wide">Type</span>
              <span className="text-xs font-medium text-slate-200">
                {data?.auto ? 'Auto-detected' : 'Manual SOS'}
              </span>
            </div>
            <div className="flex items-center justify-between px-3 py-2">
              <span className="text-[11px] text-slate-500 uppercase tracking-wide">Time</span>
              <span className="text-xs font-medium text-slate-200">{dispatchedAt ?? '—'}</span>
            </div>
            <div className="flex items-start justify-between px-3 py-2">
              <span className="text-[11px] text-slate-500 uppercase tracking-wide">Location</span>
              {hasGps ? (
                <a
                  href={mapsUrl(dispLat!, dispLng!)}
                  target="_blank"
                  rel="noreferrer"
                  className="text-xs font-medium text-emerald-400 underline text-right"
                >
                  📍 {dispLat!.toFixed(5)}, {dispLng!.toFixed(5)}<br />
                  <span className="text-[10px] text-emerald-400/70">Tap to open in Maps ↗</span>
                </a>
              ) : (
                <span className="text-xs text-slate-500">GPS not available</span>
              )}
            </div>
          </div>

          {/* Instructions */}
          <div className="rounded-lg bg-amber-500/10 border border-amber-500/20 px-3 py-2">
            <p className="text-[11px] text-amber-300/90 leading-relaxed">
              ⚠️ Stay calm. Emergency services alerted. If safe to do so, move the vehicle off the road and switch on hazard lights.
            </p>
          </div>

          <button
            onClick={() => act(api.resetSos)}
            disabled={busy}
            className="mx-auto rounded-lg border border-white/15 px-5 py-1.5 text-xs text-slate-300 transition hover:bg-white/5 disabled:opacity-50"
          >
            Mark as Resolved — Reset
          </button>
        </div>
      )}

      <p className="mt-3 text-center text-[11px] text-slate-600">
        Advisory-only — a production build contacts emergency services directly.
      </p>
    </section>
  )
}
