import { CheckCircle2, Circle, ChevronRight } from 'lucide-react'
import { admin } from '../../lib/adminApi.js'
import { Card, useAdmin, useLoad } from './ui.jsx'

// Yayına hazırlık: sitede görünen gerçek verilerin eksiklerini gösterir, tıklayınca ilgili ekrana götürür.
export default function SetupChecklist() {
  const { goTo } = useAdmin()
  const { data } = useLoad(() => Promise.all([admin.overview(), admin.content(), admin.maintenance()]).then(([ov, c, m]) => ({ ov, c: c.content || {}, m })), [])
  if (!data) return null
  const { ov, c, m } = data
  const items = [
    { ok: !ov.legalMissing, label: 'Yasal bilgiler (unvan, adres, vergi/MERSİS)', go: ['content', 'legal'] },
    { ok: Boolean(c.contact && c.contact.email), label: 'İletişim e-postası', go: ['content', 'contact'] },
    { ok: Boolean(c.links && c.links.discord), label: 'Discord davet bağlantısı', go: ['content', 'links'] },
    { ok: ov.products > 0, label: 'En az bir ürün', go: ['products', 'new'] },
    { ok: Boolean(c.portfolio && c.portfolio.length), label: 'Portföy projesi', go: ['portfolio', 'new'] },
    { ok: Boolean(c.team && c.team.length), label: 'Ekip üyesi', go: ['team'] },
    { ok: Boolean(m.mail), label: 'E-posta bildirimleri (Render: RESEND_API_KEY, MAIL_FROM)', go: ['maintenance'] },
  ]
  const done = items.filter((i) => i.ok).length
  return (
    <Card title="Yayın kontrol listesi" subtitle={`${done}/${items.length} tamamlandı · Siteye gerçek bilgilerinizi girin.`}>
      <ul className="grid grid-cols-1 gap-2 md:grid-cols-2">
        {items.map((i) => (
          <li key={i.label}>
            <button type="button" onClick={() => goTo(...i.go)} className="flex w-full items-center gap-3 rounded-xl border border-vx-line bg-vx-surface px-3 py-2.5 text-left text-[13px] hover:border-vx-accent-text/50">
              {i.ok ? <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" /> : <Circle className="h-4 w-4 shrink-0 text-amber-300" />}
              <span className={`flex-1 ${i.ok ? 'text-vx-muted' : 'text-white'}`}>{i.label}</span>
              {!i.ok && <ChevronRight className="h-4 w-4 text-vx-muted" />}
            </button>
          </li>
        ))}
      </ul>
    </Card>
  )
}
