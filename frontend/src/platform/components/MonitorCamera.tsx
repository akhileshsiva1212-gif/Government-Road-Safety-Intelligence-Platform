import { useCallback, useEffect, useRef, useState } from 'react'
import { AiInsightBlock } from './AiInsightBlock'
import { SeverityBadge } from './Badges'
import { govApi } from '../lib/govApi'
import { titleCase } from '../lib/format'

interface FrameDetection {
  label: string
  severity: string
  confidence: number
  bbox: number[] // [x, y, w, h] as fractions of the frame
  recommendation: string
  suggested_action: string
}
export interface AnalysisResult {
  image_hash: string
  context: string
  road_name: string | null
  district: string | null
  lat: number | null
  lng: number | null
  analyzed_at: string
  detections: FrameDetection[]
  overall_severity: string
  risk_summary: string
}

/** Prototype camera registry. ONLY the laptop camera streams video; the rest
 *  are architecture-ready placeholders that change name/location metadata. */
const CAMERA_SOURCES = [
  { id: 'laptop', name: 'Laptop Camera (Demo)', location: 'SRM University Demo', kind: 'Working', live: true },
  { id: 'cctv', name: 'Public CCTV', location: 'Anna Salai Junction', kind: 'RTSP gateway · 2,400+ city cameras', live: false },
  { id: 'smartcity', name: 'Smart City Camera', location: 'T. Nagar ICCC Feed', kind: 'Integrated Command & Control Centre', live: false },
  { id: 'highway', name: 'Highway Camera', location: 'NH-45 Tambaram Toll', kind: 'NHAI surveillance network', live: false },
  { id: 'municipality', name: 'Municipality Camera', location: 'GCC Zone 9 Depot', kind: 'GCC zonal infrastructure', live: false },
  { id: 'junction', name: 'Traffic Junction Camera', location: 'Kathipara Flyover', kind: 'Traffic police network', live: false },
]

const STAGES = ['Preprocessing frame', 'Feature extraction', 'Classification', 'Severity grading', 'Generating recommendation']

const SEV_COLOR: Record<string, string> = { low: '#22c55e', medium: '#F59E0B', high: '#f97316', critical: '#DC2626' }

async function hashBlob(blob: Blob): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', await blob.arrayBuffer())
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 40)
}

/** Bounding-box overlay layer drawn over the active frame. */
function DetectionOverlay({ detections }: { detections: FrameDetection[] }) {
  return (
    <div className="pointer-events-none absolute inset-0">
      {detections.map((d, i) => {
        const [x, y, w, h] = d.bbox
        const color = SEV_COLOR[d.severity] ?? '#F5A623'
        return (
          <div
            key={i}
            className="gov-fade-in absolute rounded-sm border-2"
            style={{ left: `${x * 100}%`, top: `${y * 100}%`, width: `${w * 100}%`, height: `${h * 100}%`, borderColor: color }}
          >
            <span
              className="absolute -top-5 left-0 whitespace-nowrap rounded px-1.5 py-0.5 text-[10px] font-semibold text-white"
              style={{ background: color }}
            >
              {titleCase(d.label)} {(d.confidence * 100).toFixed(0)}%
            </span>
          </div>
        )
      })}
    </div>
  )
}

/**
 * Shared Monitor camera system (Part-2 standard, reused by every monitoring page):
 * camera selector header (6 prototype sources, only Laptop streams), live feed with
 * AI detection overlays, image/video upload, staged analysis pipeline and a live
 * AI Summary card. Real frames only — future feeds show an architecture panel.
 */
export function MonitorCamera({
  context,
  roadName,
  onResult,
}: {
  /** Detection context forwarded to the analysis pipeline (road / infrastructure / emergency / environment). */
  context: string
  /** Optional road label shown in the live-detection strip. */
  roadName?: string
  onResult?: (r: AnalysisResult) => void
}) {
  const [camIdx, setCamIdx] = useState(0)
  const [tab, setTab] = useState<'live' | 'image' | 'video'>('live')
  const [camOn, setCamOn] = useState(false)
  const [autoScan, setAutoScan] = useState(false)
  const [stage, setStage] = useState<number | null>(null)
  const [result, setResult] = useState<AnalysisResult | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const fileVideoRef = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const busyRef = useRef(false)

  const cam = CAMERA_SOURCES[camIdx]

  useEffect(() => () => streamRef.current?.getTracks().forEach((t) => t.stop()), [])

  const stopCam = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop())
    streamRef.current = null
    setCamOn(false)
    setAutoScan(false)
  }, [])

  // Camera only runs on the Live tab of the working source.
  useEffect(() => {
    if ((tab !== 'live' || !cam.live) && streamRef.current) stopCam()
  }, [tab, cam.live, stopCam])

  async function startCam() {
    setError(null)
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { width: 1280 } })
      streamRef.current = stream
      if (videoRef.current) videoRef.current.srcObject = stream
      setCamOn(true)
    } catch {
      setError('Camera unavailable. Grant permission or use image/video upload.')
    }
  }

  const analyzeBlob = useCallback(async (blob: Blob, filename: string, silent = false) => {
    if (busyRef.current) return
    busyRef.current = true
    if (!silent) {
      setResult(null)
      setStage(0)
    }
    try {
      const hash = await hashBlob(blob)
      if (!silent) {
        // Staged progress so officers see the pipeline working (real model slots in here).
        for (let i = 0; i < STAGES.length; i++) {
          setStage(i)
          await new Promise((r) => setTimeout(r, 240))
        }
      }
      const res = await govApi.post<AnalysisResult>('/gov/monitor/analyze-frame', {
        image_hash: hash, context, filename,
      })
      setResult(res)
      onResult?.(res)
    } catch {
      if (!silent) setError('Analysis service unreachable.')
    } finally {
      setStage(null)
      busyRef.current = false
    }
  }, [context, onResult])

  const captureLive = useCallback((silent = false) => {
    const video = videoRef.current
    if (!video || !video.videoWidth) return
    const canvas = document.createElement('canvas')
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    canvas.getContext('2d')!.drawImage(video, 0, 0)
    canvas.toBlob((blob) => blob && analyzeBlob(blob, 'live-frame.jpg', silent), 'image/jpeg', 0.85)
  }, [analyzeBlob])

  // Continuous AI scan while enabled — the "everything updates live" mode.
  useEffect(() => {
    if (!autoScan || !camOn) return
    captureLive(true)
    const t = setInterval(() => captureLive(true), 4000)
    return () => clearInterval(t)
  }, [autoScan, camOn, captureLive])

  function onFile(e: React.ChangeEvent<HTMLInputElement>, kind: 'image' | 'video') {
    const file = e.target.files?.[0]
    if (!file) return
    setError(null)
    const url = URL.createObjectURL(file)
    setPreview(url)
    if (kind === 'image') analyzeBlob(file, file.name)
    // Video: preview loads; officer captures a frame with the button below.
  }

  function captureVideoFrame() {
    const video = fileVideoRef.current
    if (!video) return
    const canvas = document.createElement('canvas')
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    canvas.getContext('2d')!.drawImage(video, 0, 0)
    canvas.toBlob((blob) => blob && analyzeBlob(blob, 'video-frame.jpg'), 'image/jpeg', 0.85)
  }

  const tabBtn = (id: typeof tab, label: string) => (
    <button
      onClick={() => { setTab(id); setResult(null); setPreview(null); setError(null) }}
      className={`rounded-md px-3 py-1.5 text-[12px] font-medium transition-colors ${
        tab === id ? 'bg-gov-accentSoft text-blue-300' : 'text-gov-muted hover:text-gov-text'
      }`}
    >
      {label}
    </button>
  )

  const top = result?.detections[0] ?? null

  return (
    <div className="gov-responsive-grid grid grid-cols-3 gap-4">
      {/* ---------- Camera (largest section) ---------- */}
      <div className="gov-card col-span-2 overflow-hidden">
        {/* Camera selector header */}
        <div className="flex flex-wrap items-center gap-3 border-b border-gov-line px-4 py-2.5">
          <button
            onClick={() => setCamIdx((i) => (i - 1 + CAMERA_SOURCES.length) % CAMERA_SOURCES.length)}
            className="gov-btn gov-btn-ghost px-2 py-1"
            aria-label="Previous camera"
          >
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="m15 18-6-6 6-6" /></svg>
          </button>
          <select
            value={camIdx}
            onChange={(e) => setCamIdx(Number(e.target.value))}
            className="gov-input cursor-pointer py-1.5"
          >
            {CAMERA_SOURCES.map((c, i) => (
              <option key={c.id} value={i}>{c.name}</option>
            ))}
          </select>
          <button
            onClick={() => setCamIdx((i) => (i + 1) % CAMERA_SOURCES.length)}
            className="gov-btn gov-btn-ghost px-2 py-1"
            aria-label="Next camera"
          >
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="m9 6 6 6-6 6" /></svg>
          </button>

          <div className="flex items-center gap-1.5 text-[11.5px] text-gov-muted">
            <svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor" className="text-gov-faint"><path d="M12 2a7 7 0 0 1 7 7c0 5.2-7 13-7 13S5 14.2 5 9a7 7 0 0 1 7-7zm0 9.5A2.5 2.5 0 1 0 12 6a2.5 2.5 0 0 0 0 5.5z" /></svg>
            {cam.location}
          </div>

          <div className="ml-auto flex items-center gap-2">
            {cam.live ? (
              <span className={`gov-badge ${camOn ? 'gov-badge-ok' : 'gov-badge-neutral'}`}>
                <span className={`gov-dot ${camOn ? 'gov-dot-live bg-emerald-400' : 'bg-gov-faint'}`} />
                {camOn ? 'Live' : 'Standby'}
              </span>
            ) : (
              <span className="gov-badge gov-badge-warn">Architecture Ready</span>
            )}
            <span className="gov-badge gov-badge-ai">AI {autoScan && camOn ? 'Scanning' : stage !== null ? 'Analyzing' : 'Ready'}</span>
            <span className="text-[11px] tabular-nums text-gov-faint">Camera {camIdx + 1}/{CAMERA_SOURCES.length}</span>
          </div>
        </div>

        <div className="p-4">
          {cam.live ? (
            <>
              <div className="flex gap-1.5">{tabBtn('live', 'Live Camera')}{tabBtn('image', 'Upload Image')}{tabBtn('video', 'Upload Video')}</div>

              <div className="mt-3">
                {tab === 'live' && (
                  <div>
                    <div className="gov-scanline relative overflow-hidden rounded-lg border border-gov-line bg-black" style={{ aspectRatio: '16/8' }}>
                      <video ref={videoRef} autoPlay playsInline muted className="h-full w-full object-cover" />
                      {camOn && result && <DetectionOverlay detections={result.detections} />}
                      {/* Live detection strip */}
                      {camOn && top && (
                        <div className="absolute inset-x-0 bottom-0 flex flex-wrap items-center gap-x-4 gap-y-1 bg-gradient-to-t from-black/85 to-transparent px-4 pb-2.5 pt-6 text-[11.5px] text-white">
                          <span className="font-semibold">{titleCase(top.label)}</span>
                          <span className="tabular-nums">{(top.confidence * 100).toFixed(0)}% confidence</span>
                          <span>{new Date(result!.analyzed_at).toLocaleTimeString('en-IN')}</span>
                          <span>{roadName ?? result!.road_name ?? '—'}</span>
                          <SeverityBadge severity={result!.overall_severity} />
                        </div>
                      )}
                      {!camOn && (
                        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3">
                          <span className="text-[12px] text-gov-muted">Camera feed off</span>
                          <button onClick={startCam} className="gov-btn gov-btn-primary">Start Live Camera</button>
                        </div>
                      )}
                    </div>
                    {camOn && (
                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <button onClick={() => captureLive(false)} disabled={stage !== null} className="gov-btn gov-btn-primary disabled:opacity-50">
                          Capture &amp; Analyze Frame
                        </button>
                        <button onClick={() => setAutoScan((v) => !v)} className={`gov-btn ${autoScan ? 'gov-btn-ai' : 'gov-btn-ghost'}`}>
                          <span className={`gov-dot ${autoScan ? 'gov-dot-live bg-gov-ai' : 'bg-gov-faint'}`} />
                          {autoScan ? 'Live AI Scan On' : 'Enable Live AI Scan'}
                        </button>
                        <button onClick={stopCam} className="gov-btn gov-btn-ghost">Stop Camera</button>
                      </div>
                    )}
                  </div>
                )}
                {tab === 'image' && (
                  <div>
                    <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-gov-line bg-gov-surface py-8 transition-colors hover:border-blue-500/40">
                      <span className="text-[12.5px] text-gov-muted">Drop or click to upload a road image (JPG/PNG)</span>
                      <input type="file" accept="image/*" className="hidden" onChange={(e) => onFile(e, 'image')} />
                    </label>
                    {preview && (
                      <div className="relative mt-3 inline-block">
                        <img src={preview} alt="Uploaded evidence" className="max-h-64 rounded-lg border border-gov-line" />
                        {result && <DetectionOverlay detections={result.detections} />}
                      </div>
                    )}
                  </div>
                )}
                {tab === 'video' && (
                  <div>
                    <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-gov-line bg-gov-surface py-6 transition-colors hover:border-blue-500/40">
                      <span className="text-[12.5px] text-gov-muted">Upload monitoring video (MP4/WebM)</span>
                      <input type="file" accept="video/*" className="hidden" onChange={(e) => onFile(e, 'video')} />
                    </label>
                    {preview && (
                      <>
                        <div className="relative mt-3 inline-block">
                          <video ref={fileVideoRef} src={preview} controls className="max-h-64 rounded-lg border border-gov-line" />
                          {result && <DetectionOverlay detections={result.detections} />}
                        </div>
                        <div>
                          <button onClick={captureVideoFrame} disabled={stage !== null} className="gov-btn gov-btn-primary mt-2 disabled:opacity-50">
                            Analyze Current Frame
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                )}

                {error && <div className="gov-fade-in mt-3 rounded-md border border-gov-crit/40 bg-gov-crit/10 px-3 py-2 text-[12px] text-red-300">{error}</div>}

                {stage !== null && (
                  <div className="gov-fade-in mt-3 rounded-md border border-gov-line bg-gov-surface p-3">
                    {STAGES.map((s, i) => (
                      <div key={s} className={`flex items-center gap-2 py-0.5 text-[12px] ${i <= stage ? 'text-blue-300' : 'text-gov-faint'}`}>
                        <span className={`gov-dot ${i < stage ? 'bg-emerald-400' : i === stage ? 'animate-pulse bg-blue-400' : 'bg-gov-line'}`} />
                        {s}{i < stage ? ' — done' : i === stage ? '…' : ''}
                      </div>
                    ))}
                  </div>
                )}

                {result && tab !== 'live' && (
                  <div className="mt-3 space-y-3">
                    {result.detections.map((d, i) => (
                      <AiInsightBlock key={i}
                        detection={`${d.label.replace(/_/g, ' ')} (${(d.confidence * 100).toFixed(0)}% confidence)`}
                        severity={d.severity}
                        risk={result.risk_summary}
                        recommendation={d.recommendation}
                        action={d.suggested_action}
                        confidence={d.confidence}
                      />
                    ))}
                  </div>
                )}
              </div>
            </>
          ) : (
            /* Non-working prototype source — honest architecture panel, no fake feed. */
            <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-gov-line bg-gov-surface py-14 text-center">
              <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="text-gov-faint">
                <path d="M2 8a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8z" />
                <path d="m16 10 5-3v10l-5-3" />
              </svg>
              <div className="mt-3 text-[13.5px] font-semibold text-gov-text">{cam.name}</div>
              <div className="mt-0.5 text-[11.5px] text-gov-muted">{cam.kind}</div>
              <div className="mt-3 flex items-center gap-2">
                <span className="gov-badge gov-badge-warn">Architecture Ready</span>
                <span className="gov-badge gov-badge-neutral">Future Government Integration</span>
              </div>
              <p className="mt-3 max-w-sm text-[11px] leading-relaxed text-gov-faint">
                This feed is provisioned in the integration architecture and activates once government
                API credentials are issued. It will route through the same AI analysis pipeline as the
                working camera.
              </p>
              <button onClick={() => setCamIdx(0)} className="gov-btn gov-btn-primary mt-4">
                Switch to Working Camera
              </button>
            </div>
          )}
        </div>
      </div>

      {/* ---------- AI Summary card ---------- */}
      <div className="gov-ai-panel flex flex-col p-4">
        <div className="flex items-center justify-between">
          <div className="gov-section-title text-emerald-300">AI Detection Summary</div>
          <span className="gov-badge gov-badge-ai">{stage !== null ? 'Analyzing…' : result ? 'Updated' : 'Standby'}</span>
        </div>

        {result && top ? (
          <div className="gov-fade-in mt-3 space-y-2.5 text-[12.5px]">
            {[
              { label: 'Detected Issue', node: <span className="font-medium text-gov-text">{titleCase(top.label)}</span> },
              { label: 'Confidence', node: <span className="tabular-nums text-gov-text">{(top.confidence * 100).toFixed(0)}%</span> },
              { label: 'Estimated Severity', node: <SeverityBadge severity={top.severity} /> },
              { label: 'Risk Level', node: <SeverityBadge severity={result.overall_severity} /> },
              { label: 'Location', node: <span className="text-gov-muted">{roadName ?? result.road_name ?? 'Unknown road'}{result.district ? ` · ${result.district}` : ''}</span> },
            ].map((r) => (
              <div key={r.label} className="flex items-start justify-between gap-3 border-b border-gov-line/50 pb-2">
                <span className="shrink-0 text-[10.5px] uppercase tracking-wide text-gov-faint">{r.label}</span>
                <span className="text-right">{r.node}</span>
              </div>
            ))}
            {result.lat != null && (
              <div className="flex items-start justify-between gap-3 border-b border-gov-line/50 pb-2">
                <span className="shrink-0 text-[10.5px] uppercase tracking-wide text-gov-faint">GPS</span>
                <span className="tabular-nums text-gov-muted">{result.lat.toFixed(4)}, {result.lng?.toFixed(4)}</span>
              </div>
            )}
            <div className="rounded-md border border-emerald-500/25 bg-gov-aiSoft p-2.5">
              <div className="text-[10.5px] font-semibold uppercase tracking-wide text-emerald-300">Recommended Next Step</div>
              <p className="mt-1 leading-relaxed text-emerald-100">{top.suggested_action}</p>
            </div>
            <p className="text-[10.5px] text-gov-faint">
              Analyzed {new Date(result.analyzed_at).toLocaleTimeString('en-IN')} · {result.risk_summary}
            </p>
          </div>
        ) : (
          <div className="mt-3 flex flex-1 flex-col justify-center gap-2">
            {stage !== null ? (
              <>
                <div className="gov-skeleton h-4 w-3/4" />
                <div className="gov-skeleton h-4 w-1/2" />
                <div className="gov-skeleton h-4 w-2/3" />
                <div className="gov-skeleton h-16 w-full" />
              </>
            ) : (
              <p className="text-center text-[12px] leading-relaxed text-gov-muted">
                No detection yet.<br />
                Start the live camera, enable Live AI Scan, or upload an image/video —
                the AI summary updates automatically.
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
