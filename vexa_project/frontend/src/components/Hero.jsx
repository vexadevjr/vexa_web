import { ArrowRight, BadgeCheck, Clock, Headphones, PackageCheck, ShieldCheck, Users } from 'lucide-react'
import { Link } from 'react-router-dom'
import { DiscordIcon } from './Icons.jsx'
import Button from './Button.jsx'
import FitImage from './FitImage.jsx'
import { iconFor } from '../lib/categories.js'
import { useSite } from '../context/SiteContext.jsx'
import useProducts from '../hooks/useProducts.js'
import { useCountUp, useDiscordStats, useStats } from '../hooks/useLive.js'
import { priceLabel, productPath } from '../lib/format.js'
import { external } from '../lib/scroll.js'

const nf = (n) => Number(n).toLocaleString('tr-TR')

const ASSURANCES = [
  { icon: BadgeCheck, title: 'Net fiyat', text: 'Gizli ücret yok' },
  { icon: Clock, title: 'Belirli teslim süresi', text: 'Süre baştan yazılı' },
  { icon: Headphones, title: '7/24 destek', text: 'Talep üzerinden yanıt' },
]

function StatCell({ icon: Icon, value, label, href }) {
  const v = useCountUp(value)
  const inner = (
    <>
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg border border-vx-line bg-vx-surface text-vx-accent-text"><Icon className="h-[18px] w-[18px]" /></span>
      <span className="min-w-0"><span className="block text-[22px] font-extrabold leading-none tabular-nums text-white">{nf(v)}</span><span className="mt-1 block text-[12.5px] text-vx-muted">{label}</span></span>
    </>
  )
  const cls = 'flex items-center gap-3.5 px-5 py-4 transition-colors'
  return href ? <a href={href} {...external} className={`${cls} hover:bg-vx-surface`}>{inner}</a> : <div className={cls}>{inner}</div>
}

// Gerçek rakamlar: Discord üyesi, kayıtlı müşteri, teslim edilen sipariş. Boş olanlar gösterilmez.
function TrustStats() {
  const discord = useDiscordStats()
  const stats = useStats()
  const { links } = useSite()
  const cells = []
  if (discord && discord.available && discord.members > 0) cells.push({ key: 'd', icon: DiscordIcon, value: discord.members, label: 'Discord topluluk üyesi', href: links.discord })
  if (stats && stats.available && stats.customers > 0) cells.push({ key: 'c', icon: Users, value: stats.customers, label: 'Kayıtlı müşteri' })
  if (stats && stats.available && stats.completedOrders > 0) cells.push({ key: 'o', icon: PackageCheck, value: stats.completedOrders, label: 'Teslim edilen sipariş' })
  if (!cells.length) return null
  const cols = cells.length === 1 ? 'sm:grid-cols-1' : cells.length === 2 ? 'sm:grid-cols-2' : 'sm:grid-cols-3'
  return (
    <div className={`relative grid grid-cols-1 ${cols} divide-y divide-white/10 border-t border-white/10 bg-black/20 sm:divide-x sm:divide-y-0`}>
      {cells.map(({ key, ...c }) => <StatCell key={key} {...c} />)}
    </div>
  )
}

// Sağ panel: gerçek "popüler paket" listesi (yönetim panelinde işaretlenenler)
function PackagePanel({ items, routes }) {
  if (!items.length) {
    return (
      <div className="flex h-full flex-col justify-center rounded-2xl border border-vx-line bg-vx-surface/70 p-6">
        <ShieldCheck className="h-8 w-8 text-vx-accent-text" strokeWidth={1.6} />
        <h2 className="mt-4 text-[17px] font-bold text-white">İhtiyacınıza özel çözüm</h2>
        <p className="mt-1.5 text-[13.5px] leading-relaxed text-vx-muted">Kapsamı birlikte belirleyelim, size yazılı fiyat ve teslim süresi iletelim.</p>
        <Link to={routes.contact} className="mt-5 inline-flex items-center gap-2 text-[14px] font-semibold text-vx-accent-text hover:text-white">Teklif iste <ArrowRight className="h-4 w-4" /></Link>
      </div>
    )
  }
  return (
    <div className="vx-popular-panel flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-black/25 shadow-[0_30px_70px_-40px_rgba(0,0,0,0.95)] backdrop-blur-md">
      <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
        <h2 className="text-[14px] font-bold text-white">En çok tercih edilen paketler</h2>
        <span className="rounded-md border border-vx-line bg-vx-card px-2 py-1 text-[11px] font-semibold text-vx-muted">{items.length} paket</span>
      </div>
      <ul className="divide-y divide-vx-line">
        {items.map((p) => {
          const cover = (p.images || [])[0]
          return (
            <li key={p.slug}>
              <Link to={productPath(p)} className="group flex items-center gap-4 px-5 py-3.5 transition-colors hover:bg-vx-card">
                <span className="h-14 w-14 shrink-0 overflow-hidden rounded-lg border border-vx-line bg-vx-card">
                  {cover ? <FitImage src={cover} alt="" className="h-full w-full" /> : <span className="grid h-full w-full place-items-center text-lg font-black text-white/50">{(p.name || '?').slice(0, 1)}</span>}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[14px] font-semibold text-white">{p.name}</span>
                  <span className="block truncate text-[12.5px] text-vx-muted">{p.subCategory || p.tagline}</span>
                </span>
                <span className="shrink-0 text-right"><span className="block text-[14px] font-bold tabular-nums text-white">{priceLabel(p)}</span></span>
                <ArrowRight className="h-4 w-4 shrink-0 text-vx-muted transition-transform group-hover:translate-x-0.5 group-hover:text-white" />
              </Link>
            </li>
          )
        })}
      </ul>
      <Link to={routes.contact} className="flex items-center justify-between border-t border-vx-line px-5 py-3.5 text-[13px] font-semibold text-vx-accent-text transition-colors hover:bg-vx-card hover:text-white">Aradığınız paket yok mu? Özel teklif alın <ArrowRight className="h-4 w-4" /></Link>
    </div>
  )
}

export default function Hero() {
  const products = useProducts()
  const { categories, routes } = useSite()
  const [c1, c2] = categories
  const I1 = iconFor(c1 && c1.icon)
  const I2 = iconFor(c2 && c2.icon)
  const picks = products.filter((p) => p.popular).slice(0, 3)
  const shown = picks.length ? picks : products.slice(0, 3)

  return (
    <section id="home" className="relative overflow-hidden rounded-[28px] border border-white/10 bg-vx-card shadow-[0_40px_90px_-50px_rgba(0,0,0,0.95)]">
      <div aria-hidden="true" className="vx-section-glow" />
      <div aria-hidden="true" className="vx-section-grid" />
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/40 to-transparent" />
      <div className="relative vx-hero-layout relative grid grid-cols-1 items-center gap-8 px-6 py-10 sm:px-10 sm:py-12 lg:grid-cols-[minmax(0,1.08fr)_minmax(380px,.92fr)] lg:gap-10 xl:px-12 xl:py-12">
        <div className="flex flex-col justify-center">
          <span className="vx-eyebrow !mb-0">Vexstar Development</span>
          <h1 className="mt-5 max-w-[720px] text-[2.15rem] font-bold leading-[1.07] tracking-[-0.045em] text-white sm:text-[3rem] xl:text-[3.35rem]">Markanız ve topluluğunuz için <span className="text-vx-accent-text">profesyonel dijital çözümler.</span></h1>
          <p className="mt-4 max-w-[550px] text-[15px] leading-[1.75] text-zinc-300">Hazır paketlerle hemen sipariş verin ya da ihtiyacınıza özel yazılı teklif alın. Kapsam, fiyat ve teslim süresi baştan nettir.</p>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            {c1 && <Button size="lg" className="w-full sm:w-auto" to={c1.path}><I1 className="h-5 w-5" /> {c1.name}</Button>}
            {c2 && <Button size="lg" variant="secondary" className="w-full sm:w-auto" to={c2.path}><I2 className="h-5 w-5" /> {c2.name}</Button>}
          </div>

          <ul className="vx-assurance-grid mt-7 grid max-w-[650px] grid-cols-1 gap-3 sm:grid-cols-3">
            {ASSURANCES.map(({ icon: Icon, title, text }) => (
              <li key={title} className="vx-assurance flex min-h-[88px] items-center gap-3 rounded-xl border border-white/10 bg-[#211e2b] px-3.5 py-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg border border-vx-line bg-[#302a3d] text-vx-accent-soft"><Icon className="h-[18px] w-[18px]" /></span><span className="min-w-0"><span className="block text-[13px] font-semibold leading-snug text-white">{title}</span><span className="mt-1 block text-[12px] leading-snug text-vx-muted">{text}</span></span></li>
            ))}
          </ul>
        </div>

        <PackagePanel items={shown} routes={routes} />
      </div>
      <TrustStats />
    </section>
  )
}
