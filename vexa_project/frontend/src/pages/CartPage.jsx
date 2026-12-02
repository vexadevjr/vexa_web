import { useMemo } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, ArrowLeft, Check, Clock3, LockKeyhole, PackageOpen, ShieldCheck, ShoppingBag, Trash2, AlertTriangle } from 'lucide-react'
import { useApp } from '../context/AppContext.jsx'
import { useSite } from '../context/SiteContext.jsx'
import FitImage from '../components/FitImage.jsx'
import Button from '../components/Button.jsx'
import TermPicker from '../components/TermPicker.jsx'
import { formatPrice, productPath, termsOf, totalFor, discountedTotalFor, discountInfo, termLabel, deliveryLabel } from '../lib/format.js'

export default function CartPage() {
  const { cart, removeFromCart, clearCart, setCartTerm, checkoutCart } = useApp()
  const { products = [], termDiscounts = {} } = useSite()
  const navigate = useNavigate()

  const rows = useMemo(() => cart.map(item => {
    const live = products.find(p => p.slug === item.product.slug)
    const p = live || item.product
    const terms = item.months ? termsOf(p) : []
    const validMonths = terms.length ? (terms.includes(item.months) ? item.months : terms[0]) : null
    const sale = discountInfo(p)
    const available = Boolean(live) && p.price != null
    const base = available ? totalFor(sale ? sale.old : p.price, validMonths || 1) : 0
    const total = available ? (terms.length ? discountedTotalFor(p.price, validMonths, termDiscounts) : p.price) : 0
    return { item, p, terms, months: validMonths, sale, available, base, total }
  }), [cart, products, termDiscounts])

  const valid = rows.filter(r => r.available)
  const subtotal = valid.reduce((s, r) => s + r.total, 0)
  const listTotal = valid.reduce((s, r) => s + r.base, 0)
  const savings = Math.max(0, listTotal - subtotal)

  const goCheckout = () => {
    if (!valid.length) return
    checkoutCart(valid.map(r => ({ ...r.item, months: r.months })))
    navigate('/odeme')
  }

  return (
    <div className="vx-shop-page mx-auto w-full max-w-[1180px] space-y-7">
      <div className="flex flex-wrap items-center gap-2 text-[12px] text-vx-muted">
        <Link to="/" className="hover:text-white">Ana Sayfa</Link><span>/</span><span className="text-zinc-200">Sepetim</span>
      </div>

        <header className="vx-shop-heading">
        <div>
          <span className="vx-shop-eyebrow">ALIŞVERİŞ SEPETİ</span>
          <h1 className="mt-3 text-2xl font-bold tracking-tight text-white sm:text-[32px]">Sepetinizdeki Hizmetler</h1>
          <p className="mt-1.5 max-w-xl text-[13.5px] leading-relaxed text-vx-muted">
            Abonelik sürelerini ve paket detaylarını kontrol edin, ardından tek adımda siparişinizi oluşturun.
          </p>
        </div>
        <div className="vx-cart-count">
          <ShoppingBag size={18} />
          <span>{cart.length > 0 ? `${cart.length} Hizmet Seçili` : 'Sepet Boş'}</span>
        </div>
      </header>


      {rows.length === 0 ? (
        <section className="vx-empty-cart">
          <span className="vx-empty-cart-icon"><PackageOpen size={30}/></span>
          <h2>Sepetiniz henüz boş</h2>
          <p>İhtiyacınıza uygun hizmetleri keşfedin ve alışverişinize başlayın.</p>
          <Button to="/" size="lg">Hizmetleri keşfet <ArrowRight size={17}/></Button>
        </section>
      ) : (
        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_350px]">
          <section className="min-w-0 space-y-3">
            <div className="flex items-center justify-between gap-3 px-1">
              <h2 className="text-[15px] font-bold text-white">Sepet ürünleri <span className="ml-1 font-medium text-vx-muted">({rows.length})</span></h2>
              <button onClick={clearCart} className="text-[12px] font-semibold text-vx-muted transition hover:text-rose-300">Sepeti temizle</button>
            </div>
            <ul className="space-y-3">
              {rows.map(({ item, p, terms, months, available, base, total }) => {
                const cover = (p.images || [])[0]
                return <li key={item.key} className={`vx-cart-item ${!available ? 'is-unavailable' : ''}`}>
                  <div className="flex min-w-0 gap-4">
                    <Link to={productPath(p)} className="vx-cart-product-image">
                      {cover ? <FitImage src={cover} alt={p.name} className="h-full w-full"/> : <span>{(p.name || 'V').slice(0,1)}</span>}
                    </Link>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <span className="text-[10px] font-bold uppercase tracking-[.12em] text-vx-accent-soft">{p.subCategory || 'Hizmet'}</span>
                          <Link to={productPath(p)} className="mt-1 block text-[15px] font-bold leading-snug text-white hover:text-vx-accent-soft">{p.name}</Link>
                          <span className="mt-1 inline-flex items-center gap-1.5 text-[11.5px] text-vx-muted"><Clock3 size={13}/> Tahmini teslim: {deliveryLabel(p)}</span>
                        </div>
                        <button onClick={() => removeFromCart(item.key)} aria-label={`${p.name} ürününü sepetten çıkar`} className="vx-cart-remove"><Trash2 size={16}/></button>
                      </div>
                      {available && terms.length > 0 && <div className="mt-4 max-w-[430px]">
                        <div className="mb-2 text-[11px] font-bold uppercase tracking-wide text-vx-muted">Abonelik süresi</div>
                        <TermPicker product={p} value={months} onChange={m => setCartTerm(item.key, m)} discounts={termDiscounts}/>
                      </div>}
                      {available ? <div className="mt-4 flex flex-wrap items-end justify-between gap-3 border-t border-vx-line pt-3">
                        <div className="text-[12px] text-vx-muted">{terms.length ? `${termLabel(months)} · aylık ${formatPrice(p.price)}` : 'Tek seferlik hizmet'}</div>
                        <div className="text-right">{base > total && <div className="text-[11px] text-zinc-500 line-through">{formatPrice(base)}</div>}<strong className="text-[19px] font-black tabular-nums text-white">{formatPrice(total)}</strong></div>
                      </div> : <div className="mt-3 flex items-start gap-2 border-t border-amber-500/30 pt-3 text-[12px] text-amber-200"><AlertTriangle size={15} className="mt-0.5 shrink-0"/>Bu hizmet şu anda satışta değil veya fiyatı güncellenmiş. Lütfen sepetten kaldırın.</div>}
                    </div>
                  </div>
                </li>
              })}
            </ul>
            <Link to="/" className="inline-flex items-center gap-2 py-2 text-[13px] font-semibold text-vx-accent-soft hover:text-white"><ArrowLeft size={15}/> Alışverişe devam et</Link>
          </section>

          <aside className="vx-cart-summary">
            <div className="flex items-center justify-between"><h2 className="text-[16px] font-bold text-white">Sipariş özeti</h2><span className="vx-summary-secure"><LockKeyhole size={12}/> Güvenli</span></div>
            <div className="mt-5 space-y-3 border-b border-vx-line pb-4 text-[13px]">
              <div className="flex justify-between gap-3 text-vx-muted"><span>Ürünler ({valid.length})</span><span className="tabular-nums text-zinc-200">{formatPrice(listTotal)}</span></div>
              {savings > 0 && <div className="flex justify-between gap-3 text-emerald-300"><span>Abonelik / kampanya indirimi</span><span className="tabular-nums">−{formatPrice(savings)}</span></div>}
              <div className="flex justify-between gap-3 text-vx-muted"><span>Teslimat</span><span className="text-zinc-200">Dijital teslimat</span></div>
            </div>
            <div className="flex items-end justify-between gap-3 py-4"><span className="text-[13px] font-semibold text-white">Ara toplam</span><strong className="text-[25px] font-black tabular-nums text-white">{formatPrice(subtotal)}</strong></div>
            <Button size="lg" className="w-full" onClick={goCheckout} disabled={!valid.length}>Siparişi oluştur <ArrowRight size={17}/></Button>
            <p className="mt-3 text-center text-[11px] leading-relaxed text-vx-muted">Bu aşamada ödeme alınmaz. Siparişiniz incelendikten sonra ödeme bilgileri iletilir.</p>
            <div className="mt-5 space-y-3 border-t border-vx-line pt-4">
              <div className="flex gap-2.5 text-[12px] text-vx-muted"><ShieldCheck size={16} className="shrink-0 text-emerald-400"/>Bilgileriniz güvenli bağlantı üzerinden iletilir.</div>
              <div className="flex gap-2.5 text-[12px] text-vx-muted"><Check size={16} className="shrink-0 text-vx-accent-soft"/>Kapsam ve teslim süresi sipariş öncesinde görünür.</div>
            </div>
          </aside>
        </div>
      )}
    </div>
  )
}
