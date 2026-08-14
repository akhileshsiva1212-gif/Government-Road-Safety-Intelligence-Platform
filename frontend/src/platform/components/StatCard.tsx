/** KPI stat tile used on every overview dashboard. */
export function StatCard({
  label,
  value,
  sub,
  tone = 'neutral',
  icon,
}: {
  label: string
  value: string | number
  sub?: string
  tone?: 'neutral' | 'ok' | 'warn' | 'crit' | 'accent'
  icon?: React.ReactNode
}) {
  const toneColor = {
    neutral: 'text-gov-text',
    ok: 'text-emerald-400',
    warn: 'text-amber-400',
    crit: 'text-red-400',
    accent: 'text-blue-400',
  }[tone]

  return (
    <div className="gov-card px-4 py-3">
      <div className="flex items-center justify-between gap-2">
        <span className="gov-section-title">{label}</span>
        {icon && <span className="text-gov-faint">{icon}</span>}
      </div>
      <div className={`mt-1.5 text-[22px] font-semibold tabular-nums leading-none ${toneColor}`}>{value}</div>
      {sub && <div className="mt-1.5 text-[11px] text-gov-muted">{sub}</div>}
    </div>
  )
}
