/** Report export helpers — PDF (jspdf), Excel (xlsx) and CSV.
 *  Heavy libraries are imported lazily inside the handlers so they never load
 *  until an officer actually exports a report. */

export interface ExportTable {
  title: string
  columns: string[]
  rows: (string | number)[][]
}

export interface ReportSpec {
  /** Report heading, e.g. "Daily Monitoring Report". */
  title: string
  /** Sub-heading, e.g. "Monitor Module — Greater Chennai". */
  subtitle: string
  /** Optional summary key/value block rendered before the tables. */
  summary?: Array<{ label: string; value: string }>
  tables: ExportTable[]
  /** File name without extension. */
  filename: string
}

const GENERATED_BY = 'Government Road Safety Intelligence Platform — Powered by NexaSecure AI'

function timestamp(): string {
  return new Date().toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export async function exportPdf(spec: ReportSpec): Promise<void> {
  const { default: JsPDF } = await import('jspdf')
  const { default: autoTable } = await import('jspdf-autotable')

  const doc = new JsPDF({ orientation: 'landscape', unit: 'pt' })
  const pageWidth = doc.internal.pageSize.getWidth()

  // Header band
  doc.setFillColor(13, 27, 54)
  doc.rect(0, 0, pageWidth, 64, 'F')
  doc.setTextColor(235, 240, 250)
  doc.setFontSize(16)
  doc.setFont('helvetica', 'bold')
  doc.text(spec.title, 40, 30)
  doc.setFontSize(10)
  doc.setFont('helvetica', 'normal')
  doc.setTextColor(160, 175, 200)
  doc.text(spec.subtitle, 40, 48)
  doc.setFontSize(8)
  doc.text(`Generated ${timestamp()}`, pageWidth - 40, 30, { align: 'right' })
  doc.text(GENERATED_BY, pageWidth - 40, 44, { align: 'right' })

  let y = 84
  if (spec.summary?.length) {
    doc.setFontSize(10)
    doc.setTextColor(40, 50, 70)
    const line = spec.summary.map((s) => `${s.label}: ${s.value}`).join('    |    ')
    doc.text(line, 40, y, { maxWidth: pageWidth - 80 })
    y += 26
  }

  for (const table of spec.tables) {
    doc.setFontSize(12)
    doc.setFont('helvetica', 'bold')
    doc.setTextColor(20, 30, 50)
    doc.text(table.title, 40, y)
    autoTable(doc, {
      startY: y + 8,
      head: [table.columns],
      body: table.rows.map((r) => r.map(String)),
      styles: { fontSize: 8, cellPadding: 4 },
      headStyles: { fillColor: [29, 78, 216], textColor: 255, fontStyle: 'bold' },
      alternateRowStyles: { fillColor: [244, 246, 250] },
      margin: { left: 40, right: 40 },
    })
    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 30
    if (y > doc.internal.pageSize.getHeight() - 80 && table !== spec.tables[spec.tables.length - 1]) {
      doc.addPage()
      y = 60
    }
  }

  doc.save(`${spec.filename}.pdf`)
}

export async function exportExcel(spec: ReportSpec): Promise<void> {
  const XLSX = await import('xlsx')
  const wb = XLSX.utils.book_new()

  if (spec.summary?.length) {
    const summaryData = [[spec.title], [spec.subtitle], [`Generated ${timestamp()}`], [], ...spec.summary.map((s) => [s.label, s.value])]
    const ws = XLSX.utils.aoa_to_sheet(summaryData)
    XLSX.utils.book_append_sheet(wb, ws, 'Summary')
  }

  for (const table of spec.tables) {
    const ws = XLSX.utils.aoa_to_sheet([[table.title], [], table.columns, ...table.rows])
    // Excel sheet names: max 31 chars, no special chars.
    const name = table.title.replace(/[\\/?*[\]:]/g, '').slice(0, 31) || 'Sheet'
    XLSX.utils.book_append_sheet(wb, ws, name)
  }

  XLSX.writeFile(wb, `${spec.filename}.xlsx`)
}

export function exportCsv(spec: ReportSpec): void {
  const lines: string[] = [`"${spec.title}"`, `"${spec.subtitle}"`, `"Generated ${timestamp()}"`, '']
  for (const table of spec.tables) {
    lines.push(`"${table.title}"`)
    lines.push(table.columns.map((c) => `"${c}"`).join(','))
    for (const row of table.rows) {
      lines.push(row.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(','))
    }
    lines.push('')
  }
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${spec.filename}.csv`
  a.click()
  URL.revokeObjectURL(url)
}
