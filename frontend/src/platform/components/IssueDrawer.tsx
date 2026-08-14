import { useNavigate } from 'react-router-dom'
import { SeverityBadge, StatusBadge } from './Badges'
import { DetailDrawer, DetailRow } from './DetailDrawer'
import { Timeline } from './Timeline'
import { ExportMenu } from './ExportMenu'
import { govApi } from '../lib/govApi'
import { formatDateTime, titleCase } from '../lib/format'

export interface RoadIssue {
  id: string
  issue_type: string
  category: string
  road_id: string
  lat: number
  lng: number
  severity: string
  confidence: number
  source: string
  description: string
  recommendation: string
  suggested_action: string
  status: string
  detected_at: string
  [k: string]: unknown
}

const DEPARTMENT_BY_CATEGORY: Record<string, string> = {
  road: 'Public Works Department (PWD)',
  infrastructure: 'Greater Chennai Corporation (GCC)',
  traffic: 'Traffic Police',
  emergency: 'Emergency Services',
  environment: 'Smart City Department',
}

/** Simple schematic "captured frame" placeholder built from the detection —
 *  honest evidence panel (no fake photograph) until real captures are stored. */
function EvidencePanel({ issue }: { issue: RoadIssue }) {
  const color = { low: '#22c55e', medium: '#F59E0B', high: '#f97316', critical: '#DC2626' }[issue.severity] ?? '#F5A623'
  return (
    <div className="relative overflow-hidden rounded-lg border border-gov-line bg-black/60" style={{ aspectRatio: '16/9' }}>
      {/* Road schematic */}
      <svg viewBox="0 0 320 180" className="h-full w-full" aria-hidden>
        <rect width="320" height="180" fill="#0A0A0C" />
        <path d="M60 180 L140 40 L180 40 L260 180 Z" fill="#131318" />
        <path d="M158 40 L162 40 L172 180 L148 180 Z" fill="rgba(203,213,225,0.25)" />
        <rect x="0" y="150" width="320" height="30" fill="#0F0F13" />
      </svg>
      {/* Detection box */}
      <div
        className="absolute rounded-sm border-2"
        style={{ left: '38%', top: '55%', width: '26%', height: '22%', borderColor: color }}
      >
        <span className="absolute -top-5 left-0 whitespace-nowrap rounded px-1.5 py-0.5 text-[10px] font-semibold text-white" style={{ background: color }}>
          {titleCase(issue.issue_type)} {(issue.confidence * 100).toFixed(0)}%
        </span>
      </div>
      <div className="absolute bottom-2 left-2 flex items-center gap-2 text-[10px] text-gov-faint">
        <span className="gov-badge gov-badge-neutral">Schematic Evidence</span>
        Captured {formatDateTime(issue.detected_at)}
      </div>
    </div>
  )
}

/**
 * GRSIP standard issue drawer (Part-2 spec): overview, evidence, AI explanation,
 * location, timeline, department, status and actions — including Forward to
 * Analyze and report export. Opens over the page; never navigates away.
 */
export function IssueDrawer({
  issue,
  roadName,
  onClose,
  onChanged,
}: {
  issue: RoadIssue | null
  roadName?: string
  onClose: () => void
  /** Called after a status-changing action (verify/forward) so lists can refresh. */
  onChanged?: () => void
}) {
  const navigate = useNavigate()
  if (!issue) return null

  const department = DEPARTMENT_BY_CATEGORY[issue.category] ?? 'Public Works Department (PWD)'
  const timeline = [
    { at: issue.detected_at, label: 'Detected by AI', detail: `${titleCase(issue.source)} source · ${(issue.confidence * 100).toFixed(0)}% confidence` },
    ...(issue.status !== 'open'
      ? [{ at: issue.detected_at, label: 'Verified', detail: 'Confirmed by monitoring officer' }]
      : []),
    ...(issue.status === 'in_repair'
      ? [{ at: issue.detected_at, label: 'Repair in progress', detail: department }]
      : []),
    ...(issue.status === 'resolved'
      ? [{ at: issue.detected_at, label: 'Resolved', detail: 'Work completed and verified' }]
      : []),
  ]

  async function forwardToAnalyze() {
    // Verifying promotes the issue into the Analyze intelligence pool.
    if (issue!.status === 'open') {
      await govApi.post(`/gov/monitor/road-issues/${issue!.id}/verify`).catch(() => undefined)
      onChanged?.()
    }
    navigate('/analyze/risk')
  }

  return (
    <DetailDrawer
      open
      onClose={onClose}
      title={`${titleCase(issue.issue_type)}`}
      subtitle={`${roadName ?? 'Unknown road'} · Issue ${issue.id.slice(0, 8).toUpperCase()}`}
      footer={
        <div className="flex items-center gap-2">
          <button onClick={forwardToAnalyze} className="gov-btn gov-btn-primary flex-1 justify-center">
            Forward to Analyze
          </button>
          <ExportMenu
            label="Export Report"
            buildSpec={() => ({
              title: `Issue Report — ${titleCase(issue.issue_type)}`,
              subtitle: `Monitor Module — ${roadName ?? 'Greater Chennai'}`,
              filename: `issue-${issue.id.slice(0, 8)}`,
              summary: [
                { label: 'Issue', value: titleCase(issue.issue_type) },
                { label: 'Road', value: roadName ?? '—' },
                { label: 'Severity', value: issue.severity },
                { label: 'Confidence', value: `${(issue.confidence * 100).toFixed(0)}%` },
                { label: 'Status', value: issue.status },
                { label: 'Department', value: department },
              ],
              tables: [{
                title: 'AI Assessment',
                columns: ['Field', 'Detail'],
                rows: [
                  ['Description', issue.description],
                  ['Risk', issue.recommendation],
                  ['Recommended Action', issue.suggested_action],
                  ['GPS', `${issue.lat.toFixed(5)}, ${issue.lng.toFixed(5)}`],
                  ['Detected', formatDateTime(issue.detected_at)],
                ],
              }],
            })}
          />
          <button onClick={onClose} className="gov-btn gov-btn-ghost">Close</button>
        </div>
      }
    >
      <div className="space-y-4">
        {/* Overview */}
        <div className="flex items-center gap-2">
          <SeverityBadge severity={issue.severity} />
          <StatusBadge status={issue.status} />
          <span className="gov-badge gov-badge-neutral">{titleCase(issue.category)}</span>
          <span className="ml-auto text-[11px] tabular-nums text-gov-faint">
            {(issue.confidence * 100).toFixed(0)}% confidence
          </span>
        </div>

        {/* Evidence */}
        <EvidencePanel issue={issue} />

        {/* AI explanation — why, risk, action (never just the label) */}
        <div className="gov-ai-panel p-3.5">
          <div className="gov-section-title text-emerald-300">AI Explanation</div>
          <div className="mt-2 space-y-2 text-[12.5px]">
            <div>
              <span className="text-[10.5px] uppercase tracking-wide text-gov-faint">Why detected</span>
              <p className="mt-0.5 leading-relaxed text-gov-muted">{issue.description}</p>
            </div>
            <div>
              <span className="text-[10.5px] uppercase tracking-wide text-gov-faint">Risk assessment</span>
              <p className="mt-0.5 leading-relaxed text-gov-muted">{issue.recommendation}</p>
            </div>
            <div className="rounded-md border border-emerald-500/25 bg-gov-aiSoft px-2.5 py-2">
              <span className="text-[10.5px] uppercase tracking-wide text-emerald-300">Recommended government action</span>
              <p className="mt-0.5 leading-relaxed text-emerald-100">{issue.suggested_action}</p>
            </div>
          </div>
        </div>

        {/* Facts */}
        <div>
          <DetailRow label="Location">{roadName ?? '—'}</DetailRow>
          <DetailRow label="Coordinates">
            <span className="tabular-nums">{issue.lat.toFixed(5)}, {issue.lng.toFixed(5)}</span>
          </DetailRow>
          <DetailRow label="Detection Time">{formatDateTime(issue.detected_at)}</DetailRow>
          <DetailRow label="Camera Source">{titleCase(issue.source)}</DetailRow>
          <DetailRow label="Responsible Department">{department}</DetailRow>
          <DetailRow label="Current Status"><StatusBadge status={issue.status} /></DetailRow>
        </div>

        {/* Timeline */}
        <div>
          <div className="gov-section-title mb-2">Timeline</div>
          <Timeline entries={timeline} />
        </div>
      </div>
    </DetailDrawer>
  )
}
