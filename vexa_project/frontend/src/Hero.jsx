import { ArrowRight, BadgeCheck, Clock, Headphones, PackageCheck, ShieldCheck, Users } from 'lucide-react'
import { Link } from 'react-router-dom'
import { DiscordIcon } from './Icons.jsx'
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

const BTN = 'inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg px-5 text-[14px] font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-400 sm:w-auto'
const BTN_PRIMARY = `${BTN} bg-violet-600 text-white hover:bg-violet-500`
const BTN_SECONDARY = `${BTN} border border-white/[0.08] bg-[#18181b] text-zinc-100 hover:border-white/[0.16]`

function StatCell({ icon: Icon, value, label, href }) {
  const v = useCountUp(value)
  const inner = (
    <>
      <Icon className="h-[18px] w-[18px] text-zinc-500" />
      <span className="mt-3 block text-[28px] font-semibold leading-none tracking-tight tabular-nums text-zinc-50">{nf(v)}</span>
      <span className="mt-2 block text-[13px] text-zinc-400">{label}</span>
    </>
  )
  const cls = 'flex flex-col items-center px-5 py-6 text-center transition-colors'
  return href ? <a href={href} {...external} className={`${cls} hover:bg-white/[0.03]`}>{inner}</a> : <div className={cls}>{inner}</div>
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
    <div className={`vx-trust-stats grid grid-cols-1 ${cols} divide-y divide-white/[0.06] border-t border-white/[0.08] bg-[#09090b] sm:divide-x sm:divide-y-0`}>
      {cells.map(({ key, ...c }) => <StatCell key={key} {...c} />)}
    </div>
  )
}

// Sağ panel: gerçek "popüler paket" listesi (yönetim panelinde işaretlenenler)
function PackagePanel({ items, routes }) {
  if (!items.length) {
    return (
      <div className="flex h-full flex-col justify-center rounded-xl border border-white/[0.08] bg-[#09090b] p-6">
        <ShieldCheck className="h-7 w-7 text-zinc-500" strokeWidth={1.6} />
        <h2 className="mt-4 text-[16px] font-semibold text-zinc-50">İhtiyacınıza özel çözüm</h2>
        <p className="mt-1.5 text-[13.5px] leading-relaxed text-zinc-400">Kapsamı birlikte belirleyelim, size yazılı fiyat ve teslim süresi iletelim.</p>
        <Link to={routes.contact} className="mt-5 inline-flex items-center gap-2 text-[14px] font-semibold text-zinc-100 hover:text-white">Teklif iste <ArrowRight className="h-4 w-4" /></Link>
      </div>
    )
  }
  return (
    <div className="flex flex-col overflow-hidden rounded-xl border border-white/[0.08] bg-[#09090b]">
      <div className="flex items-center justify-between border-b border-white/[0.06] px-5 py-3.5">
        <h2 className="text-[13px] font-semibold text-zinc-50">En çok tercih edilen paketler</h2>
        <span className="font-mono text-xs text-zinc-500">{items.length} paket</span>
      </div>
      <ul className="divide-y divide-white/[0.06]">
        {items.map((p) => {
          const cover = (p.images || [])[0]
          return (
            <li key={p.slug}>
              <Link to={productPath(p)} className="group flex items-center gap-4 px-5 py-3 transition-colors hover:bg-white/[0.03]">
                <span className="h-12 w-12 shrink-0 overflow-hidden rounded-md border border-white/[0.08] bg-[#18181b]">
                  {cover ? <FitImage src={cover} alt="" className="h-full w-full" /> : <span className="grid h-full w-full place-items-center text-base font-bold text-zinc-500">{(p.name || '?').slice(0, 1)}</span>}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[14px] font-medium text-zinc-50">{p.name}</span>
                  <span className="block truncate text-[12.5px] text-zinc-400">{p.subCategory || p.tagline}</span>
                </span>
                <span className="shrink-0 text-[14px] font-semibold tracking-tight tabular-nums text-zinc-50">{priceLabel(p)}</span>
                <ArrowRight className="h-4 w-4 shrink-0 text-zinc-500 transition-transform group-hover:translate-x-0.5 group-hover:text-zinc-200" />
              </Link>
            </li>
          )
        })}
      </ul>
      <Link to={routes.contact} className="flex items-center justify-between border-t border-white/[0.06] px-5 py-3.5 text-[13px] font-medium text-zinc-300 transition-colors hover:bg-white/[0.03] hover:text-white">Aradığınız paket yok mu? Özel teklif alın <ArrowRight className="h-4 w-4" /></Link>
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
    <section id="home" className="relative overflow-hidden rounded-2xl border border-white/[0.08] bg-[#111114]">
      <div className="grid grid-cols-1 items-center gap-8 px-6 py-10 sm:px-10 lg:grid-cols-[minmax(0,1.08fr)_minmax(380px,.92fr)] lg:gap-10 lg:py-12 xl:px-12">
        <div className="flex flex-col justify-center">
          <span className="text-xs font-medium uppercase tracking-[0.14em] text-zinc-500">Vexstar Development</span>
          <h1 className="mt-4 max-w-[720px] text-[2.15rem] font-semibold leading-[1.1] tracking-[-0.035em] text-zinc-50 sm:text-[2.8rem] xl:text-[3.1rem]">Markanız ve topluluğunuz için <span className="text-zinc-400">profesyonel dijital çözümler.</span></h1>
          <p className="mt-4 max-w-[550px] text-[15px] leading-[1.7] text-zinc-400">Hazır paketlerle hemen sipariş verin ya da ihtiyacınıza özel yazılı teklif alın. Kapsam, fiyat ve teslim süresi baştan nettir.</p>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            {c1 && <Link to={c1.path} className={BTN_PRIMARY}><I1 className="h-5 w-5" /> {c1.name}</Link>}
            {c2 && <Link to={c2.path} className={BTN_SECONDARY}><I2 className="h-5 w-5" /> {c2.name}</Link>}
          </div>

          <ul className="mt-7 grid max-w-[650px] grid-cols-1 gap-3 sm:grid-cols-3">
            {ASSURANCES.map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex items-center gap-3 rounded-lg border border-white/[0.08] bg-[#09090b] px-3.5 py-3">
                <Icon className="h-[18px] w-[18px] shrink-0 text-zinc-500" />
                <span className="min-w-0"><span className="block text-[13px] font-medium leading-snug text-zinc-50">{title}</span><span className="mt-0.5 block text-[12px] leading-snug text-zinc-400">{text}</span></span>
              </li>
            ))}
          </ul>
        </div>

        <PackagePanel items={shown} routes={routes} />
      </div>
      <TrustStats />
    </section>
  )
}
