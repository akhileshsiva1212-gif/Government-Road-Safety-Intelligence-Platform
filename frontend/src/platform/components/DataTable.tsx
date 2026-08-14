import { useMemo, useState } from 'react'

export interface Column<T> {
  key: string
  header: string
  /** Renders the cell. Defaults to the raw field value at `key`. */
  render?: (row: T) => React.ReactNode
  /** Value used for sorting (defaults to the raw field value at `key`). */
  sortValue?: (row: T) => string | number
  sortable?: boolean
  width?: string
  align?: 'left' | 'right'
}

export interface FilterDef {
  key: string
  label: string
  options: Array<{ value: string; label: string }>
}

/**
 * Enterprise data table: text search, dropdown filters, column sort and
 * pagination — all client-side over the loaded rows.
 */
export function DataTable<T extends Record<string, unknown>>({
  columns,
  rows,
  searchKeys,
  filters,
  filterFn,
  pageSize = 12,
  onRowClick,
  emptyMessage = 'No records match the current filters.',
}: {
  columns: Column<T>[]
  rows: T[]
  /** Fields matched by the free-text search box. Omit to hide the box. */
  searchKeys?: (keyof T)[]
  filters?: FilterDef[]
  /** Applies dropdown filter values; defaults to strict equality on the field. */
  filterFn?: (row: T, key: string, value: string) => boolean
  pageSize?: number
  onRowClick?: (row: T) => void
  emptyMessage?: string
}) {
  const [search, setSearch] = useState('')
  const [filterValues, setFilterValues] = useState<Record<string, string>>({})
  const [sortKey, setSortKey] = useState<string | null>(null)
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc')
  const [page, setPage] = useState(0)

  const filtered = useMemo(() => {
    let out = rows
    const q = search.trim().toLowerCase()
    if (q && searchKeys?.length) {
      out = out.filter((r) => searchKeys.some((k) => String(r[k] ?? '').toLowerCase().includes(q)))
    }
    for (const [key, value] of Object.entries(filterValues)) {
      if (!value) continue
      out = out.filter((r) => (filterFn ? filterFn(r, key, value) : String(r[key] ?? '') === value))
    }
    if (sortKey) {
      const col = columns.find((c) => c.key === sortKey)
      const val = (r: T) => col?.sortValue?.(r) ?? (r[sortKey] as string | number | undefined) ?? ''
      out = [...out].sort((a, b) => {
        const av = val(a)
        const bv = val(b)
        const cmp = typeof av === 'number' && typeof bv === 'number' ? av - bv : String(av).localeCompare(String(bv))
        return sortDir === 'asc' ? cmp : -cmp
      })
    }
    return out
  }, [rows, search, searchKeys, filterValues, filterFn, sortKey, sortDir, columns])

  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize))
  const clampedPage = Math.min(page, pageCount - 1)
  const paged = filtered.slice(clampedPage * pageSize, (clampedPage + 1) * pageSize)

  function toggleSort(col: Column<T>) {
    if (col.sortable === false) return
    if (sortKey === col.key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))
    } else {
      setSortKey(col.key)
      setSortDir('asc')
    }
  }

  return (
    <div className="gov-card overflow-hidden">
      {(searchKeys?.length || filters?.length) && (
        <div className="flex flex-wrap items-center gap-2 border-b border-gov-line px-4 py-3">
          {searchKeys?.length ? (
            <input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                setPage(0)
              }}
              placeholder="Search…"
              className="gov-input w-56"
            />
          ) : null}
          {filters?.map((f) => (
            <select
              key={f.key}
              value={filterValues[f.key] ?? ''}
              onChange={(e) => {
                setFilterValues((v) => ({ ...v, [f.key]: e.target.value }))
                setPage(0)
              }}
              className="gov-input cursor-pointer"
            >
              <option value="">{f.label}: All</option>
              {f.options.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          ))}
          <span className="ml-auto text-[11.5px] text-gov-faint">
            {filtered.length} record{filtered.length === 1 ? '' : 's'}
          </span>
          <button
            onClick={() => {
              // CSV of the CURRENT filtered view (what the officer is looking at).
              const header = columns.filter((c) => c.header).map((c) => c.header)
              const cells = filtered.map((row) =>
                columns.filter((c) => c.header).map((c) => {
                  const v = c.sortValue?.(row) ?? row[c.key]
                  return `"${String(v ?? '').replace(/"/g, '""')}"`
                }).join(','),
              )
              const blob = new Blob([[header.join(','), ...cells].join('\n')], { type: 'text/csv' })
              const a = document.createElement('a')
              a.href = URL.createObjectURL(blob)
              a.download = 'table-export.csv'
              a.click()
              URL.revokeObjectURL(a.href)
            }}
            className="gov-btn gov-btn-ghost px-2.5 py-1 text-[11.5px]"
            title="Export current view as CSV"
          >
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3" />
            </svg>
            CSV
          </button>
        </div>
      )}

      <div className="gov-scroll overflow-x-auto">
        <table className="gov-table">
          <thead>
            <tr>
              {columns.map((c) => (
                <th
                  key={c.key}
                  style={c.width ? { width: c.width } : undefined}
                  className={`${c.sortable === false ? '' : 'cursor-pointer select-none'} ${c.align === 'right' ? 'text-right' : ''}`}
                  onClick={() => toggleSort(c)}
                >
                  <span className="inline-flex items-center gap-1">
                    {c.header}
                    {sortKey === c.key && <span className="text-blue-400">{sortDir === 'asc' ? '▲' : '▼'}</span>}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {paged.length === 0 && (
              <tr>
                <td colSpan={columns.length} className="py-8 text-center text-gov-muted">
                  {emptyMessage}
                </td>
              </tr>
            )}
            {paged.map((row, i) => (
              <tr
                key={(row.id as string) ?? i}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                className={onRowClick ? 'cursor-pointer' : ''}
              >
                {columns.map((c) => (
                  <td key={c.key} className={c.align === 'right' ? 'text-right tabular-nums' : ''}>
                    {c.render ? c.render(row) : String(row[c.key] ?? '—')}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {pageCount > 1 && (
        <div className="flex items-center justify-between border-t border-gov-line px-4 py-2.5">
          <span className="text-[11.5px] text-gov-faint">
            Page {clampedPage + 1} of {pageCount}
          </span>
          <div className="flex gap-1.5">
            <button
              disabled={clampedPage === 0}
              onClick={() => setPage(clampedPage - 1)}
              className="gov-btn gov-btn-ghost px-2.5 py-1 text-[11.5px] disabled:opacity-40"
            >
              Previous
            </button>
            <button
              disabled={clampedPage >= pageCount - 1}
              onClick={() => setPage(clampedPage + 1)}
              className="gov-btn gov-btn-ghost px-2.5 py-1 text-[11.5px] disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
