import { useState } from 'react'
import { createPortal } from 'react-dom'
import { Link, useNavigate } from 'react-router-dom'
import { Menu, ShoppingCart, Bell, Search, X, Trash2, ArrowRight, PackageOpen, Check, ShieldCheck, Lock, AlertTriangle, LifeBuoy, Package, Clock, Undo2 } from 'lucide-react'
import { siteConfig } from '../config/siteConfig.js'
import UserMenu from './UserMenu.jsx'
import SearchBox from './SearchBox.jsx'
import AnnouncementPill, { useActiveAnnouncement } from './AnnouncementBanner.jsx'
import vLogo from '../assets/vexstar-logo.png'
import { useApp } from '../context/AppContext.jsx'
import FitImage from './FitImage.jsx'
import { api } from '../lib/api.js'
import { formatPrice, discountedTotalFor, totalFor, termsOf, termLabel, discountInfo, productPath, deliveryLabel } from '../lib/format.js'
import { useSite } from '../context/SiteContext.jsx'
import { useEffect, useRef } from 'react'

// ───────── Sepet paneli (sağdan açılır) ─────────
function useCartRows() {
  const { cart } = useApp()
  const { products, termDiscounts = {} } = useSite()
  return cart.map((item) => {
    const live = (products || []).find((p) => p.slug === item.product.slug)
    const p = live || item.product
    const m = item.months || null
    const sale = discountInfo(p)
    const unavailable = !live || p.price == null
    const badTerm = Boolean(m) && !termsOf(p).includes(m)
    const ok = !unavailable && !badTerm
    const unit = ok ? (sale ? sale.old : p.price) : 0
    const list = ok ? totalFor(unit, m || 1) : 0
    const total = ok ? (m ? discountedTotalFor(p.price, m, termDiscounts) : p.price) : 0
    const old = list
    return { item, p, m, ok, unavailable, badTerm, list, old, total, termPct: m ? Number(termDiscounts[m]) || 0 : 0 }
  })
}

function CartDrawer() {
  const { cartOpen, closeCart, removeFromCart, clearCart, restoreCartItems, setCartTerm, checkoutCart, cart } = useApp()
  const rows = useCartRows()
  const [off, setOff] = useState([]) // seçimi kaldırılan satırlar (varsayılan: hepsi seçili)
  const [undo, setUndo] = useState(null) // { items, text }
  useEffect(() => {
    if (!undo) return undefined
    const t = setTimeout(() => setUndo(null), 7000)
    return () => clearTimeout(t)
  }, [undo])
  const removeOne = (item) => { removeFromCart(item.key); setUndo({ items: [item], text: 'Ürün sepetten çıkarıldı' }) }
  const clearAll = () => { const all = cart.slice(); clearCart(); setUndo({ items: all, text: 'Sepet temizlendi' }) }
  useEffect(() => {
    if (!cartOpen) return undefined
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const key = (e) => e.key === 'Escape' && closeCart()
    window.addEventListener('keydown', key)
    return () => { document.body.style.overflow = prev; window.removeEventListener('keydown', key) }
  }, [cartOpen, closeCart])
  if (!cartOpen) return null

  const valid = rows.filter((r) => r.ok && !off.includes(r.item.key))
  const selectable = rows.filter((r) => r.ok)
  const allOn = selectable.length > 0 && valid.length === selectable.length
  const listSum = valid.reduce((a, r) => a + r.list, 0)
  const totalSum = valid.reduce((a, r) => a + r.total, 0)
  const saving = Math.max(0, Math.round((listSum - totalSum) * 100) / 100)

  return createPortal(
    <div className="fixed inset-0 z-[60]" role="dialog" aria-modal="true" aria-label="Sepetim">
      <div className="absolute inset-0 bg-black/70" onClick={closeCart} />
      <aside className="absolute right-0 top-0 flex h-full w-full max-w-[440px] flex-col border-l border-vx-line bg-vx-surface shadow-2xl shadow-black/60" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
        <div className="flex items-center justify-between border-b border-vx-line px-5 py-4">
          <div>
            <div className="text-[17px] font-bold text-white">Sepetim <span className="font-medium text-vx-muted">({rows.length} ürün)</span></div>
            {rows.length > 0 && <button onClick={clearAll} className="mt-0.5 text-[12px] font-semibold text-vx-muted hover:text-rose-300">Sepeti temizle</button>}
          </div>
          <button onClick={closeCart} aria-label="Sepeti kapat" className="grid h-10 w-10 place-items-center rounded-xl border border-vx-line bg-vx-card text-white hover:bg-vx-line"><X className="h-5 w-5" /></button>
        </div>

        {rows.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center px-8 text-center">
            <span className="grid h-16 w-16 place-items-center rounded-3xl bg-vx-card text-vx-accent-text"><PackageOpen className="h-8 w-8" /></span>
            <div className="mt-4 text-[17px] font-semibold text-white">Sepetiniz boş</div>
            <p className="mt-1.5 text-[13px] text-vx-muted">Beğendiğiniz hizmetleri sepete ekleyin, tek yerden sipariş verin.</p>
            <button onClick={closeCart} className="mt-6 h-11 rounded-xl bg-vx-accent px-6 text-[14px] font-bold text-white hover:bg-vx-accent-hover">Alışverişe Devam Et</button>
          </div>
        ) : (
          <>
            {selectable.length > 1 && (
              <div className="flex items-center justify-between border-b border-vx-line bg-vx-card/50 px-5 py-2.5 text-[12.5px]">
                <label className="inline-flex cursor-pointer items-center gap-2 font-semibold text-zinc-200"><input type="checkbox" className="h-4 w-4 accent-violet-500" checked={allOn} onChange={(e) => setOff(e.target.checked ? [] : selectable.map((r) => r.item.key))} /> Tümünü seç</label>
                <span className="text-vx-muted">{valid.length}/{selectable.length} ürün seçili</span>
              </div>
            )}
            <ul className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
              {rows.map(({ item, p, m, ok, unavailable, badTerm, list, old, total, termPct }) => {
                const cover = (p.images || [])[0]
                return (
                  <li key={item.key} className={`rounded-2xl border p-3 ${ok ? 'border-vx-line bg-vx-card' : 'border-amber-500/40 bg-amber-500/5'}`}>
                    <div className="flex gap-3">
                      {selectable.length > 1 && <input type="checkbox" disabled={!ok} aria-label={`${p.name} siparişe dahil`} checked={ok && !off.includes(item.key)} onChange={(e) => setOff((l) => (e.target.checked ? l.filter((x) => x !== item.key) : [...l, item.key]))} className="mt-1 h-4 w-4 shrink-0 accent-violet-500" />}
                      <Link to={productPath(p)} onClick={closeCart} className="block h-[72px] w-[72px] shrink-0 overflow-hidden rounded-xl border border-vx-line bg-vx-surface">
                        {cover ? <FitImage src={cover} alt={p.name} className="h-full w-full" /> : <span className="grid h-full w-full place-items-center bg-gradient-to-br from-vx-accent/30 to-vx-surface text-xl font-black text-white/60">{(p.name || '?').slice(0, 1)}</span>}
                      </Link>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <Link to={productPath(p)} onClick={closeCart} className="line-clamp-2 text-[14px] font-semibold leading-snug text-white hover:text-vx-accent-soft">{p.name}</Link>
                          <button onClick={() => removeOne(item)} aria-label={`${p.name} ürününü sepetten çıkar`} className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-vx-muted hover:bg-rose-500/10 hover:text-rose-300"><Trash2 className="h-4 w-4" /></button>
                        </div>
                        <div className="mt-0.5 text-[12px] text-vx-muted">{p.subCategory || 'Hizmet'}{!m && p.period ? ` · ${p.period}` : ''}</div>
                        {ok && <div className="mt-1 inline-flex items-center gap-1 text-[11.5px] text-zinc-400"><Clock className="h-3 w-3" /> Teslim: {deliveryLabel(p)}</div>}
                      </div>
                    </div>

                    {m && (
                      <div className="mt-3" role="radiogroup" aria-label="Abonelik süresi">
                        <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-vx-muted">Abonelik süresi</div>
                        <div className="grid grid-cols-4 gap-1.5">
                          {termsOf(p).map((t) => (
                            <button key={t} type="button" role="radio" aria-checked={t === m} onClick={() => setCartTerm(item.key, t)} className={`h-9 rounded-lg border text-[12px] font-semibold transition-colors ${t === m ? 'border-vx-accent bg-vx-accent/20 text-white' : 'border-vx-line bg-vx-surface text-zinc-300 hover:border-vx-accent-text/40'}`}>{t === 12 ? 'Yıllık' : `${t} Ay`}</button>
                          ))}
                        </div>
                      </div>
                    )}

                    {ok ? (
                      <div className="mt-3 flex items-end justify-between gap-3 border-t border-vx-line pt-3">
                        <div className="text-[12px] text-vx-muted">{m ? `${termLabel(m)} · aylık ${formatPrice(p.price)}` : 'Tek seferlik'}{termPct > 0 && <div className="mt-0.5 font-semibold text-emerald-400">%{termPct} dönem indirimi</div>}</div>
                        <div className="text-right">
                          {old > total && <div className="text-[12px] tabular-nums text-zinc-500 line-through">{formatPrice(old)}</div>}
                          <div className="text-[18px] font-black tabular-nums text-white">{formatPrice(total)}</div>
                        </div>
                      </div>
                    ) : (
                      <div className="mt-3 flex items-start gap-2 border-t border-amber-500/30 pt-3 text-[12px] text-amber-200"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />{badTerm ? 'Bu abonelik süresi artık sunulmuyor. Yukarıdan başka bir süre seçin.' : unavailable ? 'Bu ürün artık satışta değil veya fiyatı değişti. Sepetten çıkarın.' : ''}</div>
                    )}
                  </li>
                )
              })}
            </ul>

            {undo && (
              <div role="status" className="mx-4 mb-2 flex items-center justify-between gap-3 rounded-xl border border-vx-line bg-vx-card px-4 py-2.5 text-[12.5px] text-zinc-200">
                <span>{undo.text}</span>
                <button onClick={() => { restoreCartItems(undo.items); setUndo(null) }} className="inline-flex items-center gap-1 font-bold text-vx-accent-text hover:text-white"><Undo2 className="h-3.5 w-3.5" /> Geri al</button>
              </div>
            )}
            <div className="border-t border-vx-line bg-vx-card px-5 pb-5 pt-4" style={{ paddingBottom: 'calc(1.25rem + env(safe-area-inset-bottom))' }}>
              <div className="space-y-1.5 text-[13px]">
                <div className="flex justify-between text-vx-muted"><span>Seçili ürünlerin toplamı</span><span className="tabular-nums">{formatPrice(listSum)}</span></div>
                {saving > 0 && <div className="flex justify-between font-semibold text-emerald-400"><span>Toplam indirim</span><span className="tabular-nums">−{formatPrice(saving)}</span></div>}
                <div className="flex items-baseline justify-between pt-1.5"><span className="text-[14px] font-semibold text-white">Ödenecek tutar</span><span className="text-[24px] font-black tabular-nums text-white">{formatPrice(totalSum)}</span></div>
              </div>
              {saving > 0 && <div className="mt-2 rounded-lg bg-emerald-500/10 px-3 py-2 text-center text-[12px] font-semibold text-emerald-300">Bu sepette {formatPrice(saving)} tasarruf ediyorsunuz</div>}
              <button disabled={!valid.length} onClick={() => checkoutCart(valid.map((r) => r.item))} className="mt-3 flex h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-violet-500 to-violet-700 text-[15px] font-bold text-white ring-1 ring-inset ring-white/20 transition hover:from-violet-400 hover:to-violet-600 disabled:cursor-not-allowed disabled:opacity-50">
                <Lock className="h-4 w-4" /> {valid.length ? `Seçilenleri Onayla (${valid.length})` : 'Ürün seçin'} <ArrowRight className="h-4 w-4" />
              </button>
              {valid.length > 1 && <p className="mt-2 text-center text-[11.5px] text-vx-muted">Sepetinizdeki {valid.length} hizmet tek ekranda, tek onayla sipariş edilir.</p>}
              <p className="mt-1.5 flex items-center justify-center gap-1.5 text-[11.5px] text-vx-muted"><ShieldCheck className="h-3.5 w-3.5" /> Bu adımda ödeme alınmaz · İş başlamadan ücretsiz iptal</p>
            </div>
          </>
        )}
      </aside>
    </div>,
    document.body
  )
}

// "Sepete eklendi" bildirimi
// E-posta doğrulaması bekleyen hesap için dikkat çekici hatırlatma: modal kapatılsa bile kullanıcı habersiz kalmaz
function VerifyReminder() {
  const { pendingVerify, authOpen, user, openAuth } = useApp()
  const [hidden, setHidden] = useState(false)
  if (!pendingVerify || authOpen || user || hidden) return null
  return createPortal(
    <div role="alert" className="fixed bottom-4 left-1/2 z-[58] w-[min(94vw,520px)] -translate-x-1/2 overflow-hidden rounded-2xl border border-vx-accent/60 bg-vx-card shadow-2xl shadow-black/60">
      <div className="flex items-center gap-3.5 p-4">
        <span className="relative grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-vx-accent/20 text-vx-accent-soft">
          <Bell className="h-5 w-5" />
          <span className="absolute -right-1 -top-1 flex h-3.5 w-3.5"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-rose-500/70" /><span className="relative inline-flex h-3.5 w-3.5 rounded-full bg-rose-500" /></span>
        </span>
        <div className="min-w-0 flex-1">
          <div className="text-[14px] font-bold text-white">Hesabınız henüz etkin değil</div>
          <div className="truncate text-[12.5px] text-vx-muted">{pendingVerify.masked} adresine gelen 6 haneli kodu girin.</div>
        </div>
        <button onClick={() => openAuth('verify')} className="h-10 shrink-0 rounded-xl bg-vx-accent px-4 text-[13px] font-bold text-white hover:bg-vx-accent-hover">Kodu gir</button>
        <button onClick={() => setHidden(true)} aria-label="Gizle" className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-vx-muted hover:text-white"><X className="h-4 w-4" /></button>
      </div>
    </div>,
    document.body
  )
}

function CartToast() {
  const { cartToast, dismissCartToast, openCart } = useApp()
  useEffect(() => {
    if (!cartToast) return undefined
    const t = setTimeout(dismissCartToast, 4500)
    return () => clearTimeout(t)
  }, [cartToast, dismissCartToast])
  if (!cartToast) return null
  const added = cartToast.kind === 'added'
  return createPortal(
    <div role="status" className="fixed right-4 top-[84px] z-[55] w-[min(92vw,360px)] overflow-hidden rounded-2xl border border-vx-line bg-vx-card shadow-2xl shadow-black/60 vx-ann-in" style={{ marginTop: 'env(safe-area-inset-top)' }}>
      <div className="flex items-center gap-3 p-3.5">
        <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full ${added ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-300'}`}>{added ? <Check className="h-5 w-5" strokeWidth={3} /> : <ShoppingCart className="h-4 w-4" />}</span>
        <div className="min-w-0 flex-1">
          <div className="text-[13px] font-bold text-white">{added ? 'Sepete eklendi' : 'Bu ürün zaten sepetinizde'}</div>
          <div className="truncate text-[12px] text-vx-muted">{cartToast.name}</div>
        </div>
        <button onClick={dismissCartToast} aria-label="Kapat" className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-vx-muted hover:text-white"><X className="h-4 w-4" /></button>
      </div>
      <div className="grid grid-cols-2 gap-2 border-t border-vx-line p-2.5">
        <button onClick={dismissCartToast} className="h-10 rounded-lg border border-vx-line bg-vx-surface text-[13px] font-semibold text-white hover:bg-vx-line">Alışverişe Devam</button>
        <button onClick={openCart} className="h-10 rounded-lg bg-vx-accent text-[13px] font-bold text-white hover:bg-vx-accent-hover">Sepete Git</button>
      </div>
    </div>,
    document.body
  )
}


// ───────── Bildirimler: gerçek hesap verisi (sipariş durum değişiklikleri + destek yanıtları), canlı güncellenir ─────────
const ORDER_NOTE = {
  yeni: 'Siparişiniz alındı',
  onaylandi: 'Siparişiniz onaylandı',
  hazirlaniyor: 'Siparişiniz hazırlanıyor',
  'teslim-edildi': 'Siparişiniz teslim edildi',
  iptal: 'Sipariş iptal edildi',
}
const storeKey = (uid) => `vexstar_notif_${uid}`
function readStore(uid) {
  try {
    const v = JSON.parse(localStorage.getItem(storeKey(uid)))
    if (v && typeof v.base === 'number' && Array.isArray(v.ids)) return v
  } catch { /* yok */ }
  return { base: Date.now(), ids: [] } // ilk kullanımda eski geçmiş "yeni" sayılmaz
}
const writeStore = (uid, v) => { try { localStorage.setItem(storeKey(uid), JSON.stringify(v)) } catch { /* depolama yok */ } }
const ago = (t) => {
  const m = Math.max(1, Math.round((Date.now() - t) / 60000))
  if (m < 60) return `${m} dk önce`
  const h = Math.round(m / 60)
  if (h < 24) return `${h} saat önce`
  return new Date(t).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' })
}
const dayGroup = (t) => {
  const d0 = new Date(); d0.setHours(0, 0, 0, 0)
  if (t >= d0.getTime()) return 'Bugün'
  return t >= d0.getTime() - 86400000 ? 'Dün' : 'Daha önce'
}
const TONE_CLS = { emerald: 'bg-emerald-500/15 text-emerald-300', rose: 'bg-rose-500/15 text-rose-300', sky: 'bg-sky-500/15 text-sky-300', violet: 'bg-vx-accent/20 text-vx-accent-soft' }

function useNotifications(user, live) {
  const uid = user && user.id
  const [items, setItems] = useState([])
  const [store, setStore] = useState({ base: Date.now(), ids: [] })
  useEffect(() => {
    if (!uid) return
    const st = readStore(uid)
    writeStore(uid, st)
    setStore(st)
  }, [uid])
  useEffect(() => {
    if (!uid) { setItems([]); return undefined }
    let alive = true
    const load = () => {
      Promise.allSettled([api.myOrders(), api.myTickets()]).then(([o, t]) => {
        if (!alive) return
        const list = []
        if (o.status === 'fulfilled') {
          for (const order of o.value.orders || []) {
            const hist = order.history && order.history.length ? order.history : [{ status: order.status, at: order.createdAt }]
            for (const h of hist) {
              if (!ORDER_NOTE[h.status] || !h.at) continue
              list.push({ id: `o-${order.orderNo}-${h.status}`, kind: 'order', at: new Date(h.at).getTime(), title: ORDER_NOTE[h.status], text: `${order.productName} · ${order.orderNo}`, tone: h.status === 'iptal' ? 'rose' : h.status === 'teslim-edildi' ? 'emerald' : 'violet' })
            }
          }
        }
        if (t.status === 'fulfilled') {
          for (const tk of t.value.tickets || []) {
            const last = [...(tk.replies || [])].reverse().find((r) => r.from === 'admin')
            if (!last) continue
            list.push({ id: `t-${tk.ticketNo}-${last.at}`, kind: 'ticket', at: new Date(last.at).getTime(), title: 'Destek talebinize yanıt geldi', text: `${tk.subject} · ${tk.ticketNo}`, tone: 'sky', forceUnread: Boolean(tk.unread) })
          }
        }
        const cut = Date.now() - 30 * 86400000
        setItems(list.filter((n) => n.at > cut).sort((a, b) => b.at - a.at).slice(0, 30))
      })
    }
    load()
    const id = setInterval(load, 120000) // canlı akış kopsa bile yedek yenileme
    return () => { alive = false; clearInterval(id) }
  }, [uid, live.order, live.ticket])
  const isUnread = (n) => !store.ids.includes(n.id) && (Boolean(n.forceUnread) || n.at > store.base)
  const save = (next) => { setStore(next); if (uid) writeStore(uid, next) }
  const markRead = (id) => { if (!store.ids.includes(id)) save({ ...store, ids: [...store.ids, id].slice(-300) }) }
  const markAll = () => save({ ...store, ids: [...new Set([...store.ids, ...items.map((n) => n.id)])].slice(-300) })
  return { items, unread: items.filter(isUnread).length, isUnread, markRead, markAll }
}

// Canlı bildirim balonu: sipariş durumu / destek yanıtı olduğunda sayfada anında görünür
function LiveToast({ offset }) {
  const { liveEvent } = useApp()
  const { routes } = useSite()
  const navigate = useNavigate()
  const [toast, setToast] = useState(null)
  useEffect(() => {
    const e = liveEvent
    if (!e) return undefined
    let n = null
    if (e.type === 'order' && e.action === 'status' && ORDER_NOTE[e.status]) n = { title: ORDER_NOTE[e.status], text: e.label, to: routes.orders, kind: 'order', tone: e.status === 'iptal' ? 'rose' : e.status === 'teslim-edildi' ? 'emerald' : 'violet' }
    else if (e.type === 'ticket' && e.action === 'reply') n = { title: 'Destek talebinize yanıt geldi', text: e.label, to: routes.tickets, kind: 'ticket', tone: 'sky' }
    else if (e.type === 'ticket' && e.action === 'status' && e.status === 'kapali') n = { title: 'Destek talebiniz kapatıldı', text: e.label, to: routes.tickets, kind: 'ticket', tone: 'violet' }
    if (!n) return undefined
    setToast({ ...n, key: e.id })
    const t = setTimeout(() => setToast(null), 6500)
    return () => clearTimeout(t)
  }, [liveEvent, routes])
  if (!toast) return null
  const Icon = toast.kind === 'ticket' ? LifeBuoy : Package
  return createPortal(
    <div role="status" className={`fixed right-3 sm:right-6 z-[55] w-[min(92vw,360px)] overflow-hidden rounded-2xl border border-vx-line bg-vx-card shadow-2xl shadow-black/60 ${offset ? 'top-[220px]' : 'top-[84px]'}`}>
      <button type="button" onClick={() => { setToast(null); navigate(toast.to) }} className="flex w-full items-center gap-3 p-3.5 text-left transition-colors hover:bg-vx-surface">
        <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${TONE_CLS[toast.tone]}`}><Icon className="h-5 w-5" /></span>
        <span className="min-w-0 flex-1"><span className="block text-[13px] font-bold text-white">{toast.title}</span><span className="block truncate text-[12px] text-vx-muted">{toast.text}</span></span>
        <span className="text-[11px] font-semibold text-vx-accent-text">Görüntüle</span>
      </button>
      <span className="block h-0.5 origin-left animate-[vxshrink_6.5s_linear_forwards] bg-vx-accent" />
    </div>,
    document.body
  )
}

export default function Header({ onMenu }) {
  const [searchOpen, setSearchOpen] = useState(false)
  const [activePanel, setActivePanel] = useState(null)
  const panelRef = useRef(null)
  const { cart, cartOpen, openCart, user, openAuth, live, cartToast } = useApp()
  const { routes } = useSite()
  const navigate = useNavigate()
  const notif = useNotifications(user, live)
  const [filter, setFilter] = useState('all')
  const ann = useActiveAnnouncement()
  useEffect(() => {
    if (!activePanel) return undefined
    const close = (event) => { if (panelRef.current && !panelRef.current.contains(event.target)) setActivePanel(null) }
    const key = (event) => event.key === 'Escape' && setActivePanel(null)
    document.addEventListener('mousedown', close); document.addEventListener('keydown', key)
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', key) }
  }, [activePanel])
  const cartCount = cart.reduce((sum, item) => sum + (item.quantity || 1), 0)

  return (
    <header
      style={{ paddingTop: 'env(safe-area-inset-top)' }}
      className="fixed top-0 inset-x-0 lg:left-[215px] z-30 border-b border-vx-line bg-vx-bg/85 backdrop-blur-xl"
    >
      <div className="flex items-center gap-2 sm:gap-3 h-[68px] px-4 sm:px-8 lg:px-12">
        <button onClick={onMenu} className="lg:hidden w-11 h-11 shrink-0 grid place-items-center rounded-xl bg-vx-card border border-vx-line text-white" aria-label="Menü">
          <Menu className="w-5 h-5" />
        </button>

        <Link to={siteConfig.routes.home} className="md:hidden flex items-center gap-2 min-w-0" aria-label="Vexstar ana sayfa">
          <img src={vLogo} alt="" width="36" height="32" className="w-9 h-auto shrink-0" />
          <span className="text-[15px] font-bold tracking-[0.12em] text-white truncate">VEXSTAR</span>
        </Link>

        <div className={`hidden md:block ${ann ? 'w-[210px] lg:w-[250px] xl:w-[320px] shrink-0' : 'flex-1 max-w-[476px]'}`}><SearchBox /></div>

        {ann && <div className="hidden md:flex flex-1 min-w-0 justify-center"><AnnouncementPill data={ann} className="w-full max-w-[720px]" /></div>}

        <div className="ml-auto flex items-center gap-2 sm:gap-3 shrink-0">
          <button onClick={() => setSearchOpen((o) => !o)} className="md:hidden w-11 h-11 grid place-items-center rounded-xl bg-vx-card border border-vx-line text-white" aria-label={searchOpen ? 'Aramayı kapat' : 'Ara'} aria-expanded={searchOpen}>
            {searchOpen ? <X className="w-5 h-5" /> : <Search className="w-5 h-5" />}
          </button>
          <div ref={panelRef} className="relative flex items-center gap-2">
            <button onClick={() => { setActivePanel(null); openCart() }} aria-label={`Alışveriş sepeti${cartCount ? `, ${cartCount} ürün` : ''}`} aria-haspopup="dialog" aria-expanded={cartOpen} className={`relative grid h-11 w-11 place-items-center rounded-xl border transition-colors ${cartOpen ? 'border-vx-accent-text/60 bg-vx-card text-white' : 'border-vx-line bg-vx-surface text-vx-accent-soft hover:border-vx-accent-text/50 hover:bg-vx-card'}`}>
              <ShoppingCart className="h-[19px] w-[19px]" />
              {cartCount > 0 && <span className="absolute -right-1.5 -top-1.5 grid min-w-[19px] h-[19px] place-items-center rounded-full border-2 border-vx-bg bg-vx-accent px-1 text-[10px] font-bold text-white">{cartCount > 99 ? '99+' : cartCount}</span>}
            </button>
            <button onClick={() => { setActivePanel(activePanel === 'notifications' ? null : 'notifications') }} aria-label="Bildirimler" aria-expanded={activePanel === 'notifications'} className={`relative grid h-11 w-11 place-items-center rounded-xl border transition-colors ${activePanel === 'notifications' ? 'border-vx-accent-text/60 bg-vx-card text-white' : 'border-vx-line bg-vx-surface text-vx-accent-soft hover:border-vx-accent-text/50 hover:bg-vx-card'}`}>
              <Bell className="h-[19px] w-[19px]" />
              {notif.unread > 0 && <><span aria-hidden="true" className="absolute -right-1.5 -top-1.5 h-[19px] min-w-[19px] animate-ping rounded-full bg-rose-500/60" /><span className="absolute -right-1.5 -top-1.5 grid min-w-[19px] h-[19px] place-items-center rounded-full border-2 border-vx-bg bg-rose-500 px-1 text-[10px] font-bold text-white">{notif.unread > 9 ? '9+' : notif.unread}</span></>}
            </button>
            {activePanel === 'notifications' && (() => {
              const list = notif.items.filter((n) => filter === 'all' || n.kind === filter)
              const groups = ['Bugün', 'Dün', 'Daha önce'].map((g) => [g, list.filter((n) => dayGroup(n.at) === g)]).filter(([, l]) => l.length)
              const cnt = (k) => notif.items.filter((n) => (k === 'all' || n.kind === k) && notif.isUnread(n)).length
              return (
                <div className="absolute right-0 top-[54px] z-50 w-[min(94vw,400px)] overflow-hidden rounded-2xl border border-vx-line bg-vx-card shadow-2xl shadow-black/50">
                  <div className="flex items-center justify-between border-b border-vx-line px-4 py-3">
                    <div><div className="text-sm font-bold text-white">Bildirimler</div><div className="mt-0.5 text-[11px] text-vx-muted">{user ? (notif.unread > 0 ? `${notif.unread} okunmamış bildirim` : 'Hepsini okudunuz') : 'Sipariş ve destek güncellemeleriniz'}</div></div>
                    {notif.unread > 0 && <button onClick={notif.markAll} className="inline-flex items-center gap-1 text-[11px] font-semibold text-vx-accent-text hover:text-white"><Check className="h-3.5 w-3.5" /> Tümünü okundu say</button>}
                  </div>
                  {!user ? (
                    <div className="flex flex-col items-center px-5 py-8 text-center"><span className="grid h-12 w-12 place-items-center rounded-2xl bg-vx-surface text-vx-accent-text"><Bell className="h-6 w-6" /></span><div className="mt-3 text-sm font-semibold text-white">Bildirimleri görmek için giriş yapın</div><p className="mt-1 text-xs text-vx-muted">Sipariş durumu ve destek yanıtları anında burada görünür.</p><button onClick={() => { setActivePanel(null); openAuth('login') }} className="mt-4 h-10 rounded-xl bg-vx-accent px-5 text-[13px] font-bold text-white hover:bg-vx-accent-hover">Giriş Yap</button></div>
                  ) : (
                    <>
                      <div className="flex gap-1.5 border-b border-vx-line px-3 py-2.5" role="tablist" aria-label="Bildirim türü">
                        {[['all', 'Tümü'], ['order', 'Siparişler'], ['ticket', 'Destek']].map(([k, l]) => (
                          <button key={k} role="tab" aria-selected={filter === k} onClick={() => setFilter(k)} className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-[12px] font-semibold transition-colors ${filter === k ? 'bg-vx-accent text-white' : 'text-vx-muted hover:bg-vx-surface hover:text-white'}`}>{l}{cnt(k) > 0 && <span className={`grid h-4 min-w-[16px] place-items-center rounded-full px-1 text-[10px] font-bold ${filter === k ? 'bg-white/25' : 'bg-rose-500 text-white'}`}>{cnt(k)}</span>}</button>
                        ))}
                      </div>
                      {list.length === 0 ? (
                        <div className="flex flex-col items-center px-5 py-9 text-center"><span className="grid h-12 w-12 place-items-center rounded-2xl bg-vx-surface text-vx-accent-text"><Bell className="h-6 w-6" /></span><div className="mt-3 text-sm font-semibold text-white">Bu kategoride bildirim yok</div><p className="mt-1 text-xs text-vx-muted">Sipariş durumu ve destek yanıtları burada görünür.</p></div>
                      ) : (
                        <div className="max-h-[400px] overflow-y-auto">
                          {groups.map(([g, l]) => (
                            <div key={g}>
                              <div className="sticky top-0 z-10 bg-vx-card/95 px-4 py-1.5 text-[10.5px] font-bold uppercase tracking-[.14em] text-vx-muted backdrop-blur">{g}</div>
                              <ul className="divide-y divide-vx-line">
                                {l.map((n) => {
                                  const Icon = n.kind === 'ticket' ? LifeBuoy : Package
                                  const un = notif.isUnread(n)
                                  return (
                                    <li key={n.id}>
                                      <button onClick={() => { notif.markRead(n.id); setActivePanel(null); navigate(n.kind === 'ticket' ? routes.tickets : routes.orders) }} className={`flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-vx-surface ${un ? 'bg-vx-accent/5' : ''}`}>
                                        <span className={`mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-xl ${TONE_CLS[n.tone] || TONE_CLS.violet}`}><Icon className="h-[18px] w-[18px]" /></span>
                                        <span className="min-w-0 flex-1">
                                          <span className="flex items-center gap-2"><span className={`truncate text-[13px] ${un ? 'font-bold text-white' : 'font-medium text-zinc-300'}`}>{n.title}</span>{un && <i className="h-2 w-2 shrink-0 rounded-full bg-rose-500" aria-label="Okunmamış" />}</span>
                                          <span className="block truncate text-[12px] text-vx-muted">{n.text}</span>
                                          <span className="mt-0.5 block text-[11px] text-zinc-500">{ago(n.at)}</span>
                                        </span>
                                      </button>
                                    </li>
                                  )
                                })}
                              </ul>
                            </div>
                          ))}
                        </div>
                      )}
                      <div className="grid grid-cols-2 divide-x divide-vx-line border-t border-vx-line text-[12.5px] font-semibold">
                        <button onClick={() => { setActivePanel(null); navigate(routes.orders) }} className="h-11 text-vx-accent-text transition-colors hover:bg-vx-surface hover:text-white">Siparişlerim</button>
                        <button onClick={() => { setActivePanel(null); navigate(routes.tickets) }} className="h-11 text-vx-accent-text transition-colors hover:bg-vx-surface hover:text-white">Destek taleplerim</button>
                      </div>
                    </>
                  )}
                </div>
              )
            })()}
          </div>
          <UserMenu />
        </div>
      </div>

      {ann && <div className="md:hidden px-4 pb-2.5"><AnnouncementPill data={ann} className="w-full" /></div>}

      {searchOpen && (
        <div className="md:hidden px-4 pb-3 [&>div]:max-w-none">
          <SearchBox />
        </div>
      )}
      <VerifyReminder />
      <CartToast />
      <LiveToast offset={Boolean(cartToast)} />
      <CartDrawer />
    </header>
  )
}
