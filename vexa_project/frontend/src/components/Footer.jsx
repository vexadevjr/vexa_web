import { Link } from 'react-router-dom'
import { ArrowUpRight, Mail } from 'lucide-react'
import { DiscordIcon, GithubIcon, YoutubeIcon, XIcon } from './Icons.jsx'
import vLogo from '../assets/vexstar-logo.png'
import { siteConfig } from '../config/siteConfig.js'
import { useSite } from '../context/SiteContext.jsx'
import { openConsentSettings } from '../lib/consent.js'
import { external } from '../lib/scroll.js'

const { routes } = siteConfig
const col = (title, links) => ({ title, links })
const columns = (categories) => [
  col('Hizmetler', [...categories.map((c) => [c.name, c.path]), ['Portföy', routes.portfolio]]),
  col('Destek', [['İletişim ve Teklif', routes.contact], ['Talep Takibi', routes.contact], ['Hesabım', routes.orders]]),
  col('Yasal', [['KVKK Aydınlatma Metni', routes.kvkk], ['Gizlilik Politikası', routes.privacy], ['Kullanım Şartları', routes.terms], ['Mesafeli Satış Sözleşmesi', routes.distance], ['İptal ve İade', routes.refund], ['Çerez Politikası', routes.cookies]]),
]
const socialDefs = [
  { label: 'Discord', Icon: DiscordIcon, key: 'discord' },
  { label: 'GitHub', Icon: GithubIcon, key: 'github' },
  { label: 'YouTube', Icon: YoutubeIcon, key: 'youtube' },
  { label: 'X', Icon: XIcon, key: 'x' },
]

export default function Footer() {
  const { links, contact, categories } = useSite()
  const socials = socialDefs.filter((s) => links[s.key])
  return (
    <footer className="vx-footer">
      <div className="vx-footer-topline" />
      <div className="vx-footer-main">
        <div className="vx-footer-brand">
          <Link to="/" className="vx-footer-logo" aria-label="Vexstar ana sayfa">
            <img src={vLogo} alt="" width="44" height="40" />
            <span><strong>VEXSTAR</strong><small>DEVELOPMENT</small></span>
          </Link>
          <p>Dijital projeleriniz için güvenilir yazılım, web ve otomasyon çözümleri.</p>
          {contact.email && <a href={`mailto:${contact.email}`} className="vx-footer-email"><Mail /> {contact.email}<ArrowUpRight /></a>}
        </div>
        {columns(categories).map((c) => (
          <nav key={c.title} aria-label={c.title} className="vx-footer-nav">
            <h3>{c.title}</h3>
            <ul>
              {c.links.map(([label, to]) => <li key={label}><Link to={to}>{label}</Link></li>)}
              {c.title === 'Yasal' && <li><button type="button" onClick={openConsentSettings}>Çerez Tercihleri</button></li>}
            </ul>
          </nav>
        ))}
      </div>
      <div className="vx-footer-bottom">
        <span>© 2026 Vexstar Development. Tüm hakları saklıdır.</span>
        <div className="vx-footer-socials">
          {socials.map(({ label, Icon, key }) => <a key={key} href={links[key]} {...external} aria-label={label}><Icon /></a>)}
        </div>
      </div>
    </footer>
  )
}
