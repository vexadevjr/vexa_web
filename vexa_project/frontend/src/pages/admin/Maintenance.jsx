import { useState } from 'react'
import { Download, Trash2, Mail, Database } from 'lucide-react'
import { admin } from '../../lib/adminApi.js'
import { Card, Btn, Badge, Empty, useLoad, useToast, confirmDo } from './ui.jsx'

const nf = (n) => Number(n || 0).toLocaleString('tr-TR')
const size = (b) => (b >= 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.round((b || 0) / 1024)} KB`)

// CSV dışa aktarma, kullanılmayan görsellerin temizliği ve sistem durumu
export default function Maintenance() {
  const { data, error, loading, reload } = useLoad(() => admin.maintenance(), [])
  const [toast, push] = useToast()
  const [busy, setBusy] = useState('')

  async function exportCsv(kind, label) {
    setBusy(kind)
    try {
      await admin.download(kind)
      push(`${label} indirildi. İşlem kaydına yazıldı.`)
    } catch (e) {
      push(e.message, 'err')
    } finally {
      setBusy('')
    }
  }
  async function clean() {
    if (!confirmDo(`${data.media.orphanCount} kullanılmayan görsel kalıcı olarak silinsin mi?`)) return
    setBusy('clean')
    try {
      const r = await admin.cleanup()
      push(`${r.deleted} görsel silindi (${size(r.freedBytes)} boşaldı).`)
      reload()
    } catch (e) {
      push(e.message, 'err')
    } finally {
      setBusy('')
    }
  }

  const exports = [
    ['orders', 'Siparişler', 'Tüm siparişler: tutar, ödeme, kupon, durum, müşteri. Kurulum alanları ve bot token dışa aktarılmaz.'],
    ['customers', 'Müşteriler', 'Ad, e-posta, doğrulama, sipariş sayısı ve toplam tutar.'],
    ['tickets', 'Destek talepleri', 'Kayıt no, konu, durum, mesaj sayısı ve tarihler.'],
  ]

  return (
    <div className="space-y-6">
      {toast}
      {error && <p className="text-[13px] text-rose-400">{error}</p>}

      <Card title="Dışa Aktarma (CSV)">
        <p className="mb-4 text-[13px] text-vx-muted">Dosyalar Excel ile doğrudan açılır (UTF-8, noktalı virgül ayraçlı). Her indirme İşlem Kayıtları’na yazılır.</p>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {exports.map(([kind, label, text]) => (
            <div key={kind} className="flex flex-col rounded-xl border border-vx-line bg-vx-surface p-4">
              <div className="text-[14px] font-semibold text-white">{label}</div>
              <p className="mt-1 flex-1 text-[12.5px] leading-relaxed text-vx-muted">{text}</p>
              <Btn className="mt-4 h-10" variant="ghost" disabled={busy === kind} onClick={() => exportCsv(kind, label)}><Download className="h-4 w-4" /> {busy === kind ? 'Hazırlanıyor…' : 'CSV indir'}</Btn>
            </div>
          ))}
        </div>
      </Card>

      <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-2">
        <Card title="Depolama ve Temizlik">
          {loading && !data ? <Empty>Yükleniyor…</Empty> : data && (
            <div className="space-y-4">
              <dl className="grid grid-cols-3 gap-3 text-center">
                {[['Toplam görsel', nf(data.media.total)], ['Kullanılan alan', size(data.media.totalBytes)], ['Kullanılmayan', `${nf(data.media.orphanCount)} · ${size(data.media.orphanBytes)}`]].map(([k, v]) => (
                  <div key={k} className="rounded-xl border border-vx-line bg-vx-surface p-3"><dt className="text-[11px] text-vx-muted">{k}</dt><dd className="mt-1 text-[15px] font-bold tabular-nums text-white">{v}</dd></div>
                ))}
              </dl>
              <p className="text-[12.5px] leading-relaxed text-vx-muted">Hiçbir üründe, içerikte, siparişte veya destek talebinde kullanılmayan ve 24 saatten eski görseller “kullanılmayan” sayılır (silinen siparişlerin logoları dahil). Sistem bunları her gün otomatik temizler; isterseniz şimdi de temizleyebilirsiniz.</p>
              <Btn variant="danger" className="h-10" disabled={busy === 'clean' || !data.media.orphanCount} onClick={clean}><Trash2 className="h-4 w-4" /> {busy === 'clean' ? 'Temizleniyor…' : 'Şimdi temizle'}</Btn>
            </div>
          )}
        </Card>

        <Card title="Sistem Durumu">
          {data && (
            <ul className="divide-y divide-vx-line text-[13px]">
              <li className="flex items-center gap-3 py-3"><Mail className="h-5 w-5 shrink-0 text-vx-accent-text" /><span className="flex-1"><span className="block font-semibold text-white">E-posta bildirimleri</span><span className="text-[12px] text-vx-muted">{data.mail ? 'Sipariş, destek, doğrulama ve şifre sıfırlama e-postaları gönderiliyor.' : 'Kapalı. Render’da RESEND_API_KEY ve MAIL_FROM değişkenlerini tanımlayın.'}</span></span><Badge tone={data.mail ? 'green' : 'amber'}>{data.mail ? 'Açık' : 'Kapalı'}</Badge></li>
              {[['Siparişler', data.counts.orders], ['Müşteriler', data.counts.users], ['Destek talepleri', data.counts.tickets], ['Kuponlar', data.counts.coupons]].map(([k, v]) => (
                <li key={k} className="flex items-center gap-3 py-3"><Database className="h-5 w-5 shrink-0 text-vx-accent-text" /><span className="flex-1 text-zinc-100">{k}</span><span className="font-bold tabular-nums text-white">{nf(v)}</span></li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  )
}
