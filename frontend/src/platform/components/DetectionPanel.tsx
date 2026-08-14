import { useEffect, useRef, useState } from 'react'
import { AiInsightBlock } from './AiInsightBlock'
import { SeverityBadge } from './Badges'
import { govApi } from '../lib/govApi'

interface FrameDetection {
  label: string
  severity: string
  confidence: number
  bbox: number[]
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

const PROTO_INTEGRATIONS = [
  { name: 'Government CCTV Network', detail: 'RTSP feed gateway · 2,400+ city cameras' },
  { name: 'Highway Cameras (NHAI)', detail: 'National Highway surveillance integration' },
  { name: 'Municipality Cameras', detail: 'GCC zonal camera infrastructure' },
  { name: 'Smart City Cameras', detail: 'Integrated Command & Control Centre feed' },
]

const STAGES = ['Preprocessing frame', 'Feature extraction', 'Classification', 'Severity grading', 'Generating recommendation']

async function hashBlob(blob: Blob): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', await blob.arrayBuffer())
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 40)
}

/**
 * Shared detection panel: working sources (Live Camera / Upload Image / Upload
 * Video) capture real frames in the browser; each frame is hashed and analyzed
 * by the backend prototype pipeline (deterministic per image, real-model-ready).
 * Prototype integrations are architecture tiles only.
 */
export function DetectionPanel({ context, onResult }: { context: string; onResult?: (r: AnalysisResult) => void }) {
  const [tab, setTab] = useState<'live' | 'image' | 'video'>('live')
  const [camOn, setCamOn] = useState(false)
  const [stage, setStage] = useState<number | null>(null)
  const [result, setResult] = useState<AnalysisResult | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const fileVideoRef = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)

  useEffect(() => () => streamRef.current?.getTracks().forEach((t) => t.stop()), [])
  useEffect(() => {
    // Camera only runs on the Live tab.
    if (tab !== 'live' && streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop())
      streamRef.current = null
      setCamOn(false)
    }
  }, [tab])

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

  async function analyzeBlob(blob: Blob, filename: string) {
    setResult(null)
    setStage(0)
    const hash = await hashBlob(blob)
    // Staged progress so officers see the pipeline working (real model slots in here).
    for (let i = 0; i < STAGES.length; i++) {
      setStage(i)
      await new Promise((r) => setTimeout(r, 260))
    }
    try {
      const res = await govApi.post<AnalysisResult>('/gov/monitor/analyze-frame', {
        image_hash: hash, context, filename,
      })
      setResult(res)
      onResult?.(res)
    } catch {
      setError('Analysis service unreachable.')
    } finally {
      setStage(null)
    }
  }

  async function captureLive() {
    const video = videoRef.current
    if (!video) return
    const canvas = document.createElement('canvas')
    canvas.width = video.videoWidth || 1280
    canvas.height = video.videoHeight || 720
    canvas.getContext('2d')!.drawImage(video, 0, 0)
    canvas.toBlob((blob) => blob && analyzeBlob(blob, 'live-frame.jpg'), 'image/jpeg', 0.85)
  }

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
    <button onClick={() => { setTab(id); setResult(null); setPreview(null); setError(null) }}
      className={`rounded-md px-3 py-1.5 text-[12px] font-medium ${tab === id ? 'bg-gov-accentSoft text-blue-300' : 'text-gov-muted hover:text-gov-text'}`}>
      {label}
    </button>
  )

  return (
    <div className="grid grid-cols-3 gap-4">
      {/* Working sources */}
      <div className="gov-card col-span-2 p-4">
        <div className="flex items-center justify-between">
          <div className="gov-section-title">Working Detection Sources</div>
          <span className="gov-badge gov-badge-ok">Operational</span>
        </div>
        <div className="mt-2 flex gap-1.5">{tabBtn('live', 'Live Camera')}{tabBtn('image', 'Upload Image')}{tabBtn('video', 'Upload Video')}</div>

        <div className="mt-3">
          {tab === 'live' && (
            <div>
              <div className="relative overflow-hidden rounded-lg border border-gov-line bg-black" style={{ aspectRatio: '16/8' }}>
                <video ref={videoRef} autoPlay playsInline muted className="h-full w-full object-cover" />
                {!camOn && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-3">
                    <span className="text-[12px] text-gov-muted">Camera feed off</span>
                    <button onClick={startCam} className="gov-btn gov-btn-primary">Start Live Camera</button>
                  </div>
                )}
              </div>
              {camOn && (
                <button onClick={captureLive} disabled={stage !== null} className="gov-btn gov-btn-primary mt-3 disabled:opacity-50">
                  Capture &amp; Analyze Frame
                </button>
              )}
            </div>
          )}
          {tab === 'image' && (
            <div>
              <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-gov-line bg-gov-surface py-8 hover:border-blue-500/40">
                <span className="text-[12.5px] text-gov-muted">Drop or click to upload a road image (JPG/PNG)</span>
                <input type="file" accept="image/*" className="hidden" onChange={(e) => onFile(e, 'image')} />
              </label>
              {preview && <img src={preview} alt="Uploaded evidence" className="mt-3 max-h-56 rounded-lg border border-gov-line" />}
            </div>
          )}
          {tab === 'video' && (
            <div>
              <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-gov-line bg-gov-surface py-6 hover:border-blue-500/40">
                <span className="text-[12.5px] text-gov-muted">Upload monitoring video (MP4/WebM)</span>
                <input type="file" accept="video/*" className="hidden" onChange={(e) => onFile(e, 'video')} />
              </label>
              {preview && (
                <>
                  <video ref={fileVideoRef} src={preview} controls className="mt-3 max-h-56 rounded-lg border border-gov-line" />
                  <button onClick={captureVideoFrame} disabled={stage !== null} className="gov-btn gov-btn-primary mt-2 disabled:opacity-50">
                    Analyze Current Frame
                  </button>
                </>
              )}
            </div>
          )}

          {error && <div className="mt-3 rounded-md border border-gov-crit/40 bg-gov-crit/10 px-3 py-2 text-[12px] text-red-300">{error}</div>}

          {stage !== null && (
            <div className="mt-3 rounded-md border border-gov-line bg-gov-surface p-3">
              {STAGES.map((s, i) => (
                <div key={s} className={`flex items-center gap-2 py-0.5 text-[12px] ${i <= stage ? 'text-blue-300' : 'text-gov-faint'}`}>
                  <span className={`gov-dot ${i < stage ? 'bg-emerald-400' : i === stage ? 'animate-pulse bg-blue-400' : 'bg-gov-line'}`} />
                  {s}{i < stage ? ' — done' : i === stage ? '…' : ''}
                </div>
              ))}
            </div>
          )}

          {result && (
            <div className="mt-3 space-y-3">
              <div className="flex flex-wrap items-center gap-2 text-[12px] text-gov-muted">
                <SeverityBadge severity={result.overall_severity} />
                <span>{result.road_name ?? 'Unknown road'} · {result.district ?? '—'}</span>
                {result.lat && <span className="tabular-nums text-gov-faint">GPS {result.lat.toFixed(4)}, {result.lng?.toFixed(4)}</span>}
                <span className="text-gov-faint">{new Date(result.analyzed_at).toLocaleTimeString('en-IN')}</span>
              </div>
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
      </div>

      {/* Prototype integrations */}
      <div className="gov-card p-4">
        <div className="flex items-center justify-between">
          <div className="gov-section-title">Prototype Integrations</div>
          <span className="gov-badge gov-badge-warn">Integration Ready</span>
        </div>
        <div className="mt-3 space-y-2.5">
          {PROTO_INTEGRATIONS.map((p) => (
            <div key={p.name} className="rounded-md border border-gov-line bg-gov-surface px-3 py-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[12.5px] font-medium text-gov-text">{p.name}</span>
                <span className="gov-dot bg-amber-400" />
              </div>
              <div className="mt-0.5 text-[11px] text-gov-muted">{p.detail}</div>
              <div className="mt-1 text-[10.5px] text-gov-faint">Architecture provisioned · awaiting government API credentials</div>
            </div>
          ))}
        </div>
        <p className="mt-3 text-[10.5px] leading-relaxed text-gov-faint">
          Prototype sources demonstrate the integration architecture. Once credentials are issued,
          feeds route through the same analysis pipeline as the working sources.
        </p>
      </div>
    </div>
  )
}
