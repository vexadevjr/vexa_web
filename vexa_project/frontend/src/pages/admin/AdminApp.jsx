import { useCallback, useEffect, useMemo, useState } from 'react'
import { CreditCard, LayoutDashboard, HardDrive, Sun, Moon, Package, Images, ExternalLink, FileText, MessageSquare, ShoppingBag, Star, Users, LogOut, Menu, X, ShieldCheck, Percent, ScrollText, Palette, Search, Eye, EyeOff, Plus, UsersRound, UserCircle2 } from 'lucide-react'
import { admin } from '../../lib/adminApi.js'
import { inputCls } from '../../components/Field.jsx'
import { AdminContext, Btn, ConfirmHost, TextField, useToast } from './ui.jsx'
import { liveAdmin } from '../../lib/live.js'
import CommandPalette from './CommandPalette.jsx'
import Dashboard from './Dashboard.jsx'
import Products from './Products.jsx'
import Discounts from './Discounts.jsx'
import Payments from './Payments.jsx'
import AuditLog from './AuditLog.jsx'
import Content from './Content.jsx'
import Theme from './Theme.jsx'
import PortfolioAdmin from './PortfolioAdmin.jsx'
import Tickets from './Tickets.jsx'
import Maintenance from './Maintenance.jsx'
import TeamAdmin from './TeamAdmin.jsx'
import { Orders, Reviews, Customers } from './Lists.jsx'
import logo from '../../assets/vexstar-logo.png'
import '../../styles/vx-admin.css'

const GROUPS = [
  { title: 'Genel', tabs: [{ id: 'dashboard', label: 'Genel Bakış', icon: LayoutDashboard }] },
  {
    title: 'Satış',
    tabs: [
      { id: 'orders', label: 'Siparişler', icon: ShoppingBag, badge: 'newOrders' },
      { id: 'products', label: 'Ürünler & Fiyatlar', icon: Package },
      { id: 'discounts', label: 'İndirimler', icon: Percent },
      { id: 'payments', label: 'Ödeme Ayarları', icon: CreditCard },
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
    title: 'Görünüm & İçerik',
    tabs: [
      { id: 'theme', label: 'Tema & Renkler', icon: Palette },
      { id: 'portfolio', label: 'Portföy', icon: Images },
      { id: 'content', label: 'Site Ayarları', icon: FileText },
      { id: 'team', label: 'Ekibimiz', icon: UsersRound },
    ],
  },
  {
    title: 'Güvenlik',
    tabs: [{ id: 'audit', label: 'İşlem Kayıtları', icon: ScrollText }, { id: 'maintenance', label: 'Bakım & Dışa Aktarma', icon: HardDrive }],
  },
]
const TABS = GROUPS.flatMap((g) => g.tabs.map((t) => ({ ...t, group: g.title })))
const SCREENS = { team: TeamAdmin, maintenance: Maintenance, dashboard: Dashboard, products: Products, discounts: Discounts, payments: Payments, audit: AuditLog, portfolio: PortfolioAdmin, content: Content, theme: Theme, tickets: Tickets, orders: Orders, reviews: Reviews, users: Customers }

function Login({ onDone }) {
  const [cfg, setCfg] = useState(null)
  const [form, setForm] = useState({ email: '', password: '', code: '' })
  const [error, setError] = useState(() => new URLSearchParams(window.location.search).has('discord_error') ? 'Bu Discord hesabına yönetici erişim izni verilmemiş veya giriş doğrulanamadı.' : '')
  const [busy, setBusy] = useState(false)
  const [show, setShow] = useState(false)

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
    <div className="vx-admin-login grid min-h-screen place-items-center p-4">
      <form onSubmit={submit} className="vx-pop relative w-full max-w-[430px] space-y-5 overflow-hidden rounded-3xl border border-vx-line bg-vx-card p-7 shadow-2xl sm:p-9" autoComplete="off">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-violet-500 via-violet-300 to-indigo-500" />
        <div className="flex flex-col items-center">
          <span className="grid h-20 w-20 place-items-center rounded-2xl border border-vx-accent/30 bg-vx-surface shadow-[0_0_36px_rgba(124,82,240,.16)]"><img src={logo} alt="" className="h-auto w-12" /></span>
          <h1 className="mt-4 text-xl font-bold tracking-tight text-white">Yönetim Paneli</h1>
          <p className="mt-1 text-[12px] text-vx-muted">Yalnızca izin verilen Discord hesapları içindir.</p>
        </div>
        {error && <p role="alert" className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-[13px] text-rose-300">{error}</p>}
        {cfg && !cfg.enabled && !cfg.discordEnabled ? (
          <p className="text-[13px] text-amber-300">Yönetim paneli etkin değil. Discord yönetici izinlerini veya mevcut yönetici giriş ayarlarını yapılandırın.</p>
        ) : (
          <>
            {cfg && cfg.discordEnabled && <button type="button" onClick={() => { window.location.assign('/api/admin/discord') }} className="group flex h-12 w-full items-center justify-center gap-2.5 rounded-xl border border-[#5865F2]/50 bg-[#5865F2] font-bold text-white shadow-lg shadow-[#5865F2]/15 transition hover:-translate-y-0.5 hover:bg-[#4752C4] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8b95ff]"><svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5 fill-current"><path d="M19.7 5.1A18.2 18.2 0 0 0 15.2 3.7l-.6 1.2a16.8 16.8 0 0 0-5.2 0l-.6-1.2a18.2 18.2 0 0 0-4.5 1.4C1.5 9.3.7 13.4 1.1 17.4a18.3 18.3 0 0 0 5.5 2.8l1.2-2a11.8 11.8 0 0 1-1.9-.9l.5-.4a13 13 0 0 0 11.2 0l.5.4a11.8 11.8 0 0 1-1.9.9l1.2 2a18.3 18.3 0 0 0 5.5-2.8c.5-4.7-.8-8.8-3.2-12.3ZM8.7 14.8c-1 0-1.8-.9-1.8-2s.8-2 1.8-2 1.8.9 1.8 2-.8 2-1.8 2Zm6.6 0c-1 0-1.8-.9-1.8-2s.8-2 1.8-2 1.8.9 1.8 2-.8 2-1.8 2Z"/></svg>Discord ile Giriş Yap <span className="ml-1 text-white/70 transition group-hover:translate-x-0.5">→</span></button>}
            {cfg && cfg.enabled && cfg.discordEnabled && <div className="flex items-center gap-3 text-[11px] text-vx-muted"><span className="h-px flex-1 bg-vx-line" />VEYA E-POSTA İLE<span className="h-px flex-1 bg-vx-line" /></div>}
            {cfg && cfg.enabled && <>
            <TextField label="E-posta" type="email" value={form.email} onChange={(v) => setForm((f) => ({ ...f, email: v }))} max={254} />
            <label className="block">
              <span className="mb-1.5 block text-[12px] font-medium text-zinc-200">Şifre</span>
              <span className="relative block">
                <input className={`${inputCls} pr-12`} type={show ? 'text' : 'password'} value={form.password} onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))} maxLength={200} />
                <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? 'Şifreyi gizle' : 'Şifreyi göster'} className="absolute right-3 top-1/2 -translate-y-1/2 text-vx-muted hover:text-white">{show ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}</button>
              </span>
            </label>
            {cfg && cfg.totp && <TextField label="Doğrulama kodu (6 haneli)" value={form.code} onChange={(v) => setForm((f) => ({ ...f, code: v.replace(/\D/g, '') }))} max={6} placeholder="123456" />}
            <Btn type="submit" disabled={busy || !form.email || !form.password} className="h-11 w-full">
              {busy ? 'Kontrol ediliyor…' : 'Giriş Yap'}
            </Btn>
            </>}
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
  const [palette, setPalette] = useState(false)
  const [counts, setCounts] = useState({})
  const [focus, setFocus] = useState('')
  const [email, setEmail] = useState('')
  const [discordProfile, setDiscordProfile] = useState(null)
  const applyIdentity = useCallback((r) => { setEmail((r && r.email) || ''); setDiscordProfile((r && r.discord) || null) }, [])
  const [events, setEvents] = useState({ order: 0, ticket: 0, review: 0, user: 0 })
  const [toast, push] = useToast()
  const [theme, setTheme] = useState(() => { try { return localStorage.getItem('vx_admin_theme') === 'light' ? 'light' : 'dark' } catch (e) { return 'dark' } })
  const toggleTheme = useCallback(() => setTheme((t) => { const n = t === 'light' ? 'dark' : 'light'; try { localStorage.setItem('vx_admin_theme', n) } catch (e) { /* depolama yok */ } return n }), [])

  useEffect(() => {
    document.title = 'Yönetim · Vexstar'
    const meta = document.createElement('meta')
    meta.name = 'robots'
    meta.content = 'noindex, nofollow'
    document.head.appendChild(meta)
    return () => meta.remove()
  }, [])

  useEffect(() => {
    admin.me().then((r) => { applyIdentity(r); setPhase('in') }).catch(() => setPhase('login'))
  }, [applyIdentity])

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

  // Ctrl/⌘ + K opens the quick-jump palette
  useEffect(() => {
    if (phase !== 'in') return undefined
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setPalette((o) => !o)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [phase])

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

  const go = useCallback((id, f = '') => {
    setFocus(f)
    setTab(id)
    setMenu(false)
    window.history.replaceState(null, '', `#${id}`)
    window.scrollTo(0, 0)
  }, [])

  const logout = useCallback(async () => {
    try {
      await admin.logout()
    } catch (e) {
      /* session cookie is cleared server-side; ignore network errors */
    }
    setPhase('login')
  }, [])

  const ctx = useMemo(() => ({ authLost, refreshCounts, counts, events, focus, goTo: go }), [authLost, refreshCounts, counts, events, focus, go])

  const paletteItems = useMemo(
    () => [
      ...TABS.map((t) => ({ id: t.id, label: t.label, hint: t.group, icon: t.icon, run: () => go(t.id) })),
      { id: 'a-product', label: 'Yeni ürün ekle', hint: 'İşlem', icon: Plus, run: () => go('products', 'new') },
      { id: 'a-project', label: 'Yeni portföy projesi', hint: 'İşlem', icon: Plus, run: () => go('portfolio', 'new') },
      { id: 'a-site', label: 'Siteyi aç', hint: 'İşlem', icon: ExternalLink, run: () => window.open('/', '_blank', 'noopener') },
      { id: 'a-theme', label: 'Panel temasını değiştir (açık / koyu)', hint: 'İşlem', icon: theme === 'light' ? Moon : Sun, run: toggleTheme },
      { id: 'a-logout', label: 'Çıkış yap', hint: 'İşlem', icon: LogOut, run: logout },
    ],
    [go, theme, toggleTheme, logout]
  )

  if (phase === 'checking') return <div className="grid min-h-screen place-items-center text-sm text-vx-muted">Yükleniyor…</div>
  if (phase === 'login') return <Login onDone={() => { admin.me().then(applyIdentity).catch(() => {}); setPhase('in') }} />

  const Screen = SCREENS[tab] || Dashboard
  const current = TABS.find((t) => t.id === tab) || TABS[0]
  const mac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)

  return (
    <AdminContext.Provider value={ctx}>
      {toast}
      <ConfirmHost />
      <CommandPalette open={palette} onClose={() => setPalette(false)} items={paletteItems} />
      <div className={`vx-admin min-h-screen text-white ${theme === 'light' ? 'vx-light' : ''}`}>
        <aside className={`fixed inset-y-0 left-0 z-40 flex w-[248px] flex-col border-r border-vx-line bg-vx-surface transition-transform duration-300 ${menu ? 'translate-x-0' : '-translate-x-full'} lg:translate-x-0`}>
          <button onClick={() => setMenu(false)} className="absolute right-3 top-3 text-vx-muted lg:hidden" aria-label="Kapat">
            <X className="h-5 w-5" />
          </button>
          <div className="flex items-center gap-3 px-5 pb-4 pt-6">
            <span className="grid h-11 w-11 place-items-center rounded-xl border border-vx-line bg-vx-card"><img src={logo} alt="" className="h-auto w-7" /></span>
            <div>
              <div className="text-[15px] font-bold tracking-wide">VEXSTAR</div>
              <div className="text-[10px] tracking-[0.25em] text-vx-muted">YÖNETİM</div>
            </div>
          </div>
          <div className="px-3 pb-3">
            <button onClick={() => setPalette(true)} className="flex h-10 w-full items-center gap-2.5 rounded-xl border border-vx-line bg-vx-card px-3 text-[13px] text-vx-muted transition-colors hover:border-vx-accent-text/50 hover:text-white">
              <Search className="h-4 w-4" /> <span className="flex-1 text-left">Ara / git…</span>
              <kbd className="rounded-md border border-vx-line px-1.5 py-0.5 text-[10px]">{mac ? '⌘' : 'Ctrl'} K</kbd>
            </button>
          </div>
          <nav className="flex-1 space-y-5 overflow-y-auto px-3 pb-3" aria-label="Yönetim menüsü">
            {GROUPS.map((g) => (
              <div key={g.title}>
                <div className="mb-1.5 px-3 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-500">{g.title}</div>
                <div className="space-y-1">
                  {g.tabs.map(({ id, label, icon: Icon, badge }) => (
                    <button
                      key={id}
                      onClick={() => go(id)}
                      aria-current={tab === id ? 'page' : undefined}
                      className={`flex h-10 w-full items-center gap-3 rounded-xl px-3 text-[13.5px] font-medium transition-colors ${tab === id ? 'bg-vx-accent/15 text-white ring-1 ring-vx-accent/40' : 'text-vx-muted hover:bg-vx-card hover:text-white'}`}
                    >
                      <Icon className={`h-4 w-4 shrink-0 ${tab === id ? 'text-vx-accent-text' : ''}`} />
                      <span className="flex-1 text-left">{label}</span>
                      {badge && counts[badge] > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-rose-500 px-1.5 text-[10px] font-bold text-white">{counts[badge]}</span>}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </nav>
          <div className="space-y-3 border-t border-vx-line p-4">
            <div className="rounded-xl border border-vx-line bg-vx-card px-3 py-2.5">
              <div className="flex items-center gap-2.5">
                {discordProfile?.avatarUrl ? <img src={discordProfile.avatarUrl} alt="" className="h-9 w-9 rounded-full border border-vx-line object-cover" /> : <span className="grid h-9 w-9 place-items-center rounded-full bg-vx-accent/15 text-vx-accent-text"><UserCircle2 className="h-5 w-5" /></span>}
                <div className="min-w-0">
                  <div className="truncate text-[12px] font-semibold text-white">{discordProfile?.globalName || discordProfile?.username || email || 'Yönetici'}</div>
                  <div className="truncate text-[10px] text-vx-muted">{discordProfile ? `@${discordProfile.username} · ${discordProfile.id}` : email}</div>
                </div>
              </div>
              <div className="mt-2 flex items-center gap-1.5 text-[11px] text-vx-muted"><ShieldCheck className="h-3.5 w-3.5 text-emerald-400" /> Discord yönetici oturumu · 2 saat</div>
            </div>
            <Btn variant="ghost" onClick={logout} className="w-full">
              <LogOut className="h-4 w-4" /> Çıkış Yap
            </Btn>
          </div>
        </aside>
        {menu && <div className="fixed inset-0 z-30 bg-black/70 lg:hidden" onClick={() => setMenu(false)} />}

        <div className="min-h-screen lg:ml-[248px]">
          <div className="vx-admin-topbar sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-vx-line px-4 sm:px-8">
            <button onClick={() => setMenu(true)} className="grid h-10 w-10 place-items-center rounded-xl border border-vx-line bg-vx-card lg:hidden" aria-label="Menü">
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-vx-muted">{current.group}</div>
              <h1 className="truncate text-[18px] font-bold leading-tight tracking-tight">{current.label}</h1>
            </div>
            <div className="ml-auto flex items-center gap-2">
              <span className="hidden h-9 items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 text-[12px] font-semibold text-emerald-300 md:inline-flex"><span className="h-2 w-2 rounded-full bg-emerald-400" /> Canlı</span>
              <button onClick={() => setPalette(true)} aria-label="Ara" className="grid h-9 w-9 place-items-center rounded-lg border border-vx-line bg-vx-card text-vx-muted hover:text-white"><Search className="h-4 w-4" /></button>
              <button onClick={toggleTheme} aria-label={theme === 'light' ? 'Koyu tema' : 'Açık tema'} className="grid h-9 w-9 place-items-center rounded-lg border border-vx-line bg-vx-card text-vx-muted hover:text-white">{theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}</button>
              <a href="/" target="_blank" rel="noopener noreferrer" className="inline-flex h-9 items-center gap-2 rounded-lg border border-vx-line bg-vx-card px-3 text-[13px] font-semibold text-white hover:bg-vx-surface"><ExternalLink className="h-4 w-4" /> <span className="hidden sm:inline">Siteyi aç</span></a>
            </div>
          </div>
          <main className="mx-auto max-w-[1500px] space-y-6 px-4 py-6 sm:px-8">
            <Screen key={tab} />
          </main>
        </div>
      </div>
    </AdminContext.Provider>
  )
}
