/** Vertical event timeline (incidents, dispatch logs, work-order history). */
export function Timeline({
  entries,
}: {
  entries: Array<{ at: string; label: string; detail?: string }>
}) {
  return (
    <ol className="relative ml-2 space-y-4 border-l border-gov-line pl-5">
      {entries.map((e, i) => (
        <li key={i} className="relative">
          <span
            className={`absolute -left-[26px] top-1 h-2.5 w-2.5 rounded-full border-2 border-gov-panel ${
              i === entries.length - 1 ? 'bg-blue-500' : 'bg-gov-faint'
            }`}
          />
          <div className="text-[12.5px] font-medium text-gov-text">{e.label}</div>
          {e.detail && <div className="text-[11.5px] text-gov-muted">{e.detail}</div>}
          <div className="mt-0.5 text-[10.5px] text-gov-faint">
            {new Date(e.at).toLocaleString('en-IN', {
              day: '2-digit',
              month: 'short',
              hour: '2-digit',
              minute: '2-digit',
            })}
          </div>
        </li>
      ))}
    </ol>
  )
}
