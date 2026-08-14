import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { govApi } from '../lib/govApi'

interface Answer {
  intent: string
  answer: string
  rows: Record<string, string | number>[]
  row_columns: string[]
  link: string | null
  link_label: string | null
}
interface Msg { from: 'user' | 'ai'; text: string; data?: Answer; at: number }

const FALLBACK_SUGGESTIONS = [
  'Which roads need repair?',
  'Show active emergencies.',
  'Generate today’s report.',
  'Highest risk locations?',
  'Pending complaints?',
  'Road safety score?',
  'Which department has maximum workload?',
]

/** Picks the first numeric column of an answer's rows for an inline bar chart. */
function chartableColumn(data: Answer): string | null {
  if (!data.rows.length || data.row_columns.length < 2) return null
  for (const col of data.row_columns.slice(1)) {
    if (data.rows.every((r) => typeof r[col] === 'number' || !Number.isNaN(Number(r[col])))) return col
  }
  return null
}

/** Inline horizontal bar chart rendered inside AI answers (no chart lib needed in-chat). */
function AnswerBars({ data }: { data: Answer }) {
  const col = chartableColumn(data)
  if (!col) return null
  const labelCol = data.row_columns[0]
  const rows = data.rows.slice(0, 8)
  const max = Math.max(...rows.map((r) => Number(r[col]) || 0), 1)
  return (
    <div className="mt-2 space-y-1">
      {rows.map((r, i) => {
        const v = Number(r[col]) || 0
        return (
          <div key={i} className="flex items-center gap-2 text-[10.5px]">
            <span className="w-28 truncate text-gov-faint">{String(r[labelCol])}</span>
            <span className="h-2.5 flex-1 overflow-hidden rounded-sm bg-gov-line/50">
              <span className="block h-full rounded-sm bg-gradient-to-r from-emerald-500 to-blue-500" style={{ width: `${(v / max) * 100}%` }} />
            </span>
            <span className="w-10 text-right tabular-nums text-gov-muted">{v}</span>
          </div>
        )
      })}
      <div className="text-right text-[9.5px] uppercase tracking-wide text-gov-faint">{col.replace(/_/g, ' ')}</div>
    </div>
  )
}

/** Government AI Knowledge Hub — floating premium assistant, available on every page. */
export function FloatingAssistant() {
  const [open, setOpen] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const [q, setQ] = useState('')
  const [msgs, setMsgs] = useState<Msg[]>([])
  const [busy, setBusy] = useState(false)
  const [suggestions, setSuggestions] = useState<string[]>([])
  const endRef = useRef<HTMLDivElement>(null)
  const navigate = useNavigate()

  useEffect(() => {
    if (open && suggestions.length === 0)
      govApi.get<string[]>('/gov/assistant/suggestions')
        .then((s) => setSuggestions(s.length ? s : FALLBACK_SUGGESTIONS))
        .catch(() => setSuggestions(FALLBACK_SUGGESTIONS))
  }, [open, suggestions.length])

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [msgs])

  async function ask(question: string) {
    if (!question.trim() || busy) return
    setMsgs((m) => [...m, { from: 'user', text: question, at: Date.now() }])
    setQ('')
    setBusy(true)
    try {
      const res = await govApi.post<Answer>('/gov/assistant/ask', { question })
      setMsgs((m) => [...m, { from: 'ai', text: res.answer, data: res, at: Date.now() }])
    } catch {
      setMsgs((m) => [...m, { from: 'ai', text: 'Unable to reach the Knowledge Hub service. Please try again.', at: Date.now() }])
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      {/* Launcher */}
      <button
        onClick={() => setOpen((v) => !v)}
        className="fixed bottom-5 right-5 z-[1050] flex items-center gap-2 rounded-full border border-emerald-500/50 bg-gradient-to-br from-emerald-600 to-blue-700 px-4 py-2.5 text-[13px] font-medium text-white shadow-xl transition-transform hover:scale-[1.04]"
      >
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M12 2a7 7 0 0 1 7 7c0 2.4-1.2 4.5-3 5.7V17a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2v-2.3C6.2 13.5 5 11.4 5 9a7 7 0 0 1 7-7zM9 21h6" />
        </svg>
        AI Knowledge Hub
        <span className="gov-dot gov-dot-live bg-emerald-300" />
      </button>

      {open && (
        <div
          className={`gov-card gov-fade-in fixed z-[1050] flex flex-col overflow-hidden shadow-2xl ${
            expanded
              ? 'inset-x-6 bottom-6 top-[110px]'
              : 'bottom-20 right-5 h-[560px] w-[440px] max-w-[94vw]'
          }`}
        >
          {/* Header */}
          <div className="gov-scanline flex items-center justify-between border-b border-gov-line bg-gov-surface px-4 py-3">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gov-aiSoft text-emerald-300">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M12 2a7 7 0 0 1 7 7c0 2.4-1.2 4.5-3 5.7V17a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2v-2.3C6.2 13.5 5 11.4 5 9a7 7 0 0 1 7-7zM9 21h6" />
                </svg>
              </span>
              <div>
                <div className="text-[13.5px] font-semibold text-gov-text">Government AI Knowledge Hub</div>
                <div className="text-[10.5px] text-gov-faint">Answers grounded in live platform data</div>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              {/* Clear chat — only visible when there are messages */}
              {msgs.length > 0 && (
                <button
                  onClick={() => setMsgs([])}
                  className="flex items-center gap-1 rounded-md border border-gov-line px-2 py-1 text-[10.5px] font-medium text-gov-faint transition-colors hover:border-red-500/40 hover:bg-red-500/8 hover:text-red-400"
                  title="Clear conversation"
                >
                  <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M3 6h18M19 6l-1 14H6L5 6M10 11v6M14 11v6M9 6V4h6v2"/>
                  </svg>
                  Clear
                </button>
              )}
              <button onClick={() => setExpanded((v) => !v)} className="rounded p-1.5 text-gov-faint transition-colors hover:bg-white/5 hover:text-gov-text" title={expanded ? 'Compact' : 'Expand'}>
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  {expanded ? <path d="M8 3v5H3M16 3v5h5M8 21v-5H3M16 21v-5h5" /> : <path d="M3 8V3h5M21 8V3h-5M3 16v5h5M21 16v5h-5" />}
                </svg>
              </button>
              <button onClick={() => setOpen(false)} className="rounded p-1.5 text-gov-faint transition-colors hover:bg-white/5 hover:text-gov-text" aria-label="Close">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 6 6 18M6 6l12 12" /></svg>
              </button>
            </div>
          </div>

          {/* Conversation */}
          <div className="gov-scroll flex-1 space-y-3 overflow-y-auto p-4">
            {msgs.length === 0 && (
              <div className="gov-fade-in">
                <div className="rounded-lg border border-emerald-500/25 bg-gov-aiSoft p-3 text-[12.5px] leading-relaxed text-emerald-100">
                  Good day, Officer. Ask me about roads, emergencies, complaints, budgets, risk locations or
                  department workload — I answer from the platform's live operational data and can generate reports.
                </div>
                <div className="gov-section-title mt-4 mb-2">Suggested Questions</div>
                <div className={`grid gap-1.5 ${expanded ? 'grid-cols-3' : 'grid-cols-1'}`}>
                  {(suggestions.length ? suggestions : FALLBACK_SUGGESTIONS).slice(0, expanded ? 9 : 6).map((s) => (
                    <button key={s} onClick={() => ask(s)}
                      className="rounded-md border border-gov-line px-3 py-2 text-left text-[12px] text-gov-muted transition-colors hover:border-emerald-500/40 hover:bg-gov-aiSoft hover:text-gov-text">
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {msgs.map((m, i) => (
              <div key={i} className={`gov-fade-in ${m.from === 'user' ? 'flex justify-end' : 'flex gap-2'}`}>
                {m.from === 'ai' && (
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-gov-aiSoft text-emerald-300">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M12 2a7 7 0 0 1 7 7c0 2.4-1.2 4.5-3 5.7V17a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2v-2.3C6.2 13.5 5 11.4 5 9a7 7 0 0 1 7-7z" />
                    </svg>
                  </span>
                )}
                <div className={`max-w-[92%] rounded-lg px-3 py-2 text-[12.5px] leading-relaxed ${
                  m.from === 'user' ? 'bg-blue-600/85 text-white' : 'border border-gov-line bg-gov-surface text-gov-text'
                }`}>
                  {m.text}

                  {/* Data table */}
                  {m.data?.rows && m.data.rows.length > 0 && (
                    <div className="gov-scroll mt-2 overflow-x-auto">
                      <table className="w-full text-[11px]">
                        <thead>
                          <tr>{m.data.row_columns.map((c) => <th key={c} className="border-b border-gov-line pb-1 pr-3 text-left font-semibold uppercase tracking-wide text-gov-faint">{c.replace(/_/g, ' ')}</th>)}</tr>
                        </thead>
                        <tbody>
                          {m.data.rows.slice(0, expanded ? 15 : 8).map((r, j) => (
                            <tr key={j} className="transition-colors hover:bg-white/[0.03]">
                              {m.data!.row_columns.map((c) => <td key={c} className="border-b border-gov-line/40 py-1 pr-3 text-gov-muted">{r[c]}</td>)}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {/* Inline chart for numeric answers */}
                  {m.data && m.data.rows.length > 1 && <AnswerBars data={m.data} />}

                  {/* Deep link */}
                  {m.data?.link && (
                    <button onClick={() => { navigate(m.data!.link!); setOpen(false) }}
                      className="mt-2 flex items-center gap-1 text-[11.5px] font-medium text-emerald-300 hover:text-emerald-200">
                      {m.data.link_label ?? 'Open in module'}
                      <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
                    </button>
                  )}
                </div>
              </div>
            ))}

            {busy && (
              <div className="flex items-center gap-2 text-[12px] text-gov-faint">
                <span className="gov-dot animate-pulse bg-gov-ai" />
                Analyzing platform data…
              </div>
            )}
            <div ref={endRef} />
          </div>

          {/* Composer */}
          <form onSubmit={(e) => { e.preventDefault(); ask(q) }} className="flex gap-2 border-t border-gov-line bg-gov-surface p-3">
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ask about roads, emergencies, reports…" className="gov-input flex-1" />
            <button type="submit" disabled={busy} className="gov-btn gov-btn-ai disabled:opacity-50">
              Ask
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="m22 2-7 20-4-9-9-4 20-7z" /></svg>
            </button>
          </form>
        </div>
      )}
    </>
  )
}
