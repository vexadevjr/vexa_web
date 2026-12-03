import { Link } from 'react-router-dom'
import { ArrowUp, ArrowUpRight, Mail, MessageSquare } from 'lucide-react'
import { DiscordIcon, GithubIcon, YoutubeIcon, XIcon } from './Icons.jsx'
import Button from './Button.jsx'
import vLogo from '../assets/vexstar-logo.png'
import { siteConfig } from '../config/siteConfig.js'
import { useSite } from '../context/SiteContext.jsx'
import { openConsentSettings } from '../lib/consent.js'
import { external } from '../lib/scroll.js'

const { routes } = siteConfig
const columns = (categories) => [
  { title: 'Hizmetler', links: [...categories.map((c) => [c.name, c.path]), ['Portföy', routes.portfolio]] },
  { title: 'Destek', links: [['İletişim ve Teklif', routes.contact], ['Talep Takibi', routes.contact], ['Hesabım', routes.orders]] },
  { title: 'Yasal', links: [['KVKK Aydınlatma Metni', routes.kvkk], ['Gizlilik Politikası', routes.privacy], ['Kullanım Şartları', routes.terms], ['Mesafeli Satış Sözleşmesi', routes.distance], ['İptal ve İade', routes.refund], ['Çerez Politikası', routes.cookies]] },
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
    <footer className="vx-foot">
      <div className="vx-foot-cta">
        <h2>Projenizi anlatın, <em>yazılı teklifi</em> aynı gün paylaşalım.</h2>
        <div>
          <Button size="lg" to={`${routes.contact}?konu=Fiyat%20Teklifi`}><MessageSquare className="h-5 w-5" /> Teklif Al</Button>
          {links.discord && <Button size="lg" variant="secondary" href={links.discord} external><DiscordIcon className="h-5 w-5" /> Discord</Button>}
        </div>
      </div>

      <div className="vx-foot-main">
        <div className="vx-foot-brand">
          <Link to="/" className="vx-foot-logo" aria-label="Vexstar ana sayfa">
            <img src={vLogo} alt="" width="44" height="40" />
            <span><b>VEXSTAR</b><small>DEVELOPMENT</small></span>
          </Link>
          <p>Dijital projeleriniz için güvenilir yazılım, web ve otomasyon çözümleri.</p>
          {contact.email && <a href={`mailto:${contact.email}`} className="vx-foot-mail"><Mail className="h-4 w-4" /> {contact.email} <ArrowUpRight className="h-3.5 w-3.5" /></a>}
        </div>
        {columns(categories).map((c) => (
          <nav key={c.title} aria-label={c.title} className="vx-foot-nav">
            <h3>{c.title}</h3>
            <ul>
              {c.links.map(([label, to]) => <li key={label}><Link to={to}>{label}</Link></li>)}
              {c.title === 'Yasal' && <li><button type="button" onClick={openConsentSettings}>Çerez Tercihleri</button></li>}
            </ul>
          </nav>
        ))}
      </div>

      <div className="vx-foot-bar">
        <span>© 2026 Vexstar Development. Tüm hakları saklıdır.</span>
        <div>
          {socials.map(({ label, Icon, key }) => <a key={key} href={links[key]} {...external} aria-label={label}><Icon /></a>)}
          <button type="button" aria-label="Sayfanın başına dön" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}><ArrowUp /></button>
        </div>
      </div>
      <div className="vx-foot-mark" aria-hidden="true">VEXSTAR</div>
    </footer>
  )
}
