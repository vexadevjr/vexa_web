import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Search, ArrowUpRight, X, Sparkles } from 'lucide-react'
import useProducts from '../hooks/useProducts.js'
import { useSite } from '../context/SiteContext.jsx'
import { norm, productPath, priceLabel } from '../lib/format.js'


export default function SearchBox() {
  const products = useProducts()
  const { serviceCards, categories } = useSite()
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const boxRef = useRef(null)

  // real-time filtering across products and the four main service areas
  const results = useMemo(() => {
    const term = norm(query.trim())
    if (term.length < 2) return []

    const fromProducts = products
      .filter((p) => norm([p.name, p.tagline, p.subCategory, p.category, ...(p.tags || []), ...(p.features || [])].join(' ')).includes(term))
      .map((p) => ({ key: p.slug, title: p.name, meta: (categories.find((c) => c.id === p.category) || {}).name || '', price: priceLabel(p), to: productPath(p) }))

    const fromServices = serviceCards
      .filter((s) => norm(`${s.title} ${s.desc}`).includes(term))
      .filter((s) => !fromProducts.some((r) => r.to === s.to))
      .map((s) => ({ key: s.title, title: s.title, meta: 'Hizmet', price: '', to: s.to }))

    return [...fromProducts, ...fromServices].slice(0, 7)
  }, [query, products, serviceCards, categories])

  useEffect(() => {
    const onDown = (e) => {
      if (boxRef.current && !boxRef.current.contains(e.target)) setOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [])

  function go(to) {
    setOpen(false)
    setQuery('')
    navigate(to)
  }

  const showPanel = open && query.trim().length >= 2

  return (
    <div ref={boxRef} className="vx-search relative flex-1 max-w-[520px]">
      <label className={`vx-search-field flex items-center gap-3 h-[48px] px-4 rounded-2xl border transition-all ${open ? 'is-open' : ''}`}>
        <span className="vx-search-icon grid h-8 w-8 shrink-0 place-items-center rounded-xl">
          <Search className="w-[17px] h-[17px]" />
        </span>
        <input
          type="search"
          value={query}
          placeholder="Hizmet, paket veya çözüm ara..."
          aria-label="Hizmet, paket veya çözüm ara"
          onChange={(e) => {
            setQuery(e.target.value)
            setOpen(true)
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && results[0]) go(results[0].to)
            if (e.key === 'Escape') setOpen(false)
          }}
          className="min-w-0 flex-1 bg-transparent outline-none text-[13px] font-medium text-white placeholder:text-vx-muted"
        />
        {query ? (
          <button type="button" aria-label="Aramayı temizle" onClick={() => { setQuery(''); setOpen(true) }} className="grid h-7 w-7 shrink-0 place-items-center rounded-lg text-vx-muted hover:bg-white/10 hover:text-white">
            <X className="h-4 w-4" />
          </button>
        ) : (
          <span className="vx-search-hint hidden lg:inline-flex items-center rounded-lg border px-2 py-1 text-[10px] font-semibold">ARA</span>
        )}
      </label>

      {showPanel && (
        <div className="vx-search-results absolute left-0 right-0 top-[58px] z-50 overflow-hidden rounded-2xl border">
          <div className="flex items-center justify-between border-b border-white/[0.07] px-4 py-3">
            <span className="text-[11px] font-bold uppercase tracking-[.13em] text-vx-muted">Arama sonuçları</span>
            <span className="text-[11px] text-vx-muted">{results.length} sonuç</span>
          </div>
          {results.length === 0 ? (
            <div className="px-5 py-7 text-center">
              <span className="mx-auto grid h-10 w-10 place-items-center rounded-xl bg-vx-accent/15 text-vx-accent-soft"><Search className="h-5 w-5" /></span>
              <p className="mt-3 text-[13px] font-semibold text-white">Sonuç bulunamadı</p>
              <p className="mt-1 text-[12px] text-vx-muted">Farklı bir kelime deneyebilir veya özel teklif isteyebilirsiniz.</p>
            </div>
          ) : (
            <ul className="max-h-[min(420px,65vh)] overflow-y-auto p-1.5">
              {results.map((r) => (
                <li key={r.key}>
                  <button
                    type="button"
                    onClick={() => go(r.to)}
                    className="vx-search-result group w-full flex items-center gap-3 rounded-xl px-3 py-3 text-left transition-colors"
                  >
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-vx-accent/20 bg-vx-accent/10 text-vx-accent-soft">
                      {r.price ? <Sparkles className="h-4 w-4" /> : <Search className="h-4 w-4" />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13px] font-semibold text-white">{r.title}</span>
                      <span className="mt-0.5 block text-[11px] text-vx-muted">{r.meta}</span>
                    </span>
                    {r.price && <span className="shrink-0 text-[12px] font-bold text-vx-accent-soft">{r.price}</span>}
                    <ArrowUpRight className="h-4 w-4 shrink-0 text-vx-muted transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-white" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}
