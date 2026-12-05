import { useMemo, useState } from 'react'
import { Plus, Pencil, Trash2, ArrowUp, ArrowDown, Copy, ExternalLink, Star, ChevronDown } from 'lucide-react'
import { admin } from '../../lib/adminApi.js'
import Modal from '../../components/Modal.jsx'
import { ORDER_FIELD_PRESETS, PRESET_KEYS, GROUP_LABELS } from '../../config/orderFields.js'
import { ICON_OPTIONS, iconFor, slugify } from '../../lib/categories.js'
import SetupChecklist from './SetupChecklist.jsx'
import { Card, Btn, Badge, Empty, TextField, AreaField, SelectField, CheckField, ImageUploader, useAdmin, useLoad, useToast, confirmDo } from './ui.jsx'

const BLANK = { slug: '', category: '', subCategory: '', name: '', tagline: '', description: '', features: '', tags: '', price: '', oldPrice: '', priceFrom: false, period: 'aylık', terms: [1, 3, 6, 12], delivery: '', images: [], details: '', requirements: '', specs: '', orderFields: [], metaTitle: '', metaDescription: '', popular: false, active: true }
const lines = (s) => s.split('\n').map((x) => x.trim()).filter(Boolean)

const toForm = (p) => ({
  ...BLANK, ...p,
  price: p.price == null ? '' : String(p.price),
  oldPrice: p.oldPrice == null ? '' : String(p.oldPrice),
  delivery: p.delivery || (p.deliveryDays ? `${p.deliveryDays} iş günü` : ''),
  images: p.images || [],
  terms: Array.isArray(p.terms) ? p.terms : [1, 3, 6, 12],
  details: p.details || '',
  orderFields: p.orderFields || [],
  specs: (p.specs || []).map((r) => `${r.k}: ${r.v}`).join('\n'),
  requirements: (p.requirements || []).join('\n'),
  metaTitle: p.metaTitle || '',
  metaDescription: p.metaDescription || '',
  features: (p.features || []).join('\n'),
  tags: (p.tags || []).join(', '),
})

const toPayload = (f) => ({
  category: f.category, subCategory: f.subCategory, name: f.name, tagline: f.tagline, description: f.description,
  features: lines(f.features), tags: f.tags.split(',').map((x) => x.trim()).filter(Boolean),
  price: f.price === '' ? null : Number(f.price), oldPrice: f.oldPrice === '' ? null : Number(f.oldPrice),
  priceFrom: f.priceFrom, period: f.period, terms: f.terms, delivery: f.delivery, deliveryDays: null, images: f.images, slug: f.slug, details: f.details,
  orderFields: (f.orderFields || []).filter((d) => PRESET_KEYS.includes(d.key) || (/^custom_[0-2]$/.test(d.key) && (d.label || '').trim())).map((d) => ({ key: d.key, required: Boolean(d.required), label: d.label || '' })),
  specs: lines(f.specs).map((l) => { const i = l.indexOf(':'); return i > 0 ? { k: l.slice(0, i).trim(), v: l.slice(i + 1).trim() } : null }).filter((r) => r && r.k && r.v),
  requirements: lines(f.requirements), metaTitle: f.metaTitle, metaDescription: f.metaDescription, popular: f.popular, active: f.active,
})

const TEMPLATES = {
  web: [['brandName', true, ''], ['botLogo', false, 'Logo'], ['domainName', false, ''], ['referenceUrl', false, ''], ['brandColors', false, '']],
  discord: [['discordUsername', true, ''], ['discordServerId', true, ''], ['botToken', true, ''], ['botName', true, ''], ['botLogo', false, 'Bot Logosu'], ['serverInvite', false, '']],
}

// Groups: Genel + Web are always offered; Discord fields only appear for Discord categories, products already using them, or on request.
function OrderFieldsEditor({ value = [], onChange, category = '' }) {
  const [more, setMore] = useState(false)
  const find = (key) => value.find((d) => d.key === key)
  const toggle = (key, on) => onChange(on ? [...value, { key, required: false, label: '' }] : value.filter((d) => d.key !== key))
  const patch = (key, p) => onChange(value.map((d) => (d.key === key ? { ...d, ...p } : d)))
  const discord = more || /discord/i.test(category) || value.some((d) => (ORDER_FIELD_PRESETS[d.key] || {}).group === 'discord')
  const groups = ['general', 'web', ...(discord ? ['discord'] : [])]
  const apply = (name) => onChange([...value.filter((d) => /^custom_/.test(d.key)), ...TEMPLATES[name].map(([key, required, label]) => ({ key, required, label }))])
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <Btn variant="ghost" onClick={() => apply('web')}>Web sitesi şablonu</Btn>
        {discord ? <Btn variant="ghost" onClick={() => apply('discord')}>Bot kurulumu şablonu</Btn> : <Btn variant="ghost" onClick={() => setMore(true)}>Discord alanlarını göster</Btn>}
        <Btn variant="ghost" onClick={() => onChange([])}>Hepsini kapat</Btn>
      </div>
      {groups.map((g) => (
        <div key={g}>
          <div className="mb-1.5 text-[11px] font-bold uppercase tracking-[0.12em] text-vx-muted">{GROUP_LABELS[g]}</div>
          <ul className="divide-y divide-vx-line/60 rounded-xl border border-vx-line bg-vx-surface">
            {PRESET_KEYS.filter((k) => ORDER_FIELD_PRESETS[k].group === g).map((key) => {
              const d = find(key)
              return (
                <li key={key} className="flex flex-wrap items-center gap-x-6 gap-y-2 p-3">
                  <div className="min-w-[200px] flex-1 text-[14px] font-semibold text-white">{ORDER_FIELD_PRESETS[key].label}{key === 'botToken' && <span className="ml-2 text-[11px] font-normal text-vx-muted">şifreli saklanır, teslimde silinir</span>}</div>
                  {d && <input className="h-9 w-44 rounded-lg border border-vx-line bg-vx-card px-3 text-[13px] text-white outline-none" placeholder="Görünen ad (isteğe bağlı)" maxLength={60} value={d.label || ''} onChange={(e) => patch(key, { label: e.target.value })} aria-label={`${ORDER_FIELD_PRESETS[key].label} görünen ad`} />}
                  <CheckField label="İste" checked={Boolean(d)} onChange={(on) => toggle(key, on)} />
                  <label className={`inline-flex items-center gap-2 text-[13px] ${d ? 'text-zinc-200' : 'text-zinc-600'}`}>
                    <input type="checkbox" className="h-4 w-4 accent-violet-500" disabled={!d} checked={Boolean(d && d.required)} onChange={(e) => patch(key, { required: e.target.checked })} /> Zorunlu
                  </label>
                </li>
              )
            })}
          </ul>
        </div>
      ))}
      <div className="space-y-2 rounded-xl border border-vx-line bg-vx-surface p-3">
        <div className="text-[13px] font-semibold text-white">Özel sorular (en fazla 3)</div>
        {[0, 1, 2].map((i) => {
          const key = `custom_${i}`
          const def = find(key)
          return (
            <div key={key} className="flex flex-wrap items-end gap-3">
              <div className="min-w-[200px] flex-1"><TextField label={`Soru ${i + 1}`} value={def ? def.label : ''} max={60} onChange={(v) => (v ? (def ? patch(key, { label: v }) : onChange([...value, { key, required: false, label: v }])) : onChange(value.filter((d) => d.key !== key)))} /></div>
              <label className={`inline-flex items-center gap-2 pb-3 text-[13px] ${def ? 'text-zinc-200' : 'text-zinc-600'}`}><input type="checkbox" className="h-4 w-4 accent-violet-500" disabled={!def} checked={Boolean(def && def.required)} onChange={(e) => patch(key, { required: e.target.checked })} /> Zorunlu</label>
            </div>
          )
        })}
      </div>
    </div>
  )
}

function Editor({ product, subs, categories, onClose, onSaved }) {
  const creating = !product
  const [f, setF] = useState(product ? toForm(product) : { ...BLANK, category: categories[0] ? categories[0].id : '' })
  const [slugTouched, setSlugTouched] = useState(Boolean(product))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }))
  const setName = (v) => setF((x) => ({ ...x, name: v, slug: creating && !slugTouched ? slugify(v) : x.slug }))

  async function save() {
    setBusy(true)
    setError('')
    try {
      if (creating) await admin.createProduct(toPayload(f))
      else await admin.updateProduct(product.slug, toPayload(f))
      onSaved()
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }
  const head = 'sm:col-span-2 text-[12px] font-bold uppercase tracking-[0.14em] text-vx-accent-text'

  return (
    <Modal title={creating ? 'Yeni ürün' : `Düzenle: ${product.name}`} onClose={onClose} wide>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <TextField label="Ürün adı" value={f.name} onChange={setName} max={120} />
        <SelectField label="Kategori" value={f.category} onChange={set('category')} options={categories.map((c) => [c.id, c.name])} />
        <TextField label="Aylık fiyat (₺)" type="number" value={f.price} onChange={set('price')} max={10} hint="Boş bırakırsanız “Teklif alın” görünür." />
        <TextField label="Teslim süresi" value={f.delivery} onChange={set('delivery')} max={60} placeholder="5-7 iş günü" />
        <div className="sm:col-span-2"><TextField label="Kısa açıklama" value={f.tagline} onChange={set('tagline')} max={200} /></div>
        <div className="sm:col-span-2"><AreaField label="Özellikler (her satıra bir madde)" value={f.features} onChange={set('features')} rows={4} max={3000} /></div>
        <div className="sm:col-span-2"><ImageUploader label="Fotoğraflar" value={f.images} onChange={set('images')} max={6} upload={admin.uploadMedia} /></div>
        <div className="flex flex-wrap gap-x-6 gap-y-3 sm:col-span-2">
          <CheckField label="Sitede yayında" checked={f.active} onChange={set('active')} />
          <CheckField label="Ana sayfada öne çıkar" checked={f.popular} onChange={set('popular')} />
        </div>

        <details className="group rounded-xl border border-vx-line bg-vx-surface p-4 sm:col-span-2">
          <summary className="flex cursor-pointer list-none items-center justify-between text-[13px] font-semibold text-white">Gelişmiş ayarlar <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" /></summary>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <TextField label="Kısa ad (adres)" value={f.slug} onChange={(v) => { setSlugTouched(true); set('slug')(v.toLowerCase().replace(/[^a-z0-9-]/g, '')) }} max={60} hint={creating ? 'Addan otomatik üretilir. Sayfa: /urunler/kisa-ad' : 'Değiştirirseniz ürün adresi değişir.'} />
            <TextField label="Alt kategori" list="sub-list" value={f.subCategory} onChange={set('subCategory')} max={40} />
            <datalist id="sub-list">{subs.map((s) => <option key={s} value={s} />)}</datalist>
            <TextField label="Eski aylık fiyat (₺)" type="number" value={f.oldPrice} onChange={set('oldPrice')} max={10} hint="Satış fiyatından yüksekse indirim gösterilir." />
            <div className="flex items-end pb-1"><CheckField label="“Başlangıç” etiketi göster" checked={f.priceFrom} onChange={set('priceFrom')} /></div>
            <div className="sm:col-span-2">
              <span className="mb-1.5 block text-[12px] font-medium text-zinc-200">Abonelik süreleri <span className="text-zinc-400">(hiçbiri seçilmezse tek seferlik)</span></span>
              <div className="flex flex-wrap gap-x-6 gap-y-2">
                {[[1, '1 Aylık'], [3, '3 Aylık'], [6, '6 Aylık'], [12, 'Yıllık']].map(([n, l]) => <CheckField key={n} label={l} checked={f.terms.includes(n)} onChange={(on) => set('terms')(on ? [...f.terms, n].sort((a, b) => a - b) : f.terms.filter((x) => x !== n))} />)}
              </div>
            </div>
            <div className="sm:col-span-2"><AreaField label="Kısa tanım (kartlar ve arama)" value={f.description} onChange={set('description')} rows={2} max={1000} /></div>
            <div className="sm:col-span-2"><AreaField label="Detaylı açıklama" hint="Paragrafları boş satırla ayırın." value={f.details} onChange={set('details')} rows={5} max={4000} /></div>
            <div className="sm:col-span-2"><AreaField label="Teknik özellikler (her satıra “Ad: Değer”)" value={f.specs} onChange={set('specs')} rows={4} max={4000} /></div>
            <div className="sm:col-span-2"><AreaField label="Teslim için gerekenler (her satıra bir madde)" value={f.requirements} onChange={set('requirements')} rows={3} max={2400} /></div>
            <div className="sm:col-span-2"><TextField label="Arama etiketleri (virgülle)" value={f.tags} onChange={set('tags')} max={300} /></div>
            <h4 className={head}>Sipariş formunda istenecek bilgiler</h4>
            <div className="sm:col-span-2"><OrderFieldsEditor value={f.orderFields} onChange={set('orderFields')} category={f.category} /></div>
            <h4 className={head}>Arama motoru (SEO)</h4>
            <TextField label="Sayfa başlığı" value={f.metaTitle} onChange={set('metaTitle')} max={70} hint="Boşsa otomatik." />
            <TextField label="Sayfa açıklaması" value={f.metaDescription} onChange={set('metaDescription')} max={170} />
          </div>
        </details>
      </div>
      {error && <p role="alert" className="mt-4 text-[13px] text-rose-400">{error}</p>}
      <div className="mt-6 flex gap-3">
        <Btn onClick={save} disabled={busy || !f.name.trim() || f.slug.length < 2 || !f.category}>{busy ? 'Kaydediliyor…' : 'Kaydet'}</Btn>
        <Btn variant="ghost" onClick={onClose}>Vazgeç</Btn>
      </div>
    </Modal>
  )
}

function PriceCell({ product, onSaved, push }) {
  const [v, setV] = useState(product.price == null ? '' : String(product.price))
  async function commit() {
    const next = v === '' ? null : Number(v)
    if (next === product.price || Number.isNaN(next)) return
    try {
      await admin.updateProduct(product.slug, { price: next })
      push('Fiyat güncellendi.')
      onSaved()
    } catch (e) {
      push(e.message, 'err')
    }
  }
  return <input type="number" min="0" value={v} placeholder="Teklif" onChange={(e) => setV(e.target.value)} onBlur={commit} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} className="h-9 w-28 rounded-lg border border-vx-line bg-vx-surface px-3 text-[13px] text-white outline-none focus:border-vx-accent-text/60" aria-label={`${product.name} fiyatı`} />
}

function CategoryEditor({ item, onClose, onSave }) {
  const [f, setF] = useState(item || { id: '', name: '', icon: 'package', title: '', description: '', seoTitle: '', seoDescription: '' })
  const [busy, setBusy] = useState(false)
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }))
  return (
    <Modal title={item ? `Kategori: ${item.name}` : 'Yeni kategori'} onClose={onClose} wide>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <TextField label="Menü adı" value={f.name} onChange={set('name')} max={40} />
        <SelectField label="Simge" value={f.icon} onChange={set('icon')} options={ICON_OPTIONS} />
        <div className="sm:col-span-2"><TextField label="Sayfa başlığı" value={f.title} onChange={set('title')} max={100} hint="Boşsa menü adı kullanılır." /></div>
        <div className="sm:col-span-2"><AreaField label="Sayfa açıklaması" value={f.description} onChange={set('description')} rows={3} max={400} /></div>
        <TextField label="SEO başlığı" value={f.seoTitle} onChange={set('seoTitle')} max={70} />
        <TextField label="SEO açıklaması" value={f.seoDescription} onChange={set('seoDescription')} max={170} />
        {!item && <p className="text-[12px] text-vx-muted sm:col-span-2">Adres otomatik: /kategori/{slugify(f.name) || '...'}</p>}
      </div>
      <div className="mt-6 flex gap-3">
        <Btn disabled={busy || !f.name.trim() || (!item && slugify(f.name).length < 2)} onClick={async () => { setBusy(true); await onSave(f); setBusy(false) }}>{busy ? 'Kaydediliyor…' : 'Kaydet'}</Btn>
        <Btn variant="ghost" onClick={onClose}>Vazgeç</Btn>
      </div>
    </Modal>
  )
}

function CategoriesCard({ categories, products, onSaved, push }) {
  const [editing, setEditing] = useState(undefined)
  const used = (id) => products.filter((p) => p.category === id).length
  async function persist(list, msg) {
    try {
      await admin.saveContent('categories', list)
      push(msg)
      onSaved()
      return true
    } catch (e) {
      push(e.message, 'err')
      return false
    }
  }
  const move = (i, d) => {
    const j = i + d
    if (j < 0 || j >= categories.length) return
    const next = categories.slice()
    ;[next[i], next[j]] = [next[j], next[i]]
    persist(next, 'Menü sırası güncellendi.')
  }
  const remove = (c) => {
    if (used(c.id)) return push('Bu kategoride ürün var. Önce ürünleri taşıyın veya silin.', 'err')
    if (categories.length <= 1) return push('En az bir kategori kalmalı.', 'err')
    if (confirmDo(`“${c.name}” kategorisi silinsin mi?`)) persist(categories.filter((x) => x.id !== c.id), 'Kategori silindi.')
  }
  async function save(c) {
    const exists = categories.some((x) => x.id === c.id)
    const id = c.id || slugify(c.name)
    if (!exists && categories.some((x) => x.id === id)) return push('Bu ada sahip bir kategori zaten var.', 'err')
    const item = { ...c, id }
    if (await persist(exists ? categories.map((x) => (x.id === id ? item : x)) : [...categories, item], 'Kategori kaydedildi.')) setEditing(undefined)
  }
  return (
    <Card title="Kategoriler (sol menü)" actions={<Btn onClick={() => setEditing(null)}><Plus className="h-4 w-4" /> Yeni</Btn>}>
      <ul className="space-y-2">
        {categories.map((c, i) => {
          const Icon = iconFor(c.icon)
          return (
            <li key={c.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-vx-line bg-vx-surface p-3">
              <span className="grid h-9 w-9 place-items-center rounded-lg bg-vx-accent/20 text-vx-accent-soft"><Icon className="h-4 w-4" /></span>
              <div className="min-w-[160px] flex-1"><div className="text-[14px] font-semibold text-white">{c.name}</div><div className="text-[12px] text-vx-muted">{c.path} · {used(c.id)} ürün</div></div>
              <div className="flex gap-2">
                <Btn variant="ghost" onClick={() => move(i, -1)} aria-label="Yukarı"><ArrowUp className="h-3.5 w-3.5" /></Btn>
                <Btn variant="ghost" onClick={() => move(i, 1)} aria-label="Aşağı"><ArrowDown className="h-3.5 w-3.5" /></Btn>
                <Btn variant="ghost" onClick={() => setEditing(c)}><Pencil className="h-3.5 w-3.5" /> Düzenle</Btn>
                <Btn variant="danger" onClick={() => remove(c)} aria-label="Sil"><Trash2 className="h-3.5 w-3.5" /></Btn>
              </div>
            </li>
          )
        })}
      </ul>
      {editing !== undefined && <CategoryEditor item={editing} onClose={() => setEditing(undefined)} onSave={save} />}
    </Card>
  )
}

export default function Products() {
  const { data, error, loading, reload } = useLoad(() => admin.products(), [])
  const { focus } = useAdmin()
  const [filter, setFilter] = useState('')
  const [search, setSearch] = useState('')
  const [editing, setEditing] = useState(focus === 'new' ? null : undefined)
  const [toast, push] = useToast()
  const products = data ? data.products : []
  const categories = data ? data.categories : []
  const catName = (id) => (categories.find((c) => c.id === id) || {}).name || id
  const subs = useMemo(() => Array.from(new Set(products.map((p) => p.subCategory).filter(Boolean))), [products])
  const shown = products.filter((p) => (!filter || p.category === filter) && (!search || `${p.name} ${p.slug}`.toLowerCase().includes(search.toLowerCase())))

  const run = async (fn, ok) => {
    try {
      await fn()
      if (ok) push(ok)
      reload()
    } catch (e) {
      push(e.message, 'err')
    }
  }
  const remove = (p) => confirmDo(`“${p.name}” kalıcı olarak silinsin mi?\n(Yalnızca gizlemek için “Yayında” anahtarını kapatın.)`) && run(() => admin.deleteProduct(p.slug), 'Ürün silindi.')
  const move = (p, dir) => {
    const list = products.filter((x) => x.category === p.category).map((x) => x.slug)
    const i = list.indexOf(p.slug)
    const j = i + dir
    if (j < 0 || j >= list.length) return
    ;[list[i], list[j]] = [list[j], list[i]]
    run(() => admin.reorderProducts(p.category, list))
  }
  const duplicate = (p) => run(() => admin.createProduct({
    slug: `${p.slug}-kopya`.slice(0, 60), category: p.category, subCategory: p.subCategory, name: `${p.name} (Kopya)`.slice(0, 120), tagline: p.tagline, description: p.description,
    features: p.features, tags: p.tags, price: p.price, oldPrice: p.oldPrice, priceFrom: p.priceFrom, period: p.period, terms: p.terms, delivery: p.delivery || (p.deliveryDays ? `${p.deliveryDays} iş günü` : ''),
    popular: false, active: false, images: p.images, details: p.details, requirements: p.requirements, specs: p.specs, orderFields: p.orderFields,
  }), 'Kopya oluşturuldu (gizli).')

  return (
    <div className="space-y-6">
      {toast}
      <SetupChecklist />
      <Card title={`Ürünler${data ? ` (${products.length})` : ''}`} actions={<Btn onClick={() => setEditing(null)} disabled={!categories.length}><Plus className="h-4 w-4" /> Yeni ürün</Btn>}>
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <input className="h-9 w-52 rounded-lg border border-vx-line bg-vx-surface px-3 text-[13px] text-white outline-none" placeholder="Ürün ara…" value={search} onChange={(e) => setSearch(e.target.value)} maxLength={60} />
          {[['', 'Tümü'], ...categories.map((c) => [c.id, c.name])].map(([v, l]) => <Btn key={v || 'all'} variant={filter === v ? 'primary' : 'ghost'} onClick={() => setFilter(v)}>{l}</Btn>)}
        </div>
        {error && <p className="text-[13px] text-rose-400">{error}</p>}
        {loading && !data && <Empty>Yükleniyor…</Empty>}
        {data && products.length === 0 && <Empty>Henüz ürün yok. “Yeni ürün” ile ilk ürününüzü ekleyin.</Empty>}
        {shown.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] text-left text-[13px]">
              <thead><tr className="border-b border-vx-line text-vx-muted"><th className="py-2 pr-3 font-medium">Ürün</th><th className="py-2 pr-3 font-medium">Aylık fiyat (₺)</th><th className="py-2 pr-3 font-medium">Yayın</th><th className="py-2 pr-3 font-medium">Öne çıkan</th><th className="py-2 text-right font-medium">İşlem</th></tr></thead>
              <tbody>
                {shown.map((p) => (
                  <tr key={p.slug} className="border-b border-vx-line/60 last:border-0">
                    <td className="py-2.5 pr-3"><div className="font-semibold text-white">{p.name}</div><div className="text-[11px] text-vx-muted">{catName(p.category)}{p.subCategory ? ` · ${p.subCategory}` : ''}</div></td>
                    <td className="py-2.5 pr-3"><PriceCell key={`${p.slug}-${p.price}`} product={p} onSaved={reload} push={push} /></td>
                    <td className="py-2.5 pr-3"><button onClick={() => run(() => admin.updateProduct(p.slug, { active: !p.active }))} title="Yayın durumunu değiştir"><Badge tone={p.active ? 'green' : 'gray'}>{p.active ? 'Yayında' : 'Gizli'}</Badge></button>{p.oldPrice > p.price && p.price != null && <span className="ml-1.5"><Badge tone="red">%{Math.round((1 - p.price / p.oldPrice) * 100)}</Badge></span>}</td>
                    <td className="py-2.5 pr-3"><button onClick={() => run(() => admin.updateProduct(p.slug, { popular: !p.popular }))} aria-label="Öne çıkar" aria-pressed={p.popular} className={`grid h-8 w-8 place-items-center rounded-lg border ${p.popular ? 'border-vx-accent bg-vx-accent/20 text-vx-accent-soft' : 'border-vx-line text-vx-muted hover:text-white'}`}><Star className={`h-4 w-4 ${p.popular ? 'fill-current' : ''}`} /></button></td>
                    <td className="space-x-1.5 whitespace-nowrap py-2.5 text-right">
                      <Btn variant="ghost" onClick={() => move(p, -1)} aria-label="Yukarı"><ArrowUp className="h-3.5 w-3.5" /></Btn>
                      <Btn variant="ghost" onClick={() => move(p, 1)} aria-label="Aşağı"><ArrowDown className="h-3.5 w-3.5" /></Btn>
                      <Btn variant="ghost" onClick={() => setEditing(p)}><Pencil className="h-3.5 w-3.5" /> Düzenle</Btn>
                      <Btn variant="ghost" onClick={() => duplicate(p)} aria-label="Kopyala" title="Kopyasını oluştur"><Copy className="h-3.5 w-3.5" /></Btn>
                      <a href={`/urunler/${p.slug}`} target="_blank" rel="noopener noreferrer" className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-vx-line bg-vx-surface text-white hover:bg-vx-line" aria-label="Sayfayı gör"><ExternalLink className="h-3.5 w-3.5" /></a>
                      <Btn variant="danger" onClick={() => remove(p)} aria-label="Sil"><Trash2 className="h-3.5 w-3.5" /></Btn>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="mt-4 text-[11px] text-zinc-400">Fiyatı kutuya yazıp Enter’a basın. Oklar ürünü kendi kategorisinde yukarı/aşağı taşır. Siparişlerde fiyat her zaman sunucudaki değerden alınır.</p>
      </Card>

      {data && <CategoriesCard categories={categories} products={products} onSaved={reload} push={push} />}

      {editing !== undefined && <Editor product={editing} subs={subs} categories={categories} onClose={() => setEditing(undefined)} onSaved={() => { setEditing(undefined); push('Kaydedildi.'); reload() }} />}
    </div>
  )
}
