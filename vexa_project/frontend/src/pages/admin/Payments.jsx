import { useEffect, useMemo, useState } from 'react'
import { ShieldCheck, Save, FlaskConical, CheckCircle2 } from 'lucide-react'
import { admin } from '../../lib/adminApi.js'
import { Card, Btn, TextField, useToast } from './ui.jsx'

const blank = { mode: 'manual', environment: 'sandbox', merchantPageUrl: '', credentials: { sandbox: { iyzico: {}, paytr: {} }, production: { iyzico: {}, paytr: {} } } }
const fields = {
  iyzico: [['apiKey', 'API Key'], ['secretKey', 'Secret Key']],
  paytr: [['merchantId', 'Mağaza No (Merchant ID)'], ['merchantKey', 'Mağaza Anahtarı (Merchant Key)'], ['merchantSalt', 'Mağaza Gizli Anahtarı (Merchant Salt)']],
}

export default function Payments() {
  const [toast, push] = useToast()
  const [cfg, setCfg] = useState(blank)
  const [busy, setBusy] = useState(false)
  const [testing, setTesting] = useState(false)
  const [loaded, setLoaded] = useState(false)
  const [testResult, setTestResult] = useState(null)
  useEffect(() => { admin.paymentSettings().then(v => { setCfg({ ...blank, ...v, credentials: { sandbox: { iyzico: {}, paytr: {} }, production: { iyzico: {}, paytr: {} }, ...(v.credentials || {}) } }); setLoaded(true) }).catch(e => { push(e.message, 'err'); setLoaded(true) }) }, [])
  const env = cfg.environment
  const provider = cfg.mode
  const setField = (p, k, v) => setCfg(c => ({ ...c, credentials: { ...c.credentials, [c.environment]: { ...c.credentials[c.environment], [p]: { ...(c.credentials[c.environment]?.[p] || {}), [k]: v } } } }))
  const status = useMemo(() => cfg.credentials?.[env]?.[provider] || {}, [cfg.credentials, env, provider])
  async function save() {
    setBusy(true); setTestResult(null)
    try { const r = await admin.savePaymentSettings(cfg); setCfg(c => ({ ...c, ...r, credentials: r.credentials || c.credentials })); push('Ödeme ayarları kaydedildi.') }
    catch (e) { push(e.message, 'err') } finally { setBusy(false) }
  }
  async function test() {
    setTesting(true); setTestResult(null)
    try { const r = await admin.testPaymentSettings({ provider, environment: env, credentials: cfg.credentials }); setTestResult({ ok: true, message: r.message }) }
    catch (e) { setTestResult({ ok: false, message: e.message }) } finally { setTesting(false) }
  }
  return <div className="space-y-5">{toast}
    <Card title="Ödeme altyapısı" subtitle="Kullanılacak ödeme sağlayıcısını ve bağlantı bilgilerini belirleyin.">
      <div className="grid gap-3 sm:grid-cols-3">
        {[['manual', 'Mevcut yöntem', 'Manuel ödeme ve sipariş onayı'], ['iyzico', 'iyzico', 'Checkout Form'], ['paytr', 'PayTR', 'iFrame API']].map(([id, name, desc]) => <button key={id} type="button" onClick={() => { setCfg(c => ({ ...c, mode: id })); setTestResult(null) }} className={`rounded-xl border p-4 text-left transition-colors ${provider === id ? 'border-vx-accent bg-vx-accent/10' : 'border-vx-line bg-vx-surface'}`}><div className="font-semibold text-white">{name}</div><p className="mt-1 text-xs text-vx-muted">{desc}</p></button>)}
      </div>
      {provider !== 'manual' && <div className="mt-5 space-y-4 border-t border-vx-line pt-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block"><span className="mb-1.5 block text-xs text-vx-muted">Çalışma ortamı</span><select value={env} onChange={e => { setCfg(c => ({ ...c, environment: e.target.value })); setTestResult(null) }} className="h-11 w-full rounded-lg border border-vx-line bg-vx-surface px-3 text-sm text-white"><option value="sandbox">Test (Sandbox)</option><option value="production">Canlı (Production)</option></select></label>
          <TextField label="Mağaza / ödeme bilgilendirme bağlantısı (isteğe bağlı)" value={cfg.merchantPageUrl || ''} onChange={v => setCfg(c => ({ ...c, merchantPageUrl: v }))} max={500} placeholder="https://..." />
        </div>
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-3 text-xs leading-relaxed text-amber-200">Her ortamın anahtarları ayrı saklanır. Boş bıraktığınız kayıtlı anahtarlar korunur; yeni değer girerseniz güncellenir. Test bağlantısı gerçek tahsilat yapmaz.</div>
        {fields[provider].map(([key, label]) => <div key={key}><TextField label={`${label}${status[key + 'Configured'] ? ' (kayıtlı — değiştirmek için yeni değer girin)' : ''}`} type="password" value={cfg.credentials?.[env]?.[provider]?.[key] || ''} onChange={v => setField(provider, key, v)} max={500} placeholder={`${label} girin`} /></div>)}
        <div className="flex flex-wrap gap-2">
          <Btn variant="ghost" disabled={!loaded || busy || testing} onClick={test}><FlaskConical size={15}/>{testing ? 'Bağlantı test ediliyor…' : 'Bağlantıyı test et'}</Btn>
          <Btn disabled={!loaded || busy || testing} onClick={save}><Save size={15}/>{busy ? 'Kaydediliyor…' : 'Ayarları kaydet'}</Btn>
        </div>
        {testResult && <div className={`flex items-start gap-2 rounded-xl border p-3 text-sm ${testResult.ok ? 'border-emerald-500/30 bg-emerald-500/5 text-emerald-200' : 'border-rose-500/30 bg-rose-500/5 text-rose-200'}`}><CheckCircle2 size={17} className="mt-0.5 shrink-0"/><span>{testResult.message}</span></div>}
      </div>}
      {provider === 'manual' && <div className="mt-5 flex justify-end"><Btn disabled={!loaded || busy} onClick={save}><Save size={15}/>{busy ? 'Kaydediliyor…' : 'Ayarları kaydet'}</Btn></div>}
    </Card>
    <Card title="Güvenlik ve çalışma bilgisi" subtitle="Ödeme sağlayıcılarının teknik ayarları."><div className="flex gap-3 text-sm text-vx-muted"><ShieldCheck className="h-5 w-5 shrink-0 text-emerald-400"/><p>API anahtarları sunucuda AES-256-GCM ile şifrelenerek saklanır ve tarayıcıya geri gönderilmez. Test işlemi, seçili ortamın API bilgileriyle sağlayıcı tarafında oturum açmayı dener. Bu bağlantı testi API erişimini ve test ödeme oturumu oluşturmayı doğrular; gerçek tahsilat ve sipariş callback akışı ayrıca etkinleştirilmelidir.</p></div></Card>
  </div>
}
