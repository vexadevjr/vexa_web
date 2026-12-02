
import { Link } from 'react-router-dom'
import { ArrowRight, Check, Layers3 } from 'lucide-react'
import useProducts from '../hooks/useProducts.js'
import { useSite } from '../context/SiteContext.jsx'
import { iconFor } from '../lib/categories.js'
import { formatPrice, productPath, termsOf } from '../lib/format.js'

export default function CategoryShowcase() {
  const products = useProducts()
  const { categories, routes } = useSite()

  if (!categories?.length) return null

  return (
    <section id="services" className="vx-services-section">

      <div className="vx-services-heading">
        <div>
          <span className="vx-eyebrow">HİZMETLERİMİZ</span>

          <h2 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-white">
            İhtiyacınıza uygun çözümü keşfedin
          </h2>

          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-vx-muted">
            Dijital projeleriniz için hazır paketler ve
            ihtiyacınıza göre şekillenen profesyonel çözümler.
          </p>
        </div>

        <div className="vx-services-note hidden lg:flex">
          <span className="vx-services-note-icon">
            <Layers3 size={18} />
          </span>
          <span>
            <strong>{categories.length} hizmet kategorisi</strong>
            <small>Size uygun olanı seçin</small>
          </span>
        </div>
      </div>

      <div className="vx-category-grid mt-7 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">

        {categories.map((category, index) => {
          const Icon = iconFor(category.icon)

          const list = products.filter(
            product => product.category === category.id
          )

          const priced = list.filter(product => product.price != null)

          const min = priced.length
            ? priced.reduce((a, b) => b.price < a.price ? b : a)
            : null

          const monthly = min && termsOf(min).length > 0

          const destination = list.length
            ? category.path
            : `${routes.contact}?konu=${encodeURIComponent(category.name)}`

          return (
            <article
              key={category.id}
              className="vx-service-card group"
            >

              <div className="vx-service-card-top">
                <div className="vx-service-icon">
                  <Icon size={22} />
                </div>

                <span className="vx-service-index">
                  {String(index + 1).padStart(2, '0')}
                </span>
              </div>

              <div className="mt-5 flex items-center justify-between gap-3">
                <h3 className="text-lg font-bold text-white">
                  {category.name}
                </h3>

                <span className="vx-service-count">
                  {list.length} paket
                </span>
              </div>

              <p className="vx-service-description mt-2 text-sm leading-relaxed text-vx-muted">
                {category.description ||
                  'İhtiyacınıza göre hazırlanan profesyonel çözümleri keşfedin.'}
              </p>

              <div className="vx-service-includes mt-5">
                <div className="vx-service-includes-label">
                  KATEGORİDE ÖNE ÇIKANLAR
                </div>

                {list.length > 0 ? (
                  <ul className="mt-2 space-y-1">
                    {list.slice(0, 3).map(product => (
                      <li key={product.slug}>
                        <Link
                          to={productPath(product)}
                          className="vx-service-product"
                        >
                          <span className="vx-service-check">
                            <Check size={13} />
                          </span>

                          <span className="min-w-0 flex-1 truncate">
                            {product.name}
                          </span>

                          <ArrowRight
                            size={14}
                            className="opacity-0 group-hover:opacity-70"
                          />
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-2 text-xs text-vx-muted">
                    Bu kategori için size özel çözüm hazırlayabiliriz.
                  </p>
                )}
              </div>

              <div className="vx-service-card-footer mt-auto">
                <div>
                  <span className="block text-xs text-vx-muted">
                    Başlangıç fiyatı
                  </span>

                  {min ? (
                    <strong className="mt-1 block text-xl font-bold text-white">
                      {formatPrice(min.price)}
                      {monthly && (
                        <span className="ml-1 text-xs font-medium text-vx-muted">
                          / ay
                        </span>
                      )}
                    </strong>
                  ) : (
                    <strong className="mt-1 block text-sm text-white">
                      Özel teklif
                    </strong>
                  )}
                </div>

                <Link
                  to={destination}
                  className="vx-service-action"
                >
                  {list.length ? 'Paketleri gör' : 'Teklif al'}
                  <ArrowRight size={16} />
                </Link>
              </div>

            </article>
          )
        })}

      </div>
    </section>
  )
}
