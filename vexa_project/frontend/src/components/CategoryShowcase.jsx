import { Link } from 'react-router-dom'
import { ArrowUpRight } from 'lucide-react'
import useProducts from '../hooks/useProducts.js'
import { useSite } from '../context/SiteContext.jsx'
import { iconFor } from '../lib/categories.js'
import { formatPrice, productPath, termsOf } from '../lib/format.js'

const pad = (n) => String(n).padStart(2, '0')

export default function CategoryShowcase() {
  const products = useProducts()
  const { categories, routes } = useSite()
  if (!categories || !categories.length) return null

  return (
    <section id="services">
      <div className="vx-sec-head">
        <div>
          <span className="vx-eyebrow">Hizmetlerimiz</span>
          <h2>İhtiyacınıza uygun hizmeti seçin</h2>
          <p>Hazır paketler, net fiyat ve belirli teslim süresi. Listede olmayan bir istek için yazılı teklif hazırlarız.</p>
        </div>
        <Link to={`${routes.contact}?konu=Fiyat%20Teklifi`} className="vx-link">Özel teklif iste <ArrowUpRight className="h-4 w-4" /></Link>
      </div>

      <div className="vx-cats">
        {categories.map((c, i) => {
          const Icon = iconFor(c.icon)
          const list = products.filter((p) => p.category === c.id)
          const priced = list.filter((p) => p.price != null)
          const min = priced.length ? priced.reduce((a, b) => (b.price < a.price ? b : a)) : null
          const monthly = min && termsOf(min).length > 0
          const target = list.length ? c.path : `${routes.contact}?konu=${encodeURIComponent(c.name)}`
          return (
            <article key={c.id} className="vx-cat-row">
              <span className="vx-mono vx-cat-n">{pad(i + 1)}</span>
              <div className="vx-cat-main">
                <h3>
                  <Icon className="h-5 w-5" />
                  <Link to={target}>{c.name}</Link>
                </h3>
                {c.description && <p>{c.description}</p>}
                {list.length > 0 && (
                  <ul className="vx-cat-chips">
                    {list.slice(0, 4).map((p) => <li key={p.slug}><Link to={productPath(p)}>{p.name}</Link></li>)}
                    {list.length > 4 && <li className="vx-mono vx-cat-more">+{list.length - 4}</li>}
                  </ul>
                )}
              </div>
              <div className="vx-cat-price">
                {min ? (
                  <>
                    <small>Başlangıç</small>
                    <b className="vx-mono">{formatPrice(min.price)}{monthly && <span> / ay</span>}</b>
                  </>
                ) : <small>{list.length ? 'Teklif usulü' : 'Teklif iste'}</small>}
              </div>
              <ArrowUpRight className="vx-cat-arrow h-5 w-5" aria-hidden="true" />
            </article>
          )
        })}
      </div>
    </section>
  )
}
