import { useEffect, useMemo, useRef, useState } from 'react'
import { CornerDownLeft, Search } from 'lucide-react'
import { norm } from '../../lib/format.js'

export default function CommandPalette({ open, onClose, items }) {
  const [q, setQ] = useState('')
  const [i, setI] = useState(0)
  const ref = useRef(null)
  const list = useMemo(() => {
    const t = norm(q.trim())
    return t ? items.filter((x) => norm(`${x.label} ${x.hint || ''}`).includes(t)) : items
  }, [q, items])

  useEffect(() => {
    if (!open) return
    setQ('')
    setI(0)
    setTimeout(() => ref.current && ref.current.focus(), 0)
  }, [open])
  useEffect(() => setI(0), [q])
  if (!open) return null

  const run = (x) => {
    onClose()
    x.run()
  }
  const onKey = (e) => {
    if (e.key === 'Escape') onClose()
    else if (e.key === 'ArrowDown') { e.preventDefault(); setI((n) => Math.min(n + 1, list.length - 1)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setI((n) => Math.max(n - 1, 0)) }
    else if (e.key === 'Enter' && list[i]) { e.preventDefault(); run(list[i]) }
  }

  return (
    <div className="fixed inset-0 z-[90] flex items-start justify-center bg-black/70 p-4 pt-[12vh]" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label="Hızlı erişim" onKeyDown={onKey} className="vx-pop w-full max-w-lg overflow-hidden rounded-2xl border border-vx-line bg-vx-card shadow-2xl">
        <div className="flex items-center gap-3 border-b border-vx-line px-4">
          <Search className="h-4 w-4 shrink-0 text-vx-muted" />
          <input ref={ref} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Sayfa veya işlem ara…" aria-label="Ara" className="h-14 min-w-0 flex-1 bg-transparent text-[14px] text-white outline-none placeholder:text-vx-muted" />
          <kbd className="rounded-md border border-vx-line px-1.5 py-0.5 text-[10px] text-vx-muted">Esc</kbd>
        </div>
        <ul className="max-h-[50vh] overflow-y-auto p-2">
          {list.length === 0 && <li className="px-3 py-8 text-center text-[13px] text-vx-muted">Sonuç yok.</li>}
          {list.map((x, n) => {
            const Icon = x.icon
            return (
              <li key={x.id}>
                <button type="button" onMouseEnter={() => setI(n)} onClick={() => run(x)} className={`flex h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-[13px] font-medium ${n === i ? 'bg-vx-accent/20 text-white' : 'text-zinc-200'}`}>
                  <Icon className="h-4 w-4 shrink-0 text-vx-accent-text" />
                  <span className="flex-1">{x.label}</span>
                  {x.hint && <span className="text-[11px] text-vx-muted">{x.hint}</span>}
                  {n === i && <CornerDownLeft className="h-3.5 w-3.5 text-vx-muted" />}
                </button>
              </li>
            )
          })}
        </ul>
      </div>
    </div>
  )
}
