import { Link } from 'react-router-dom'
import { ArrowRight, Check } from 'lucide-react'
import useProducts from '../hooks/useProducts.js'
import { useSite } from '../context/SiteContext.jsx'
import { iconFor } from '../lib/categories.js'
import { formatPrice, productPath, termsOf } from '../lib/format.js'

// Ana sayfa vitrini: her hizmet kategorisi için gerçek ürün sayısı, başlangıç fiyatı ve ilk paketler.
// Kategoriler ve ürünler yönetim panelinden geldiği için yeni kategori otomatik görünür.
export default function CategoryShowcase() {
  const products = useProducts()
  const { categories, routes } = useSite()
  if (!categories || !categories.length) return null

  return (
    <section id="services">
      <span className="vx-eyebrow">Hizmetlerimiz</span>
      <h2 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">İhtiyacınıza uygun hizmeti seçin</h2>
      <p className="mt-1.5 max-w-xl text-[14px] leading-relaxed text-vx-muted">Her kategoride hazır paketler, net fiyat ve belirli teslim süresi. Özel bir istek için yazılı teklif de alabilirsiniz.</p>

      <div className="vx-category-grid mt-6 grid grid-cols-1 items-stretch gap-5 md:grid-cols-2 xl:grid-cols-3">
        {categories.map((c) => {
          const Icon = iconFor(c.icon)
          const list = products.filter((p) => p.category === c.id)
          const priced = list.filter((p) => p.price != null)
          const min = priced.length ? priced.reduce((a, b) => (b.price < a.price ? b : a)) : null
          const monthly = min && termsOf(min).length > 0
          return (
            <article key={c.id} className="vx-category-card group relative flex h-full flex-col overflow-hidden rounded-2xl border border-vx-line bg-vx-card p-5 sm:p-6">
              <div className="vx-category-card-head flex items-center justify-between gap-4">
                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl border border-vx-line bg-[#302a3c] text-vx-accent-soft"><Icon className="h-6 w-6" /></span>
                <span className="rounded-md border border-vx-line bg-vx-surface px-2.5 py-1 text-[11.5px] font-semibold text-vx-muted">{list.length} paket</span>
              </div>
              <div className="mt-5 flex items-center justify-between gap-3"><h3 className="text-[19px] font-bold leading-snug tracking-tight text-white">{c.name}</h3><span className="vx-category-count shrink-0 text-[11px] font-semibold">{list.length} hizmet</span></div>
              {c.description && <p className="vx-category-description mt-2 line-clamp-3 text-[13px] leading-[1.7] text-vx-muted">{c.description}</p>}

              {list.length > 0 && (
                <ul className="vx-category-products vx-category-products mt-4 space-y-2.5 border-t border-vx-line pt-4">
                  {list.slice(0, 3).map((p) => (
                    <li key={p.slug}>
                      <Link to={productPath(p)} className="group flex min-h-[30px] items-center gap-2.5 rounded-lg px-2 py-1 text-[13px] text-zinc-200 transition-colors hover:bg-white/[0.035] transition-colors hover:text-white">
                        <Check className="h-4 w-4 shrink-0 text-vx-accent-text" /> <span className="min-w-0 flex-1 truncate">{p.name}</span>
                        <ArrowRight className="h-3.5 w-3.5 shrink-0 text-vx-muted opacity-0 transition-opacity group-hover:opacity-100" />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
              {list.length === 0 && <div className="vx-category-products mt-4 border-t border-vx-line pt-4 text-[13px] text-vx-muted">Size özel çözümler için teklif alın.</div>}

              <div className="mt-auto flex items-end justify-between gap-4 border-t border-vx-line pt-4">
                <div>
                  {min ? <><div className="text-[12px] text-vx-muted">Başlangıç fiyatı</div><div className="text-[22px] font-black tabular-nums leading-tight text-white">{formatPrice(min.price)}{monthly && <span className="text-[13px] font-medium text-vx-muted"> / ay</span>}</div></> : <div className="text-[13px] text-vx-muted">Fiyat teklif usulüdür</div>}
                </div>
                <Link to={list.length ? c.path : `${routes.contact}?konu=${encodeURIComponent(c.name)}`} className="inline-flex h-10 items-center gap-2 rounded-lg border border-vx-line bg-white/[0.025] px-4 text-[13px] font-semibold text-white transition-colors hover:border-vx-accent/60 hover:bg-vx-accent/10">{list.length ? 'İncele' : 'Teklif iste'} <ArrowRight className="h-4 w-4" /></Link>
              </div>
            </article>
          )
        })}
      </div>
    </section>
  )
}
