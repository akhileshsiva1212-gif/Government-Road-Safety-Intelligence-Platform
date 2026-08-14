import { Link } from 'react-router-dom'

/** Page heading with breadcrumb trail and optional action buttons. */
export function PageHeader({
  crumbs,
  title,
  description,
  actions,
}: {
  crumbs: Array<{ label: string; to?: string }>
  title: string
  description?: string
  actions?: React.ReactNode
}) {
  return (
    <div className="border-b border-gov-line bg-gov-surface/60 px-6 py-4">
      <nav className="flex items-center gap-1.5 text-[11px] text-gov-faint">
        {crumbs.map((c, i) => (
          <span key={i} className="flex items-center gap-1.5">
            {i > 0 && <span>/</span>}
            {c.to ? (
              <Link to={c.to} className="transition-colors hover:text-gov-muted">
                {c.label}
              </Link>
            ) : (
              <span className="text-gov-muted">{c.label}</span>
            )}
          </span>
        ))}
      </nav>
      <div className="mt-1.5 flex items-end justify-between gap-4">
        <div>
          <h1 className="text-[19px] font-semibold leading-tight text-gov-text">{title}</h1>
          {description && <p className="mt-1 max-w-3xl text-[12.5px] text-gov-muted">{description}</p>}
        </div>
        {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
      </div>
    </div>
  )
}
