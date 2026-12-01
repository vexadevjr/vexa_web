import { useCallback, useEffect, useMemo, useState } from 'react'
import { LayoutDashboard, HardDrive, Sun, Moon, Package, Images, ExternalLink, FileText, MessageSquare, ShoppingBag, Star, Users, LogOut, Menu, X, ShieldCheck, Percent, ScrollText } from 'lucide-react'
import { admin } from '../../lib/adminApi.js'
import { AdminContext, Btn, TextField, Card, useToast } from './ui.jsx'
import { liveAdmin } from '../../lib/live.js'
import Dashboard from './Dashboard.jsx'
import Products from './Products.jsx'
import Discounts from './Discounts.jsx'
import AuditLog from './AuditLog.jsx'
import Content from './Content.jsx'
import PortfolioAdmin from './PortfolioAdmin.jsx'
import Tickets from './Tickets.jsx'
import Maintenance from './Maintenance.jsx'
import { Orders, Reviews, Customers } from './Lists.jsx'
import logo from '../../assets/vexstar-logo.png'

const GROUPS = [
  { title: 'Genel', tabs: [{ id: 'dashboard', label: 'Genel Bakış', icon: LayoutDashboard }] },
  {
    title: 'Satış',
    tabs: [
      { id: 'orders', label: 'Siparişler', icon: ShoppingBag, badge: 'newOrders' },
      { id: 'products', label: 'Ürünler & Fiyatlar', icon: Package },
      { id: 'discounts', label: 'İndirimler', icon: Percent },
      { id: 'reviews', label: 'Yorumlar', icon: Star, badge: 'pendingReviews' },
    ],
  },
  {
    title: 'Müşteriler',
    tabs: [
      { id: 'tickets', label: 'Destek Talepleri', icon: MessageSquare, badge: 'openTickets' },
      { id: 'users', label: 'Müşteriler', icon: Users },
    ],
  },
  {
    title: 'Güvenlik',
    tabs: [{ id: 'audit', label: 'İşlem Kayıtları', icon: ScrollText }, { id: 'maintenance', label: 'Bakım & Dışa Aktarma', icon: HardDrive }],
  },
  {
    title: 'İçerik',
    tabs: [
      { id: 'portfolio', label: 'Portföy', icon: Images },
      { id: 'content', label: 'Site Ayarları', icon: FileText },
    ],
  },
]
const TABS = GROUPS.flatMap((g) => g.tabs)
const SCREENS = { maintenance: Maintenance, dashboard: Dashboard, products: Products, discounts: Discounts, audit: AuditLog, portfolio: PortfolioAdmin, content: Content, tickets: Tickets, orders: Orders, reviews: Reviews, users: Customers }

function Login({ onDone }) {
  const [cfg, setCfg] = useState(null)
  const [form, setForm] = useState({ email: '', password: '', code: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    admin.config().then(setCfg).catch(() => setCfg({ enabled: true, totp: false }))
  }, [])

  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      await admin.login(form)
      onDone()
    } catch (err) {
      setError(err.message)
      setForm((f) => ({ ...f, password: '', code: '' }))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="min-h-screen grid place-items-center p-4">
      <form onSubmit={submit} className="w-full max-w-sm p-8 rounded-2xl bg-vx-card border border-vx-line space-y-5" autoComplete="off">
        <div className="flex flex-col items-center">
          <img src={logo} alt="" className="w-16 h-auto" />
          <h1 className="mt-3 text-lg font-semibold text-white">Yönetim Paneli</h1>
          <p className="text-[12px] text-vx-muted">Yalnızca yetkili kişiler içindir.</p>
        </div>
        {cfg && !cfg.enabled ? (
          <p className="text-[13px] text-amber-300">Yönetim paneli bu sunucuda etkin değil. ADMIN_EMAIL ve ADMIN_PASSWORD ortam değişkenlerini tanımlayın.</p>
        ) : (
          <>
            <TextField label="E-posta" type="email" value={form.email} onChange={(v) => setForm((f) => ({ ...f, email: v }))} max={254} />
            <TextField label="Şifre" type="password" value={form.password} onChange={(v) => setForm((f) => ({ ...f, password: v }))} max={200} />
            {cfg && cfg.totp && <TextField label="Doğrulama kodu (6 haneli)" value={form.code} onChange={(v) => setForm((f) => ({ ...f, code: v.replace(/\D/g, '') }))} max={6} placeholder="123456" />}
            {error && (
              <p role="alert" className="text-[13px] text-rose-400">
                {error}
              </p>
            )}
            <Btn type="submit" disabled={busy || !form.email || !form.password} className="w-full h-11">
              {busy ? 'Kontrol ediliyor…' : 'Giriş Yap'}
            </Btn>
          </>
        )}
      </form>
    </div>
  )
}

export default function AdminApp() {
  const [phase, setPhase] = useState('checking') // checking | login | in
  const [tab, setTab] = useState(() => (TABS.some((t) => `#${t.id}` === window.location.hash) ? window.location.hash.slice(1) : 'dashboard'))
  const [menu, setMenu] = useState(false)
  const [counts, setCounts] = useState({})
  const [focus, setFocus] = useState('')
  const [events, setEvents] = useState({ order: 0, ticket: 0, review: 0, user: 0 })
  const [toast, push] = useToast()
  const [theme, setTheme] = useState(() => { try { return localStorage.getItem('vx_admin_theme') === 'light' ? 'light' : 'dark' } catch (e) { return 'dark' } })
  const toggleTheme = () => setTheme((t) => { const n = t === 'light' ? 'dark' : 'light'; try { localStorage.setItem('vx_admin_theme', n) } catch (e) { /* depolama yok */ } return n })

  useEffect(() => {
    document.title = 'Yönetim · Vexstar'
    const meta = document.createElement('meta')
    meta.name = 'robots'
    meta.content = 'noindex, nofollow'
    document.head.appendChild(meta)
    return () => meta.remove()
  }, [])

  useEffect(() => {
    admin.me().then(() => setPhase('in')).catch(() => setPhase('login'))
  }, [])

  const authLost = useCallback(() => setPhase('login'), [])
  const refreshCounts = useCallback(() => {
    admin.overview().then(setCounts).catch(() => {})
  }, [])
  useEffect(() => {
    if (phase !== 'in') return undefined
    refreshCounts()
    const id = setInterval(refreshCounts, 60000)
    return () => clearInterval(id)
  }, [phase, refreshCounts])

  // Anlık güncelleme: sunucudan olay gelince açık ekranlar F5 olmadan yenilenir, yeni olay için bildirim çıkar
  useEffect(() => {
    if (phase !== 'in') return undefined
    const ALL = ['order', 'ticket', 'review', 'user']
    const pending = new Set()
    let timer = null
    const flush = () => {
      timer = null
      const keys = [...pending]
      pending.clear()
      setEvents((e) => { const n = { ...e }; keys.forEach((k) => { n[k] = (n[k] || 0) + 1 }); return n })
      refreshCounts()
    }
    const note = (type, d) => {
      const l = d.label || d.id || ''
      if (type === 'order' && d.action === 'new') return `Yeni sipariş: ${l}`
      if (type === 'order' && d.action === 'cancel') return `Müşteri siparişi iptal etti: ${l}`
      if (type === 'ticket' && d.action === 'new') return `Yeni destek talebi: ${l}`
      if (type === 'ticket' && d.action === 'reply') return `Müşteri yanıt yazdı: ${l}`
      if (type === 'review' && d.action === 'new') return `Onay bekleyen yeni değerlendirme: ${l}`
      return ''
    }
    const stop = liveAdmin((type, d) => {
      if (type === 'auth') { setPhase('login'); return }
      const keys = type === 'sync' ? ALL : ALL.includes(type) ? [type] : []
      if (!keys.length) return
      keys.forEach((k) => pending.add(k))
      if (!timer) timer = setTimeout(flush, 300)
      const m = type === 'sync' ? '' : note(type, d)
      if (m) push(m)
    })
    return () => { stop(); clearTimeout(timer) }
  }, [phase, refreshCounts, push])

  // sekme başlığında bekleyen iş sayısı
  useEffect(() => {
    const n = (counts.newOrders || 0) + (counts.openTickets || 0) + (counts.pendingReviews || 0)
    document.title = `${n > 0 ? `(${n}) ` : ''}Yönetim · Vexstar`
  }, [counts])

  const ctx = useMemo(() => ({ authLost, refreshCounts, counts, events, focus, goTo: (id, f = '') => go(id, f) }), [authLost, refreshCounts, counts, events, focus]) // eslint-disable-line react-hooks/exhaustive-deps

  function go(id, f = '') {
    setFocus(f)
    setTab(id)
    setMenu(false)
    window.history.replaceState(null, '', `#${id}`)
    window.scrollTo(0, 0)
  }

  async function logout() {
    try {
      await admin.logout()
    } catch (e) {
      /* session cookie is cleared server-side; ignore network errors */
    }
    setPhase('login')
  }

  if (phase === 'checking') return <div className="min-h-screen grid place-items-center text-vx-muted text-sm">Yükleniyor…</div>
  if (phase === 'login') return <Login onDone={() => setPhase('in')} />

  const Screen = SCREENS[tab] || Dashboard

  return (
    <AdminContext.Provider value={ctx}>
      {toast}
      <div className={`vx-admin min-h-screen text-white ${theme === 'light' ? 'vx-light' : ''}`}>
        <aside className={`fixed inset-y-0 left-0 z-40 w-[230px] flex flex-col bg-vx-surface border-r border-vx-line transition-transform duration-300 ${menu ? 'translate-x-0' : '-translate-x-full'} lg:translate-x-0`}>
          <button onClick={() => setMenu(false)} className="lg:hidden absolute top-3 right-3 text-vx-muted" aria-label="Kapat">
            <X className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-3 px-5 pt-6 pb-5">
            <img src={logo} alt="" className="w-10 h-auto" />
            <div>
              <div className="text-[15px] font-bold tracking-wide">VEXSTAR</div>
              <div className="text-[10px] tracking-[0.25em] text-vx-muted">YÖNETİM</div>
            </div>
          </div>
          <nav className="px-3 flex-1 overflow-y-auto space-y-5" aria-label="Yönetim menüsü">
            {GROUPS.map((g) => (
              <div key={g.title}>
                <div className="px-3 mb-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-500">{g.title}</div>
                <div className="space-y-1">
                  {g.tabs.map(({ id, label, icon: Icon, badge }) => (
                    <button
                      key={id}
                      onClick={() => go(id)}
                      className={`w-full flex items-center gap-3 h-11 px-3 rounded-xl text-[14px] font-medium transition-colors ${tab === id ? 'bg-gradient-to-r from-violet-600 to-violet-500 text-white shadow-[0_8px_24px_-10px_rgba(124,58,237,0.9)]' : 'text-vx-muted hover:text-white hover:bg-vx-card'}`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="flex-1 text-left">{label}</span>
                      {badge && counts[badge] > 0 && <span className="min-w-5 h-5 px-1.5 grid place-items-center rounded-full bg-rose-500 text-[10px] font-bold text-white">{counts[badge]}</span>}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </nav>
          <div className="p-4 space-y-3 border-t border-vx-line">
            <div className="flex items-center gap-2 text-[11px] text-vx-muted">
              <ShieldCheck className="w-4 h-4 text-emerald-400" /> Oturum 2 saat geçerli
            </div>
            <Btn variant="ghost" onClick={toggleTheme} className="w-full">{theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />} {theme === 'light' ? 'Koyu tema' : 'Açık tema'}</Btn>
            <Btn variant="ghost" onClick={logout} className="w-full">
              <LogOut className="w-4 h-4" /> Çıkış Yap
            </Btn>
          </div>
        </aside>
        {menu && <div className="fixed inset-0 z-30 bg-black/70 lg:hidden" onClick={() => setMenu(false)} />}

        <main className="lg:ml-[230px] px-4 sm:px-8 py-6 space-y-6">
          <div className="flex items-center gap-3">
            <button onClick={() => setMenu(true)} className="lg:hidden w-10 h-10 grid place-items-center rounded-xl bg-vx-card border border-vx-line" aria-label="Menü">
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="text-2xl font-bold tracking-tight">{TABS.find((t) => t.id === tab).label}</h1>
            <a href="/" target="_blank" rel="noopener noreferrer" className="ml-auto inline-flex items-center gap-2 h-10 px-4 rounded-xl border border-vx-line bg-vx-card text-[13px] font-semibold text-white hover:bg-vx-surface"><ExternalLink className="w-4 h-4" /> Siteyi aç</a>
          </div>
          <Screen />
        </main>
      </div>
    </AdminContext.Provider>
  )
}
