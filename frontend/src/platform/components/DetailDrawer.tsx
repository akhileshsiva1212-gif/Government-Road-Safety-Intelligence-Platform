import { useEffect } from 'react'

/** Right-side slide-over for record details (complaint, incident, asset, ...). */
export function DetailDrawer({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
}: {
  open: boolean
  onClose: () => void
  title: string
  subtitle?: string
  children: React.ReactNode
  footer?: React.ReactNode
}) {
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose()
    }
    if (open) document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null

  return (
    <div className="fixed inset-0 z-[1100]">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="gov-drawer-in absolute right-0 top-0 flex h-full w-[460px] max-w-[92vw] flex-col border-l border-gov-line bg-gov-panel shadow-2xl">
        <div className="flex items-start justify-between border-b border-gov-line px-5 py-4">
          <div>
            <h2 className="text-[15px] font-semibold text-gov-text">{title}</h2>
            {subtitle && <p className="mt-0.5 text-[12px] text-gov-muted">{subtitle}</p>}
          </div>
          <button
            onClick={onClose}
            className="rounded p-1 text-gov-faint transition-colors hover:bg-white/5 hover:text-gov-text"
            aria-label="Close"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>
        <div className="gov-scroll flex-1 overflow-y-auto px-5 py-4">{children}</div>
        {footer && <div className="border-t border-gov-line px-5 py-3">{footer}</div>}
      </div>
    </div>
  )
}

/** Label/value row used inside drawers. */
export function DetailRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-gov-line/50 py-2">
      <span className="shrink-0 text-[11.5px] uppercase tracking-wide text-gov-faint">{label}</span>
      <span className="text-right text-[12.5px] text-gov-text">{children}</span>
    </div>
  )
}
