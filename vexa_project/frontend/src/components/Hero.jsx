import { ArrowRight, BadgeCheck, Clock, Headphones, PackageCheck, ShieldCheck, Users } from 'lucide-react'
import { Link } from 'react-router-dom'
import { DiscordIcon } from './Icons.jsx'
import Button from './Button.jsx'
import FitImage from './FitImage.jsx'
import { iconFor } from '../lib/categories.js'
import { useSite } from '../context/SiteContext.jsx'
import useProducts from '../hooks/useProducts.js'
import { useCountUp, useDiscordStats, useStats } from '../hooks/useLive.js'
import { formatPrice, productPath, termsOf } from '../lib/format.js'
import { external } from '../lib/scroll.js'

const nf = (n) => Number(n).toLocaleString('tr-TR')
const pad = (n) => String(n).padStart(2, '0')

const ASSURANCES = [
  { icon: BadgeCheck, title: 'Net fiyat', text: 'Gizli ücret yok' },
  { icon: Clock, title: 'Belirli teslim süresi', text: 'Süre baştan yazılı' },
  { icon: Headphones, title: '7/24 destek', text: 'Talep üzerinden yanıt' },
]

function StatCell({ icon: Icon, value, label, href }) {
  const v = useCountUp(value)
  const inner = (
    <>
      <Icon className="h-5 w-5" />
      <span><b className="vx-mono">{nf(v)}</b><small>{label}</small></span>
    </>
  )
  return href ? <a href={href} {...external} className="vx-stat">{inner}</a> : <div className="vx-stat">{inner}</div>
}

function TrustStats() {
  const discord = useDiscordStats()
  const stats = useStats()
  const { links } = useSite()
  const cells = []
  if (discord && discord.available && discord.members > 0) cells.push({ key: 'd', icon: DiscordIcon, value: discord.members, label: 'Discord topluluk üyesi', href: links.discord })
  if (stats && stats.available && stats.customers > 0) cells.push({ key: 'c', icon: Users, value: stats.customers, label: 'Kayıtlı müşteri' })
  if (stats && stats.available && stats.completedOrders > 0) cells.push({ key: 'o', icon: PackageCheck, value: stats.completedOrders, label: 'Teslim edilen sipariş' })
  if (!cells.length) return null
  return <div className="vx-hero2-stats">{cells.map(({ key, ...c }) => <StatCell key={key} {...c} />)}</div>
}

function PackagePanel({ items, routes }) {
  if (!items.length) {
    return (
      <div className="vx-index vx-index-empty">
        <ShieldCheck className="h-7 w-7 text-vx-accent-text" strokeWidth={1.6} />
        <h2>İhtiyacınıza özel çözüm</h2>
        <p>Kapsamı birlikte belirleyelim, size yazılı fiyat ve teslim süresi iletelim.</p>
        <Link to={routes.contact} className="vx-link">Teklif iste <ArrowRight className="h-4 w-4" /></Link>
      </div>
    )
  }
  return (
    <div className="vx-index">
      <div className="vx-index-head"><span className="vx-mono">// ÖNE ÇIKAN PAKETLER</span><span className="vx-mono">{pad(items.length)}</span></div>
      <ul>
        {items.map((p, i) => {
          const cover = (p.images || [])[0]
          return (
            <li key={p.slug}>
              <Link to={productPath(p)} className="vx-index-row">
                <span className="vx-mono vx-index-n">{pad(i + 1)}</span>
                <span className="vx-index-cover">{cover ? <FitImage src={cover} alt="" className="h-full w-full" /> : <b>{(p.name || '?').slice(0, 1)}</b>}</span>
                <span className="vx-index-main"><strong>{p.name}</strong><small>{p.subCategory || p.tagline}</small></span>
                <span className="vx-index-price">
                  {p.price == null ? <b>Teklif alın</b> : <>{p.priceFrom && <small>Başlangıç</small>}<b>{formatPrice(p.price)}{termsOf(p).length > 0 && <span> / ay</span>}</b></>}
                </span>
                <ArrowRight className="vx-index-arrow h-4 w-4" />
              </Link>
            </li>
          )
        })}
      </ul>
      <Link to={routes.contact} className="vx-index-foot">Aradığınız paket yok mu? Özel teklif alın <ArrowRight className="h-4 w-4" /></Link>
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
    <section className="vx-hero2">
      <div className="vx-hero2-grid">
        <div className="vx-hero2-copy">
          <span className="vx-pill"><i /> Discord · Web · Özel yazılım</span>
          <h1>Markanız ve topluluğunuz için <em>profesyonel dijital çözümler.</em></h1>
          <p>Hazır paketlerle hemen sipariş verin ya da ihtiyacınıza özel yazılı teklif alın. Kapsam, fiyat ve teslim süresi baştan nettir.</p>
          <div className="vx-hero2-actions">
            {c1 && <Button size="lg" to={c1.path}><I1 className="h-5 w-5" /> {c1.name}</Button>}
            {c2 && <Button size="lg" variant="secondary" to={c2.path}><I2 className="h-5 w-5" /> {c2.name}</Button>}
          </div>
          <ul className="vx-hero2-assure">
            {ASSURANCES.map(({ icon: Icon, title, text }) => (
              <li key={title}><Icon className="h-[18px] w-[18px]" /><span><b>{title}</b><small>{text}</small></span></li>
            ))}
          </ul>
        </div>
        <PackagePanel items={shown} routes={routes} />
      </div>
      <TrustStats />
    </section>
  )
}
