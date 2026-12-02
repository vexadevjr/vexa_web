import { Link } from 'react-router-dom'
import { ArrowRight, Check, Clock, ShoppingCart } from 'lucide-react'
import StarBar from './StarBar.jsx'
import { useRatings, ratingOf } from '../hooks/useLive.js'
import { useApp } from '../context/AppContext.jsx'
import { siteConfig } from '../config/siteConfig.js'
import { deliveryLabel, discountInfo, productPath, termsOf, totalFor, discountedTotalFor, formatPrice } from '../lib/format.js'
import { useSite } from '../context/SiteContext.jsx'

const BTN = 'inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-lg px-3 text-[13px] font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-400'
const BTN_PRIMARY = `${BTN} bg-violet-600 text-white hover:bg-violet-500`
const BTN_SECONDARY = `${BTN} border border-white/[0.08] bg-[#18181b] text-zinc-100 hover:border-white/[0.16]`

// Compact listing card. The whole card opens the product page (stretched link); the buy button stays separately clickable.
export default function ProductCard({ product, categoryName = '' }) {
  const { addToCart, cart, openCart } = useApp()
  const { termMonths, termDiscounts } = useSite()
  const rate = ratingOf(useRatings(), product)
  const quote = product.price == null
  const cover = (product.images || [])[0]
  const sale = discountInfo(product)
  const terms = termsOf(product)
  const months = terms.includes(termMonths) ? termMonths : (terms[0] || 1)
  const termPct = terms.length ? Number(termDiscounts?.[months]) || 0 : 0
  const termTotal = terms.length && product.price != null ? discountedTotalFor(product.price, months, termDiscounts) : product.price
  const to = productPath(product)
  const termOldTotal = terms.length && product.price != null ? totalFor(sale ? sale.old : product.price, months) : null
  const inCart = cart.some((i) => i.key === `${product.slug}:${terms.length ? months : 'once'}`)

  return (
    <article id={product.slug} className="group relative flex h-full flex-col justify-between rounded-xl border border-white/[0.08] bg-[#111114] p-3 transition-colors hover:border-white/[0.16]">
      <div>
        <div className="relative aspect-[16/9] overflow-hidden rounded-lg border border-white/[0.06] bg-[#09090b]">
          {cover ? (
            <img src={cover} alt={product.name} loading="lazy" className="h-full w-full object-contain object-center" />
          ) : (
            <div className="grid h-full w-full place-items-center text-4xl font-bold text-zinc-600">{(product.name || '?').slice(0, 1)}</div>
          )}
          <div className="absolute left-2 top-2 flex flex-wrap gap-1.5">
            {sale && <span className="inline-flex h-6 items-center rounded-md border border-rose-500/40 bg-zinc-950/90 px-2 text-xs font-medium text-rose-300">%{sale.pct} İndirim</span>}
            {product.popular && <span className="inline-flex h-6 items-center rounded-md border border-white/10 bg-zinc-950/90 px-2 text-xs font-medium text-zinc-200">En Çok Tercih Edilen</span>}
          </div>
          {(product.images || []).length > 1 && <span className="absolute bottom-2 right-2 inline-flex h-6 items-center rounded-md border border-white/10 bg-zinc-950/90 px-2 font-mono text-xs text-zinc-300">{product.images.length} fotoğraf</span>}
        </div>

        <div className="px-1.5 pt-3">
          <div className="min-h-[16px] text-[11px] font-medium uppercase tracking-wide text-zinc-500">{categoryName ? `${categoryName}${product.subCategory ? ' · ' : ''}` : ''}{product.subCategory}</div>
          <h3 className="mt-0.5 text-[15px] font-semibold leading-snug text-zinc-50">
            <Link to={to} className="transition-colors after:absolute after:inset-0 after:rounded-xl after:content-[''] focus-visible:after:ring-2 focus-visible:after:ring-violet-400">{product.name}</Link>
          </h3>
          <div className="mt-1 flex items-center gap-1.5 text-[11.5px]">
            <StarBar value={rate ? rate.average : 0} className="h-3.5 w-3.5" />
            {rate ? <><b className="font-semibold tabular-nums text-zinc-50">{rate.average.toFixed(1)}</b><span className="text-zinc-400">({rate.count} değerlendirme)</span></> : <span className="text-zinc-500">Henüz değerlendirme yok</span>}
          </div>
          <p className="mt-2 min-h-[36px] text-[12.5px] leading-snug text-zinc-400 line-clamp-2">{product.tagline}</p>

          <ul className="mt-2.5 min-h-[72px] space-y-1.5">
            {(product.features || []).slice(0, 3).map((f) => (
              <li key={f} className="flex items-start gap-2 text-[12.5px] text-zinc-300"><Check className="mt-0.5 h-4 w-4 shrink-0 text-zinc-500" /><span className="line-clamp-1">{f}</span></li>
            ))}
          </ul>
        </div>
      </div>

      <div className="px-1.5 pt-3">
        <div className="flex min-h-[64px] items-end justify-between gap-3 border-t border-white/[0.06] pt-3">
          <div className="min-w-0">
            {product.price == null ? (
              <div className="text-[22px] font-semibold tracking-tight text-zinc-50">Teklif alın</div>
            ) : (
              <>
                <div className="flex flex-wrap items-baseline gap-2">
                  <span className="text-[22px] font-semibold tracking-tight tabular-nums text-zinc-50">{formatPrice(terms.length ? termTotal : product.price)}</span>
                  {terms.length > 0 && termOldTotal > termTotal && <span className="text-[13px] tabular-nums text-zinc-500 line-through">{formatPrice(termOldTotal)}</span>}
                  {!terms.length && sale && <span className="text-[13px] tabular-nums text-zinc-500 line-through">{formatPrice(sale.old)}</span>}
                </div>
                {terms.length > 0 && termPct > 0 && <div className="mt-1 text-[11px] text-emerald-400">Seçilen döneme özel %{termPct} indirim</div>}
              </>
            )}
          </div>
          <div className="whitespace-nowrap pb-1 text-right text-[12px] text-zinc-400"><Clock className="-mt-0.5 mr-1 inline h-3.5 w-3.5" />{deliveryLabel(product)}</div>
        </div>
        <div className="relative z-10 mt-3 flex items-center gap-2">
          {quote ? (
            <Link to={`${siteConfig.routes.contact}?konu=${encodeURIComponent(product.name)}`} className={BTN_PRIMARY}>Teklif İste</Link>
          ) : inCart ? (
            <button type="button" onClick={openCart} className={BTN_SECONDARY}><Check className="h-4 w-4 text-emerald-400" /> Sepette</button>
          ) : (
            <button type="button" onClick={() => addToCart(product, terms.length ? months : null)} className={BTN_PRIMARY}><ShoppingCart className="h-4 w-4" /> Sepete Ekle</button>
          )}
          <Link to={to} className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg border border-white/[0.08] px-3 text-[13px] font-semibold text-zinc-300 transition-colors hover:border-white/[0.16] hover:text-zinc-50" aria-label={`${product.name} detayları`}>Detay <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" /></Link>
        </div>
      </div>
    </article>
  )
}
