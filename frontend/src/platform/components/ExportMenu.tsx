import { useEffect, useRef, useState } from 'react'
import { exportCsv, exportExcel, exportPdf, type ReportSpec } from '../lib/exports'

/** PDF / Excel / CSV export dropdown. Accepts a spec factory so data is
 *  gathered at click time (fresh) rather than on every render. */
export function ExportMenu({ buildSpec, label = 'Export' }: { buildSpec: () => ReportSpec; label?: string }) {
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState<string | null>(null)
  const boxRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function onDocClick(e: MouseEvent) {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onDocClick)
    return () => document.removeEventListener('mousedown', onDocClick)
  }, [])

  async function run(kind: 'pdf' | 'excel' | 'csv') {
    setBusy(kind)
    try {
      const spec = buildSpec()
      if (kind === 'pdf') await exportPdf(spec)
      else if (kind === 'excel') await exportExcel(spec)
      else exportCsv(spec)
    } finally {
      setBusy(null)
      setOpen(false)
    }
  }

  return (
    <div ref={boxRef} className="relative">
      <button onClick={() => setOpen((v) => !v)} className="gov-btn gov-btn-ghost">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3" />
        </svg>
        {label}
      </button>
      {open && (
        <div className="gov-card absolute right-0 top-10 z-50 w-44 p-1.5">
          {(
            [
              ['pdf', 'PDF Document'],
              ['excel', 'Excel Workbook'],
              ['csv', 'CSV File'],
            ] as const
          ).map(([kind, text]) => (
            <button
              key={kind}
              disabled={busy !== null}
              onClick={() => run(kind)}
              className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-[12.5px] text-gov-muted transition-colors hover:bg-white/5 hover:text-gov-text disabled:opacity-50"
            >
              {busy === kind ? 'Generating…' : text}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
