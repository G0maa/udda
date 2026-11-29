const NEEDS_QUOTES = /[",\r\n]/
const FORMULA_START = /^[=+\-@\t\r]/

function cell(value: string | null): string {
  if (value === null) {
    return ''
  }
  const safe = FORMULA_START.test(value) ? `'${value}` : value
  return NEEDS_QUOTES.test(safe) || safe !== value ? `"${safe.replaceAll('"', '""')}"` : safe
}

/** RFC 4180 CSV (CRLF), with spreadsheet formula injection neutralised. */
export function toCsv(rows: Record<string, string | null>[], columns: string[]): string {
  const lines = [columns.join(','), ...rows.map(row => columns.map(column => cell(row[column] ?? null)).join(','))]
  return `${lines.join('\r\n')}\r\n`
}
