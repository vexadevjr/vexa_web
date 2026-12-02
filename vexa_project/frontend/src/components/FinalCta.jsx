import { ArrowRight, MessageSquare, ShieldCheck, Clock3 } from 'lucide-react'
import { DiscordIcon } from './Icons.jsx'
import Button from './Button.jsx'
import { useSite } from '../context/SiteContext.jsx'
import { siteConfig } from '../config/siteConfig.js'

export default function FinalCta() {
  const { links } = useSite()
  return (
    <section className="vx-final-cta relative overflow-hidden">
      <div className="vx-final-cta-orb vx-final-cta-orb-one" aria-hidden="true" />
      <div className="vx-final-cta-orb vx-final-cta-orb-two" aria-hidden="true" />
      <div className="vx-final-cta-inner">
        <div className="vx-final-cta-copy">
          <span className="vx-final-cta-kicker"><span /> BİRLİKTE ÇALIŞALIM</span>
          <h2>Projenizi birlikte<br className="hidden sm:block" /> hayata geçirelim.</h2>
          <p>İhtiyacınızı dinleyelim; size en uygun çözümü ve net teklifimizi aynı gün içinde paylaşalım.</p>
          <div className="vx-final-cta-actions">
            <Button size="lg" className="w-full sm:w-auto" to={`${siteConfig.routes.contact}?konu=Fiyat%20Teklifi`}>
              <MessageSquare className="w-5 h-5" /> Ücretsiz Teklif Al <ArrowRight className="w-4 h-4" />
            </Button>
            {links.discord && <Button size="lg" variant="secondary" className="w-full sm:w-auto" href={links.discord} external><DiscordIcon className="w-5 h-5" /> Discord'a Katıl</Button>}
          </div>
        </div>
        <div className="vx-final-cta-note">
          <div className="vx-final-cta-note-mark"><MessageSquare className="w-5 h-5" /></div>
          <div className="vx-final-cta-note-title">İlk adımı atın.</div>
          <p>Projenizi kısaca anlatın, gerisini birlikte şekillendirelim.</p>
          <div className="vx-final-cta-points">
            <span><Clock3 /> Aynı gün dönüş</span>
            <span><ShieldCheck /> İhtiyaca özel çözüm</span>
          </div>
        </div>
      </div>
    </section>
  )
}
