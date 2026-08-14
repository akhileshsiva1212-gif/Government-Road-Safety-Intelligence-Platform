import type { Severity } from '../lib/govApi'

const SEVERITY_CLASS: Record<string, string> = {
  low: 'gov-badge-ok',
  medium: 'gov-badge-warn',
  high: 'gov-badge-orange',
  critical: 'gov-badge-crit',
  info: 'gov-badge-info',
  warning: 'gov-badge-warn',
}

/** Consistent severity chip used across every table, map popup and card. */
export function SeverityBadge({ severity }: { severity: Severity | string }) {
  return <span className={`gov-badge ${SEVERITY_CLASS[severity] ?? 'gov-badge-neutral'}`}>{severity}</span>
}

const STATUS_CLASS: Record<string, string> = {
  // Generic lifecycle
  open: 'gov-badge-orange',
  assigned: 'gov-badge-info',
  in_progress: 'gov-badge-info',
  resolved: 'gov-badge-ok',
  closed: 'gov-badge-neutral',
  // Work orders
  created: 'gov-badge-orange',
  completed: 'gov-badge-ok',
  verified: 'gov-badge-ok',
  // Incidents / emergencies
  verifying: 'gov-badge-info',
  responding: 'gov-badge-info',
  detected: 'gov-badge-crit',
  dispatched: 'gov-badge-orange',
  // Devices / assets
  online: 'gov-badge-ok',
  offline: 'gov-badge-crit',
  maintenance: 'gov-badge-warn',
  operational: 'gov-badge-ok',
  needs_repair: 'gov-badge-orange',
  under_maintenance: 'gov-badge-warn',
  decommissioned: 'gov-badge-neutral',
  // Fleet
  on_duty: 'gov-badge-ok',
  idle: 'gov-badge-neutral',
  // Roads / conditions
  good: 'gov-badge-ok',
  fair: 'gov-badge-warn',
  poor: 'gov-badge-orange',
  active: 'gov-badge-ok',
  // Recommendations
  proposed: 'gov-badge-info',
  approved: 'gov-badge-ok',
  implemented: 'gov-badge-ok',
  declined: 'gov-badge-neutral',
}

/** Consistent status chip; underscores rendered as spaces. */
export function StatusBadge({ status }: { status: string }) {
  return (
    <span className={`gov-badge ${STATUS_CLASS[status] ?? 'gov-badge-neutral'}`}>
      {status.replace(/_/g, ' ')}
    </span>
  )
}
