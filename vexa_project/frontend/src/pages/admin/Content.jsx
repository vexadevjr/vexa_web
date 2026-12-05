import { useRef, useState } from 'react'
import { ArrowUp, ArrowDown, Trash2, Plus, Download, Upload } from 'lucide-react'
import { admin } from '../../lib/adminApi.js'
import { siteConfig } from '../../config/siteConfig.js'
import AnnouncementPill, { ANN_ICON_OPTIONS, ANN_PRESETS, annColors } from '../../components/AnnouncementBanner.jsx'
import { Card, Btn, Empty, TextField, AreaField, SelectField, CheckField, ColorField, useAdmin, useLoad, useToast, confirmDo } from './ui.jsx'

const ICON_OPTS = [['lock', 'Kilit'], ['shield', 'Kalkan'], ['clock', 'Saat'], ['refresh', 'Yenile']]
const SERVICE_ICONS = [['discord', 'Discord'], ['code', 'Kod'], ['server', 'Sunucu'], ['settings', 'Ayarlar']]

const ANN_BLANK = { enabled: false, title: '', text: '', link: '', linkText: '', style: 'bilgi', icon: 'megaphone', colorFrom: '#7c52f0', colorTo: '#4f46e5', textColor: '', dismissible: false, startsAt: '', endsAt: '' }

const SECTIONS = [
  { key: 'announcement', label: 'Duyuru Bandı', kind: 'announcement', blank: ANN_BLANK },
  { key: 'maintenance', label: 'Bakım Modu', kind: 'object', hint: 'Açıkken ziyaretçiler yalnızca bakım sayfasını görür; yönetim paneli (/admin) her zaman açık kalır. Yalnızca arayüzü kapatır, API çalışmaya devam eder.', blank: { enabled: false, title: 'Bakımdayız', text: 'Sitemizi geliştiriyoruz. Kısa süre içinde tekrar yayında olacağız.' }, fields: [
    { k: 'enabled', t: 'bool', l: 'Bakım modunu aç (siteyi ziyaretçilere kapat)' },
    { k: 'title', l: 'Başlık', max: 80 },
    { k: 'text', l: 'Mesaj', t: 'area', max: 400 },
  ] },
  { key: 'legal', label: 'Yasal Bilgiler', kind: 'object', hint: 'KVKK Aydınlatma Metni, Mesafeli Satış Sözleşmesi, Gizlilik ve Çerez sayfalarında “veri sorumlusu / satıcı” olarak görünür. Gerçek işletme bilgilerinizi girin; boş bırakılan satırlar gösterilmez.', fields: [
    { k: 'unvan', l: 'Ticari unvan / ad soyad', max: 150 },
    { k: 'yetkili', l: 'Yetkili kişi', max: 100 },
    { k: 'adres', l: 'Adres', t: 'area', max: 300 },
    { k: 'vergiDairesi', l: 'Vergi dairesi', max: 80 },
    { k: 'vergiNo', l: 'Vergi numarası / TCKN', max: 40 },
    { k: 'mersis', l: 'MERSİS numarası', max: 40 },
    { k: 'eposta', l: 'Hukuki bildirimler e-postası', max: 120 },
    { k: 'telefon', l: 'Telefon', max: 40 },
    { k: 'kep', l: 'KEP adresi (varsa)', max: 120 },
  ] },
  { key: 'contact', label: 'İletişim Bilgileri', kind: 'object', hint: 'İletişim sayfası ve alt bilgide görünür.', fields: [
    { k: 'email', l: 'E-posta', max: 120 },
    { k: 'discord', l: 'Discord bilgisi', max: 120 },
    { k: 'hours', l: 'Çalışma saatleri', t: 'area', max: 300 },
    { k: 'location', l: 'Konum', max: 120 },
  ] },
  { key: 'links', label: 'Bağlantılar', kind: 'object', hint: 'Yalnızca https:// ile başlayan adresler kabul edilir. Boş bırakılan bağlantı sitede gizlenir.', fields: [
    { k: 'discord', l: 'Discord davet bağlantısı' },
    { k: 'support', l: 'Destek kanalı' },
    { k: 'payment', l: 'Ödeme / fatura bağlantısı' },
    { k: 'github', l: 'GitHub' },
    { k: 'youtube', l: 'YouTube' },
    { k: 'x', l: 'X (Twitter)' },
  ] },
  { key: 'faq', label: 'Sık Sorulan Sorular', kind: 'list', hint: 'Ana sayfa ve iletişim sayfasındaki sık sorulan sorular. Google’da zengin sonuç için de kullanılır.', blank: { q: '', a: '' }, title: (i) => i.q, fields: [
    { k: 'q', l: 'Soru', max: 200 },
    { k: 'a', l: 'Cevap', t: 'area', max: 2000 },
  ] },
  { key: 'serviceCards', label: 'Ana Sayfa Hizmet Kartları', kind: 'list', hint: 'Arama kutusunda önerilen hizmet kartları.', blank: { title: '', icon: 'settings', to: '/iletisim', desc: '' }, title: (i) => i.title, fields: [
    { k: 'title', l: 'Başlık', max: 80 },
    { k: 'icon', l: 'Simge', t: 'select', options: SERVICE_ICONS },
    { k: 'to', l: 'Sayfa adresi (/ ile başlar)', max: 200 },
    { k: 'desc', l: 'Açıklama', t: 'area', max: 300 },
  ] },
  { key: 'guarantees', label: 'Garanti Kartları', kind: 'list', hint: 'Ana sayfa ve ürün sayfalarındaki güvence kartları.', blank: { icon: 'shield', title: '', text: '' }, title: (i) => i.title, fields: [
    { k: 'icon', l: 'Simge', t: 'select', options: ICON_OPTS },
    { k: 'title', l: 'Başlık', max: 100 },
    { k: 'text', l: 'Metin', t: 'area', max: 500 },
  ] },
  { key: 'steps', label: '“Nasıl Çalışır?” Adımları', kind: 'list', hint: '“Nasıl çalışır?” adımları.', blank: { title: '', desc: '' }, title: (i) => i.title, fields: [
    { k: 'title', l: 'Başlık', max: 100 },
    { k: 'desc', l: 'Açıklama', t: 'area', max: 400 },
  ] },
]

let uid = 0
const withKeys = (list) => list.map((i) => ({ ...i, _k: ++uid }))
const strip = (list) => list.map(({ _k, ...rest }) => rest) // eslint-disable-line no-unused-vars
const clone = (v) => JSON.parse(JSON.stringify(v))

function TagsInput({ label, value, onChange }) {
  const [text, setText] = useState((value || []).join(', '))
  return (
    <TextField
      label={label}
      value={text}
      max={300}
      onChange={(v) => {
        setText(v)
        onChange(v.split(',').map((x) => x.trim()).filter(Boolean).slice(0, 8))
      }}
    />
  )
}

// ISO <-> <input type=datetime-local> (local time)
const toLocalInput = (iso) => {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`
}

function FieldInput({ f, value, onChange }) {
  if (f.t === 'datetime') {
    return (
      <div>
        <TextField label={f.l} type="datetime-local" value={toLocalInput(value)} onChange={(v) => onChange(v ? new Date(v).toISOString() : '')} />
        {value && <button type="button" onClick={() => onChange('')} className="mt-1.5 text-[12px] text-vx-accent-soft hover:text-white">Tarihi kaldır</button>}
      </div>
    )
  }
  if (f.t === 'bool') return <CheckField label={f.l} checked={value} onChange={onChange} />
  if (f.t === 'area') return <AreaField label={f.l} value={value} onChange={onChange} rows={3} max={f.max || 2000} />
  if (f.t === 'select') return <SelectField label={f.l} value={value} onChange={onChange} options={f.options} />
  if (f.t === 'tags') return <TagsInput label={f.l} value={value} onChange={onChange} />
  return <TextField label={f.l} value={value} onChange={onChange} max={f.max || 300} />
}

function SectionEditor({ section, initial, onSaved, onReset }) {
  const isList = section.kind === 'list'
  const [value, setValue] = useState(() => (isList ? withKeys(clone(initial)) : clone(initial)))
  const [busy, setBusy] = useState(false)
  const [toast, push] = useToast()

  const setItem = (idx, k, v) => setValue((list) => list.map((it, i) => (i === idx ? { ...it, [k]: v } : it)))
  const move = (idx, d) =>
    setValue((list) => {
      const next = list.slice()
      const j = idx + d
      if (j < 0 || j >= next.length) return list
      ;[next[idx], next[j]] = [next[j], next[idx]]
      return next
    })

  async function save() {
    setBusy(true)
    try {
      await admin.saveContent(section.key, isList ? strip(value) : value)
      push('Kaydedildi. Değişiklik sitede yayında.')
      onSaved()
    } catch (e) {
      push(e.message, 'err')
    } finally {
      setBusy(false)
    }
  }
  async function reset() {
    try {
      await admin.resetContent(section.key)
      onReset()
    } catch (e) {
      push(e.message, 'err')
    }
  }
  const askReset = () => confirmDo('Bu bölüm varsayılan içeriğe döndürülsün mü?\nYaptığınız değişiklikler silinir.') && reset()

  return (
    <Card
      title={section.label}
      actions={
        <>
          {isList && <Btn variant="ghost" onClick={() => setValue((l) => [...l, ...withKeys([clone(section.blank)])])}><Plus className="w-4 h-4" /> Ekle</Btn>}
          <Btn variant="ghost" onClick={askReset}>Varsayılana dön</Btn>
          <Btn onClick={save} disabled={busy}>{busy ? 'Kaydediliyor…' : 'Kaydet'}</Btn>
        </>
      }
    >
      {toast}
      {section.hint && <p className="mb-4 text-[12px] text-vx-muted">{section.hint}</p>}
      {!isList && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {section.fields.map((f) => (
            <div key={f.k} className={f.t === 'area' || f.t === 'bool' ? 'sm:col-span-2' : ''}>
              <FieldInput f={f} value={value[f.k]} onChange={(v) => setValue((o) => ({ ...o, [f.k]: v }))} />
            </div>
          ))}
        </div>
      )}
      {isList && value.length === 0 && <Empty>Henüz kayıt yok. “Ekle” ile yeni bir kayıt oluşturun.</Empty>}
      {isList && (
        <ul className="space-y-4">
          {value.map((item, idx) => (
            <li key={item._k} className="p-4 rounded-xl bg-vx-surface border border-vx-line">
              <div className="flex items-center justify-between gap-2 mb-3">
                <b className="text-[13px] text-white truncate">{idx + 1}. {section.title(item) || 'Yeni kayıt'}</b>
                <div className="flex gap-1.5 shrink-0">
                  <Btn variant="ghost" onClick={() => move(idx, -1)} aria-label="Yukarı taşı"><ArrowUp className="w-3.5 h-3.5" /></Btn>
                  <Btn variant="ghost" onClick={() => move(idx, 1)} aria-label="Aşağı taşı"><ArrowDown className="w-3.5 h-3.5" /></Btn>
                  <Btn variant="danger" onClick={() => setValue((l) => l.filter((_, i) => i !== idx))} aria-label="Sil"><Trash2 className="w-3.5 h-3.5" /></Btn>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {section.fields.map((f) => (
                  <div key={f.k} className={f.t === 'area' ? 'sm:col-span-2' : ''}>
                    <FieldInput f={f} value={item[f.k]} onChange={(v) => setItem(idx, f.k, v)} />
                  </div>
                ))}
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

// Announcement banner: ready-made looks, free two-colour gradients, icon, schedule, live preview (desktop / mobile toggle).
function AnnouncementEditor({ initial, onSaved, onReset }) {
  const [v, setV] = useState(() => ({ ...ANN_BLANK, ...initial }))
  const [busy, setBusy] = useState(false)
  const [mobile, setMobile] = useState(false)
  const [toast, push] = useToast()
  const set = (k) => (x) => setV((o) => ({ ...o, [k]: x }))
  const pv = v.title || v.text ? v : { ...v, text: 'Duyuru metni burada görünür.' }

  function pickCustom() {
    if (v.style === 'ozel') return
    const c = annColors(v)
    setV((o) => ({ ...o, style: 'ozel', colorFrom: c[0], colorTo: c[c.length - 1] }))
  }
  async function save() {
    setBusy(true)
    try {
      await admin.saveContent('announcement', v)
      push('Kaydedildi. Duyuru sitede yayında.')
      onSaved()
    } catch (e) {
      push(e.message, 'err')
    } finally {
      setBusy(false)
    }
  }
  async function reset() {
    try {
      await admin.resetContent('announcement')
      onReset()
    } catch (e) {
      push(e.message, 'err')
    }
  }
  const tile = (on) => `rounded-xl border bg-vx-surface p-2 text-left transition-colors ${on ? 'border-vx-accent-text ring-1 ring-vx-accent' : 'border-vx-line hover:border-vx-accent-text/50'}`

  return (
    <Card
      title="Duyuru Bandı"
      subtitle="Sitenin üst çubuğunda görünür. Kampanya, bakım veya yenilik duyurusu için kullanın."
      actions={
        <>
          <Btn variant="ghost" onClick={() => confirmDo('Duyuru varsayılana döndürülsün mü?\nYaptığınız değişiklikler silinir.') && reset()}>Sıfırla</Btn>
          <Btn onClick={save} disabled={busy}>{busy ? 'Kaydediliyor…' : 'Kaydet'}</Btn>
        </>
      }
    >
      {toast}
      <div className="mb-6 space-y-3 rounded-xl border border-vx-line bg-vx-bg/70 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-vx-muted">Canlı önizleme</div>
          <div className="flex gap-1.5">
            <Btn variant={mobile ? 'ghost' : 'primary'} onClick={() => setMobile(false)}>Masaüstü</Btn>
            <Btn variant={mobile ? 'primary' : 'ghost'} onClick={() => setMobile(true)}>Mobil</Btn>
          </div>
        </div>
        <AnnouncementPill data={pv} preview className={`w-full ${mobile ? 'max-w-[340px]' : 'max-w-[720px]'}`} />
      </div>

      <div className="flex flex-wrap gap-x-8 gap-y-3">
        <CheckField label="Sitede göster" checked={v.enabled} onChange={set('enabled')} />
        <CheckField label="Ziyaretçi kapatabilsin" checked={v.dismissible} onChange={set('dismissible')} />
      </div>

      <h3 className="mb-2 mt-6 text-[12px] font-bold uppercase tracking-[0.14em] text-vx-accent-text">Görünüm</h3>
      <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-5">
        {Object.entries(ANN_PRESETS).map(([k, p]) => (
          <button key={k} type="button" aria-pressed={v.style === k} onClick={() => set('style')(k)} className={tile(v.style === k)}>
            <span className="block h-7 rounded-lg" style={{ background: `linear-gradient(100deg, ${p.c.join(', ')})` }} />
            <span className="mt-1.5 block text-[12px] font-semibold text-white">{p.label}</span>
          </button>
        ))}
        <button type="button" aria-pressed={v.style === 'ozel'} onClick={pickCustom} className={tile(v.style === 'ozel')}>
          <span className="block h-7 rounded-lg" style={{ background: `linear-gradient(100deg, ${v.colorFrom || '#7c52f0'}, ${v.colorTo || v.colorFrom || '#4f46e5'})` }} />
          <span className="mt-1.5 block text-[12px] font-semibold text-white">Özgür renk</span>
        </button>
      </div>
      {v.style === 'ozel' && (
        <div className="mt-4 grid grid-cols-1 gap-4 rounded-xl border border-vx-line bg-vx-surface p-4 sm:grid-cols-3">
          <ColorField label="Başlangıç rengi" value={v.colorFrom} onChange={set('colorFrom')} />
          <ColorField label="Bitiş rengi" value={v.colorTo} onChange={set('colorTo')} hint="Aynı renk seçerseniz düz renk olur." />
          <ColorField label="Yazı rengi" value={v.textColor} onChange={set('textColor')} clearable hint="Boş bırakırsanız otomatik seçilir." />
        </div>
      )}

      <h3 className="mb-2 mt-6 text-[12px] font-bold uppercase tracking-[0.14em] text-vx-accent-text">İçerik</h3>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <TextField label="Başlık (kalın, dikkat çekici)" value={v.title} onChange={set('title')} max={80} />
        <SelectField label="Simge" value={v.icon} onChange={set('icon')} options={ANN_ICON_OPTIONS} />
        <div className="sm:col-span-2"><TextField label="Duyuru metni" value={v.text} onChange={set('text')} max={300} /></div>
        <TextField label="Bağlantı (isteğe bağlı: /iletisim veya https://...)" value={v.link} onChange={set('link')} max={300} />
        <TextField label="Buton yazısı (örn. Fırsatı Gör)" value={v.linkText} onChange={set('linkText')} max={30} />
      </div>

      <h3 className="mb-2 mt-6 text-[12px] font-bold uppercase tracking-[0.14em] text-vx-accent-text">Zamanlama</h3>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <FieldInput f={{ t: 'datetime', l: 'Başlangıç (isteğe bağlı) — bu tarihte kendiliğinden yayınlanır' }} value={v.startsAt} onChange={set('startsAt')} />
        <FieldInput f={{ t: 'datetime', l: 'Bitiş (isteğe bağlı) — geri sayım gösterir, süre dolunca kalkar' }} value={v.endsAt} onChange={set('endsAt')} />
      </div>
    </Card>
  )
}

// Download / restore every editable content block (JSON)
function BackupCard({ data, push, onDone }) {
  const input = useRef(null)
  const [pending, setPending] = useState(null)
  const [busy, setBusy] = useState(false)

  function exportJson() {
    const body = JSON.stringify({ app: 'vexstar', version: 1, exportedAt: new Date().toISOString(), content: data.content }, null, 2)
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([body], { type: 'application/json' }))
    a.download = `vexstar-icerik-${new Date().toISOString().slice(0, 10)}.json`
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(a.href), 2000)
    push('Yedek indirildi.')
  }
  async function pick(e) {
    const f = e.target.files && e.target.files[0]
    e.target.value = ''
    if (!f) return
    if (f.size > 2000000) return push('Dosya çok büyük (en fazla 2 MB).', 'err')
    try {
      const j = JSON.parse(await f.text())
      if (!j || j.app !== 'vexstar' || !j.content || typeof j.content !== 'object') throw new Error('format')
      const keys = Object.keys(j.content).filter((k) => data.keys.includes(k))
      if (!keys.length) throw new Error('empty')
      setPending({ content: j.content, keys })
    } catch (err) {
      push('Geçersiz yedek dosyası.', 'err')
    }
  }
  async function restore() {
    setBusy(true)
    const failed = []
    for (const k of pending.keys) {
      try {
        await admin.saveContent(k, pending.content[k])
      } catch (err) {
        failed.push(k)
      }
    }
    setBusy(false)
    push(failed.length ? `Tamamlandı; yüklenemeyen bölümler: ${failed.join(', ')}` : `${pending.keys.length} bölüm geri yüklendi.`, failed.length ? 'err' : 'ok')
    setPending(null)
    onDone()
  }

  return (
    <Card title="İçerik Yedeği" subtitle="Duyuru, tema, SSS, portföy, yasal bilgiler ve diğer tüm düzenlenebilir içerikler.">
      <div className="flex flex-wrap gap-3">
        <Btn variant="ghost" onClick={exportJson}><Download className="h-4 w-4" /> Yedeği indir (JSON)</Btn>
        <Btn variant="ghost" onClick={() => input.current && input.current.click()}><Upload className="h-4 w-4" /> Yedekten geri yükle</Btn>
        <input ref={input} type="file" accept="application/json,.json" hidden onChange={pick} />
      </div>
      {pending && (
        <div className="mt-4 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4">
          <p className="text-[13px] text-amber-100">Dosyada <b>{pending.keys.length}</b> bölüm bulundu: {pending.keys.join(', ')}. Geri yüklerseniz bu bölümlerin mevcut içeriği üzerine yazılır.</p>
          <div className="mt-3 flex gap-3">
            <Btn onClick={() => confirmDo('Yedek geri yüklensin mi?\nMevcut içerik üzerine yazılır; bu işlem geri alınamaz.') && restore()} disabled={busy}>{busy ? 'Yükleniyor…' : 'Geri yükle'}</Btn>
            <Btn variant="ghost" onClick={() => setPending(null)} disabled={busy}>Vazgeç</Btn>
          </div>
        </div>
      )}
    </Card>
  )
}

export default function Content({ initial }) {
  const { focus } = useAdmin()
  const start = initial || focus
  const [active, setActive] = useState(SECTIONS.some((x) => x.key === start) ? start : SECTIONS[0].key)
  const { data, error, reload } = useLoad(() => admin.content(), [])
  const [version, setVersion] = useState(0) // remounts an editor after a reset / restore
  const [toast, push] = useToast()
  const section = SECTIONS.find((s) => s.key === active)

  const initialFor = (s) => {
    const saved = data && data.content[s.key]
    if (saved !== undefined) return saved
    if (s.kind !== 'list' && s.blank) return s.blank
    return siteConfig[s.key]
  }
  const afterReset = async () => {
    await reload()
    setVersion((n) => n + 1)
  }

  return (
    <div className="space-y-6">
      {toast}
      <div className="flex flex-wrap gap-2">
        {SECTIONS.map((s) => (
          <Btn key={s.key} variant={active === s.key ? 'primary' : 'ghost'} onClick={() => setActive(s.key)}>{s.label}</Btn>
        ))}
      </div>
      {error && <p className="text-[13px] text-rose-400">{error}</p>}
      {!data && !error && <Empty>Yükleniyor…</Empty>}
      {data && section.kind === 'announcement' && <AnnouncementEditor key={`${active}-${version}`} initial={initialFor(section)} onSaved={reload} onReset={afterReset} />}
      {data && section.kind !== 'announcement' && <SectionEditor key={`${active}-${version}`} section={section} initial={initialFor(section)} onSaved={reload} onReset={afterReset} />}
      {data && <BackupCard data={data} push={push} onDone={afterReset} />}
      <p className="text-[12px] text-zinc-400">Ürünler, kategoriler ve fiyatlar için “Ürünler & Fiyatlar”, site renkleri için “Tema & Renkler” sekmesini kullanın. Hero metinleri <code>frontend/src/config/siteConfig.js</code> dosyasındadır.</p>
    </div>
  )
}
