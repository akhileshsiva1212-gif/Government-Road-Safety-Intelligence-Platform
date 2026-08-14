import { SeverityBadge } from './Badges'

/**
 * Renders the mandatory AI reasoning chain used across the whole platform:
 * Detection → Severity → Risk → Recommendation → Suggested Government Action.
 */
export function AiInsightBlock({
  detection,
  severity,
  risk,
  recommendation,
  action,
  confidence,
}: {
  detection: string
  severity: string
  risk: string
  recommendation: string
  action: string
  confidence?: number
}) {
  return (
    <div className="rounded-lg border border-gov-line bg-gov-surface p-3.5">
      <div className="flex items-center justify-between">
        <span className="gov-section-title">AI Assessment Chain</span>
        {confidence !== undefined && (
          <span className="text-[11px] tabular-nums text-gov-faint">Confidence {(confidence * 100).toFixed(0)}%</span>
        )}
      </div>
      <div className="mt-2.5 space-y-2 text-[12.5px]">
        <div className="flex items-start gap-2.5">
          <span className="w-28 shrink-0 text-[11px] uppercase tracking-wide text-gov-faint">Detection</span>
          <span className="text-gov-text">{detection}</span>
        </div>
        <div className="flex items-start gap-2.5">
          <span className="w-28 shrink-0 text-[11px] uppercase tracking-wide text-gov-faint">Severity</span>
          <SeverityBadge severity={severity} />
        </div>
        <div className="flex items-start gap-2.5">
          <span className="w-28 shrink-0 text-[11px] uppercase tracking-wide text-gov-faint">Risk</span>
          <span className="text-gov-muted">{risk}</span>
        </div>
        <div className="flex items-start gap-2.5">
          <span className="w-28 shrink-0 text-[11px] uppercase tracking-wide text-gov-faint">Recommendation</span>
          <span className="text-gov-muted">{recommendation}</span>
        </div>
        <div className="flex items-start gap-2.5 rounded-md border border-blue-500/25 bg-blue-500/10 px-2.5 py-2">
          <span className="w-[100px] shrink-0 text-[11px] uppercase tracking-wide text-blue-300">Govt. Action</span>
          <span className="text-blue-100">{action}</span>
        </div>
      </div>
    </div>
  )
}
