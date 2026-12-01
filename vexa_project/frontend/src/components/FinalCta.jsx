
import {
  ArrowRight,
  MessageSquare,
  ShieldCheck,
  Clock3,
  Sparkles
} from 'lucide-react'

import { DiscordIcon } from './Icons.jsx'
import Button from './Button.jsx'
import { useSite } from '../context/SiteContext.jsx'
import { siteConfig } from '../config/siteConfig.js'

export default function FinalCta() {
  const { links } = useSite()

  return (
    <section className="vx-final-cta">

      <div className="vx-final-cta-main">

        <span className="vx-final-cta-eyebrow">
          <span className="vx-final-cta-dot" />
          BİRLİKTE BAŞLAYALIM
        </span>

        <h2>
          Projeniz için doğru çözümü birlikte belirleyelim.
        </h2>

        <p>
          İhtiyacınızı ve hedefinizi bize anlatın.
          Size en uygun paketi veya kapsamı netleştirilmiş
          özel teklifimizi aynı gün içinde iletelim.
        </p>

        <div className="vx-final-cta-actions">

          <Button
            size="lg"
            className="w-full sm:w-auto"
            to={`${siteConfig.routes.contact}?konu=Fiyat%20Teklifi`}
          >
            <MessageSquare size={17} />
            Ücretsiz teklif alın
            <ArrowRight size={17} />
          </Button>

          {links.discord && (
            <Button
              size="lg"
              variant="secondary"
              className="w-full sm:w-auto"
              href={links.discord}
              external
            >
              <DiscordIcon size={17} />
              Discord'a katıl
            </Button>
          )}

        </div>
      </div>

      <div className="vx-final-cta-side">

        <div className="vx-final-cta-side-heading">
          <Sparkles size={17} />
          Süreç nasıl ilerliyor?
        </div>

        <div className="vx-final-cta-step">
          <span className="vx-final-cta-step-icon">
            <MessageSquare size={17} />
          </span>

          <span>
            <strong>İhtiyacınızı paylaşın</strong>
            <small>Projenizi ve beklentinizi dinleyelim.</small>
          </span>
        </div>

        <div className="vx-final-cta-step">
          <span className="vx-final-cta-step-icon">
            <ShieldCheck size={17} />
          </span>

          <span>
            <strong>Size özel çözüm</strong>
            <small>Kapsamı ve fiyatı birlikte netleştirelim.</small>
          </span>
        </div>

        <div className="vx-final-cta-step">
          <span className="vx-final-cta-step-icon">
            <Clock3 size={17} />
          </span>

          <span>
            <strong>Hızlı geri dönüş</strong>
            <small>Teklifinizi aynı gün içinde iletelim.</small>
          </span>
        </div>

      </div>
    </section>
  )
}
