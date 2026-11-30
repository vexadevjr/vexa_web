'use strict'
// CSV (Excel uyumlu: UTF-8 BOM, ; ayırıcı). Hücreler "=", "+", "-", "@" ile başlıyorsa formül enjeksiyonuna karşı başına ' eklenir.
const cell = (v) => {
  let s = v == null ? '' : v instanceof Date ? v.toISOString() : String(v)
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`
  return `"${s.replace(/"/g, '""')}"`
}
function toCsv(rows, columns) {
  const head = columns.map((c) => cell(c.label)).join(';')
  const body = rows.map((r) => columns.map((c) => cell(typeof c.get === 'function' ? c.get(r) : r[c.key])).join(';'))
  return `\uFEFF${[head, ...body].join('\r\n')}\r\n`
}
module.exports = { toCsv }
