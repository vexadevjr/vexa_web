import { Link } from 'react-router-dom'
import { ArrowRight, Check, Layers } from 'lucide-react'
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
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="text-xs font-medium uppercase tracking-[0.14em] text-zinc-500">Hizmetlerimiz</span>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight text-zinc-50 sm:text-3xl">İhtiyacınıza uygun çözümü keşfedin</h2>
          <p className="mt-1.5 max-w-xl text-[14px] leading-relaxed text-zinc-400">Dijital projeleriniz için hazır paketler ve ihtiyacınıza göre şekillenen profesyonel çözümler.</p>
        </div>
        <div className="flex items-center gap-3 rounded-lg border border-white/[0.08] bg-[#111114] px-4 py-2.5">
          <Layers className="h-4 w-4 text-zinc-500" />
          <div>
            <div className="text-[13px] font-medium text-zinc-50">{categories.length} hizmet kategorisi</div>
            <div className="text-[12px] text-zinc-500">Size uygun olanı seçin</div>
          </div>
        </div>
      </div>

      <div className="vx-category-grid mt-6 grid grid-cols-1 items-stretch gap-5 md:grid-cols-2">
        {categories.map((c, i) => {
          const Icon = iconFor(c.icon)
          const list = products.filter((p) => p.category === c.id)
          const priced = list.filter((p) => p.price != null)
          const min = priced.length ? priced.reduce((a, b) => (b.price < a.price ? b : a)) : null
          const monthly = min && termsOf(min).length > 0
          return (
            <article key={c.id} className="vx-category-card flex h-full flex-col rounded-xl border border-white/[0.08] bg-[#111114] p-5 transition-colors hover:border-white/[0.16] sm:p-6">
              <div className="vx-category-card-head flex items-center justify-between gap-4">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-lg border border-white/[0.08] bg-[#18181b] text-zinc-200"><Icon className="h-5 w-5" /></span>
                <span className="font-mono text-xs text-zinc-500">{String(i + 1).padStart(2, '0')}</span>
              </div>
              <div className="mt-5 flex items-baseline justify-between gap-3">
                <h3 className="text-[18px] font-semibold leading-snug tracking-tight text-zinc-50">{c.name}</h3>
                <span className="shrink-0 font-mono text-xs text-zinc-500">{list.length} paket</span>
              </div>
              {c.description && <p className="mt-2 line-clamp-3 text-[13px] leading-[1.65] text-zinc-400">{c.description}</p>}

              <div className="mt-4 flex-1 border-t border-white/[0.06] pt-4">
                {list.length > 0 ? (
                  <>
                  <div className="mb-2 px-2 font-mono text-[10.5px] uppercase tracking-[0.12em] text-zinc-500">Kategoride öne çıkanlar</div>
                  <ul className="space-y-1">
                    {list.slice(0, 3).map((p) => (
                      <li key={p.slug}>
                        <Link to={productPath(p)} className="group flex min-h-[30px] items-center gap-2.5 rounded-md px-2 py-1 text-[13px] text-zinc-300 transition-colors hover:bg-white/[0.03] hover:text-zinc-50">
                          <Check className="h-4 w-4 shrink-0 text-zinc-500" /> <span className="min-w-0 flex-1 truncate">{p.name}</span>
                          <ArrowRight className="h-3.5 w-3.5 shrink-0 text-zinc-500 opacity-0 transition-opacity group-hover:opacity-100" />
                        </Link>
                      </li>
                    ))}
                  </ul>
                  </>
                ) : (
                  <div className="text-[13px] text-zinc-400">Size özel çözümler için teklif alın.</div>
                )}
              </div>

              <div className="flex min-h-[72px] items-center justify-between gap-4 border-t border-white/[0.06] pt-4">
                <div>
                  {min ? (
                    <>
                      <div className="text-[12px] text-zinc-500">Başlangıç fiyatı</div>
                      <div className="text-[22px] font-semibold leading-tight tracking-tight tabular-nums text-zinc-50">{formatPrice(min.price)}{monthly && <span className="text-[13px] font-medium text-zinc-400"> / ay</span>}</div>
                    </>
                  ) : (
                    <div className="text-[13px] text-zinc-400">Fiyat teklif usulüdür</div>
                  )}
                </div>
                <Link to={list.length ? c.path : `${routes.contact}?konu=${encodeURIComponent(c.name)}`} className="inline-flex h-10 shrink-0 items-center gap-2 rounded-lg border border-white/[0.08] bg-[#18181b] px-4 text-[13px] font-semibold text-zinc-100 transition-colors hover:border-white/[0.16]">{list.length ? 'Paketleri gör' : 'Teklif iste'} <ArrowRight className="h-4 w-4" /></Link>
              </div>
            </article>
          )
        })}
      </div>
    </section>
  )
}
