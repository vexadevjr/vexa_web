import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import useProducts from '../hooks/useProducts.js'
import { useSite } from '../context/SiteContext.jsx'
import { iconFor } from '../lib/categories.js'
import { formatPrice, productPath, termsOf } from '../lib/format.js'

// Ana sayfa "Hizmetlerimiz": tek çerçeve içinde satır satır kategori listesi.
// Kategoriler ve ürünler yönetim panelinden geldiği için yeni kategori otomatik görünür.
export default function CategoryShowcase() {
  const products = useProducts()
  const { categories, routes } = useSite()
  if (!categories || !categories.length) return null

  return (
    <section id="services" aria-labelledby="hizmetler-baslik">
      <div className="vx-svc-head">
        <div>
          <span className="vx-eyebrow">Hizmetlerimiz</span>
          <h2 id="hizmetler-baslik" className="text-2xl font-bold tracking-tight text-white sm:text-3xl">İhtiyacınıza uygun hizmeti seçin</h2>
          <p className="mt-2 max-w-xl text-[14px] leading-relaxed text-vx-muted">Her kategoride hazır paketler, net fiyat ve belirli teslim süresi. Özel bir istek için yazılı teklif alabilirsiniz.</p>
        </div>
        <Link to={`${routes.contact}?konu=${encodeURIComponent('Fiyat Teklifi')}`} className="vx-svc-quote">Özel teklif iste <ArrowRight className="h-4 w-4" /></Link>
      </div>

      <div className="vx-svc-list">
        {categories.map((c, i) => {
          const Icon = iconFor(c.icon)
          const list = products.filter((p) => p.category === c.id)
          const priced = list.filter((p) => p.price != null)
          const min = priced.length ? priced.reduce((a, b) => (b.price < a.price ? b : a)) : null
          const monthly = min && termsOf(min).length > 0
          const to = list.length ? c.path : `${routes.contact}?konu=${encodeURIComponent(c.name)}`
          return (
            <article key={c.id} className="vx-svc-row">
              <div className="vx-svc-index" aria-hidden="true">{String(i + 1).padStart(2, '0')}</div>

              <div className="vx-svc-main">
                <div className="vx-svc-title">
                  <span className="vx-svc-icon"><Icon className="h-[18px] w-[18px]" /></span>
                  <h3 className="text-[18px] font-semibold text-white">{c.name}</h3>
                  <span className="vx-svc-count">{list.length} paket</span>
                </div>
                {c.description && <p className="vx-svc-desc">{c.description}</p>}
                {list.length > 0 && (
                  <ul className="vx-svc-chips">
                    {list.slice(0, 4).map((p) => (
                      <li key={p.slug}><Link to={productPath(p)} className="vx-svc-chip">{p.name}</Link></li>
                    ))}
                    {list.length > 4 && <li><Link to={c.path} className="vx-svc-chip vx-svc-chip-more">+{list.length - 4}</Link></li>}
                  </ul>
                )}
              </div>

              <div className="vx-svc-side">
                {min ? (
                  <div>
                    <div className="vx-svc-from">Başlangıç</div>
                    <div className="vx-svc-price tabular-nums">{formatPrice(min.price)}{monthly && <span> / ay</span>}</div>
                  </div>
                ) : (
                  <div className="vx-svc-from">Fiyat teklif usulüdür</div>
                )}
                <Link to={to} className="vx-svc-go" aria-label={`${c.name} ${list.length ? 'paketlerini incele' : 'için teklif iste'}`}>
                  {list.length ? 'İncele' : 'Teklif iste'} <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </article>
          )
        })}
      </div>
    </section>
  )
}
