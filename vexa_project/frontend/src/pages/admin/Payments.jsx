import { useEffect, useState } from 'react'
import { CreditCard, ShieldCheck, Save, ExternalLink } from 'lucide-react'
import { admin } from '../../lib/adminApi.js'
import { Card, Btn, TextField, useToast } from './ui.jsx'

export default function Payments() {
  const [toast, push] = useToast()
  const [cfg, setCfg] = useState({ mode: 'manual', environment: 'sandbox', apiKey: '', secretKey: '', apiKeyConfigured: false, secretConfigured: false, callbackUrl: '', merchantPageUrl: '' })
  const [busy, setBusy] = useState(false)
  const [loaded, setLoaded] = useState(false)
  useEffect(() => { admin.paymentSettings().then(v => { setCfg(c => ({ ...c, ...v })); setLoaded(true) }).catch(e => push(e.message, 'err')) }, [])
  const update = (k, v) => setCfg(c => ({ ...c, [k]: v }))
  async function save() {
    setBusy(true)
    try { const r = await admin.savePaymentSettings(cfg); setCfg(c => ({ ...c, ...r, apiKey: '', secretKey: '' })); push('Ödeme ayarları güvenli şekilde kaydedildi.') }
    catch (e) { push(e.message, 'err') } finally { setBusy(false) }
  }
  return <div className="space-y-5">{toast}
    <Card title="Ödeme altyapısı" subtitle="Müşterilerin kullanacağı ödeme yöntemini seçin.">
      <div className="grid gap-3 sm:grid-cols-2">
        <button type="button" onClick={() => update('mode', 'manual')} className={`rounded-xl border p-4 text-left ${cfg.mode === 'manual' ? 'border-vx-accent bg-vx-accent/10' : 'border-vx-line bg-vx-surface'}`}><div className="font-semibold text-white">Mevcut ödeme yöntemi</div><p className="mt-1 text-xs text-vx-muted">Mevcut sipariş ve ödeme bilgilendirme akışı.</p></button>
        <button type="button" onClick={() => update('mode', 'iyzico')} className={`rounded-xl border p-4 text-left ${cfg.mode === 'iyzico' ? 'border-vx-accent bg-vx-accent/10' : 'border-vx-line bg-vx-surface'}`}><div className="font-semibold text-white">iyzico</div><p className="mt-1 text-xs text-vx-muted">iyzico Checkout Form ödeme altyapısı.</p></button>
      </div>
      {cfg.mode === 'iyzico' && <div className="mt-5 space-y-4 border-t border-vx-line pt-5">
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-3 text-xs leading-relaxed text-amber-200">API anahtarları sunucuda AES-256-GCM ile şifreli saklanır; tekrar görüntülenmez ve tarayıcıya gönderilmez. Canlıya geçmeden önce iyzico panelindeki callback adresini aşağıdaki adresle eşleştirin.</div>
        <div className="grid gap-4 sm:grid-cols-2"><label className="block"><span className="mb-1.5 block text-xs text-vx-muted">Ortam</span><select value={cfg.environment} onChange={e => update('environment', e.target.value)} className="h-11 w-full rounded-lg border border-vx-line bg-vx-surface px-3 text-sm text-white"><option value="sandbox">Test (Sandbox)</option><option value="production">Canlı (Production)</option></select></label><TextField label="iyzico mağaza / bilgilendirme bağlantısı (isteğe bağlı)" value={cfg.merchantPageUrl || ''} onChange={v => update('merchantPageUrl', v)} max={500} placeholder="https://..." /></div>
        <TextField label={`API Key ${cfg.apiKeyConfigured ? '(kayıtlı — değiştirmek için girin)' : ''}`} value={cfg.apiKey} onChange={v => update('apiKey', v)} max={200} placeholder="iyzico API Key" />
        <TextField label={`Secret Key ${cfg.secretConfigured ? '(kayıtlı — değiştirmek için girin)' : ''}`} type="password" value={cfg.secretKey} onChange={v => update('secretKey', v)} max={200} placeholder="iyzico Secret Key" />
        <div><div className="mb-1 text-xs text-vx-muted">Callback URL</div><div className="flex flex-wrap items-center gap-2 rounded-lg border border-vx-line bg-vx-surface p-3 text-xs text-zinc-200"><code className="min-w-0 flex-1 break-all">{cfg.callbackUrl || 'Sunucu adresi yükleniyor…'}</code><button type="button" onClick={() => navigator.clipboard?.writeText(cfg.callbackUrl)} aria-label="Callback adresini kopyala"><ExternalLink size={15}/></button></div></div>
        <p className="text-xs text-vx-muted">Anahtarlar yalnızca sunucuda kullanılır. Test ve canlı anahtarlarını birbirine karıştırmayın.</p>
      </div>}
      <div className="mt-5 flex justify-end"><Btn disabled={!loaded || busy} onClick={save}><Save size={15}/>{busy ? 'Kaydediliyor…' : 'Ödeme ayarlarını kaydet'}</Btn></div>
    </Card>
    <Card title="Güvenlik" subtitle="Ödeme güvenliği için temel korumalar."><div className="flex gap-3 text-sm text-vx-muted"><ShieldCheck className="h-5 w-5 shrink-0 text-emerald-400"/><p>Gizli anahtarlar istemciye verilmez, ayarlar yönetici oturumu ve CSRF koruması arkasındadır, hassas ayar değişiklikleri denetim kaydına yazılır. Gerçek ödeme akışında sunucu tarafı tutar doğrulaması ve iyzico imza/sonuç doğrulaması zorunludur.</p></div></Card>
  </div>
}
