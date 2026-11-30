import { useEffect, useMemo, useState } from 'react'
import { admin } from '../../lib/adminApi.js'
import { formatPrice, discountInfo } from '../../lib/format.js'
import { Card, Btn, Badge, Empty, SelectField, TextField, CheckField, useLoad, useToast, confirmDo, fmtDate } from './ui.jsx'

// Promosyon kodları: müşteri sipariş sırasında girer; yüzde indirim, kullanım sınırı ve son tarih tanımlanabilir.
function CouponsCard({ push }) {
  const { data, loading, reload } = useLoad(() => admin.coupons(), [])
  const BLANK = { code: '', percent: '10', minTotal: '', maxUses: '', expiresAt: '', oncePerUser: false, note: '' }
  const [f, setF] = useState(BLANK)
  const [busy, setBusy] = useState(false)
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }))
  const list = (data && data.coupons) || []
  const state = (c) => (!c.active ? ['gray', 'Pasif'] : c.expiresAt && new Date(c.expiresAt).getTime() < Date.now() ? ['red', 'Süresi doldu'] : c.maxUses > 0 && c.usedCount >= c.maxUses ? ['red', 'Limit doldu'] : ['green', 'Aktif'])
  const payload = (c) => ({ code: c.code, percent: Number(c.percent), minTotal: Number(c.minTotal) || 0, maxUses: Number(c.maxUses) || 0, oncePerUser: Boolean(c.oncePerUser), active: c.active !== false, expiresAt: c.expiresAt || '', note: c.note || '' })

  async function create() {
    setBusy(true)
    try {
      await admin.createCoupon({ ...payload(f), expiresAt: f.expiresAt ? `${f.expiresAt}T23:59:59` : '' })
      push('Kupon oluşturuldu.')
      setF(BLANK)
      reload()
    } catch (e) {
      push(e.message, 'err')
    } finally {
      setBusy(false)
    }
  }
  async function toggle(c) {
    try {
      await admin.updateCoupon(c.id, { ...payload(c), active: !c.active })
      reload()
    } catch (e) {
      push(e.message, 'err')
    }
  }
  async function remove(c) {
    if (!confirmDo(`${c.code} kuponu silinsin mi? (${c.usedCount} kullanım)`)) return
    try {
      await admin.deleteCoupon(c.id)
      push('Kupon silindi.')
      reload()
    } catch (e) {
      push(e.message, 'err')
    }
  }

  return (
    <Card title="Kupon Kodları">
      <div className="grid grid-cols-2 gap-4 items-end lg:grid-cols-6">
        <TextField label="Kod" value={f.code} onChange={(v) => set('code')(v.toUpperCase().replace(/[^A-Z0-9_-]/g, ''))} max={30} placeholder="YENI10" />
        <TextField label="İndirim (%)" type="number" value={f.percent} onChange={set('percent')} max={2} />
        <TextField label="En az tutar (₺)" type="number" value={f.minTotal} onChange={set('minTotal')} max={9} placeholder="0" />
        <TextField label="Kullanım limiti" type="number" value={f.maxUses} onChange={set('maxUses')} max={7} placeholder="Sınırsız" />
        <TextField label="Son kullanma" type="date" value={f.expiresAt} onChange={set('expiresAt')} />
        <Btn className="h-11" disabled={busy || f.code.length < 3 || !(Number(f.percent) >= 1 && Number(f.percent) <= 90)} onClick={create}>{busy ? 'Ekleniyor…' : 'Kupon Ekle'}</Btn>
      </div>
      <div className="mt-3"><CheckField label="Her müşteri yalnızca bir kez kullanabilsin" checked={f.oncePerUser} onChange={set('oncePerUser')} /></div>
      <p className="mt-3 text-[12px] text-vx-muted">Kupon, dönem indirimi uygulandıktan sonraki sipariş tutarına yüzde olarak uygulanır. Sepetteki her sipariş bir kullanım sayılır. Kod oluşturulduktan sonra değiştirilemez; kapatmak için “Pasif” yapın.</p>
      <div className="mt-4 overflow-x-auto">
        {loading && !data ? <Empty>Yükleniyor…</Empty> : list.length === 0 ? <Empty>Henüz kupon yok.</Empty> : (
          <table className="w-full min-w-[720px] text-[13px]">
            <thead><tr className="text-left text-vx-muted"><th className="py-2 pr-3 font-medium">Kod</th><th className="w-20 py-2 pr-3 font-medium text-center">İndirim</th><th className="w-28 py-2 pr-3 font-medium text-right">En az tutar</th><th className="w-28 py-2 pr-3 font-medium text-center">Kullanım</th><th className="w-32 py-2 pr-3 font-medium text-center">Son tarih</th><th className="w-28 py-2 pr-3 font-medium text-center">Durum</th><th className="py-2 font-medium text-right">İşlem</th></tr></thead>
            <tbody>
              {list.map((c) => {
                const [tone, label] = state(c)
                return (
                  <tr key={c.id} className="border-t border-vx-line">
                    <td className="py-2.5 pr-3 font-mono font-semibold text-white">{c.code}{c.oncePerUser && <span className="ml-2 text-[11px] font-normal text-vx-muted">kişi başı 1</span>}</td>
                    <td className="py-2.5 pr-3 text-center"><Badge tone="blue">%{c.percent}</Badge></td>
                    <td className="py-2.5 pr-3 text-right tabular-nums text-zinc-200">{c.minTotal ? formatPrice(c.minTotal) : '—'}</td>
                    <td className="py-2.5 pr-3 text-center tabular-nums text-zinc-200">{c.usedCount}{c.maxUses ? ` / ${c.maxUses}` : ''}</td>
                    <td className="py-2.5 pr-3 text-center text-zinc-300">{c.expiresAt ? fmtDate(c.expiresAt).slice(0, 10) : '—'}</td>
                    <td className="py-2.5 pr-3 text-center"><Badge tone={tone}>{label}</Badge></td>
                    <td className="py-2.5 text-right whitespace-nowrap space-x-2"><Btn variant="ghost" onClick={() => toggle(c)}>{c.active ? 'Pasif yap' : 'Aktif yap'}</Btn><Btn variant="danger" onClick={() => remove(c)}>Sil</Btn></td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </div>
    </Card>
  )
}

// Apply a discount to one product or to a whole category. The server turns the current price into the
// "old price" and lowers the sale price; 0 removes the discount and restores the original price.
export default function Discounts() {
  const { data, error, loading, reload } = useLoad(() => admin.products())
  const [toast, push] = useToast()
  const [scope, setScope] = useState('category')
  const [target, setTarget] = useState('')
  const [percent, setPercent] = useState('10')
  const [busy, setBusy] = useState(false)
  const [termRates, setTermRates] = useState({ 1: '0', 3: '0', 6: '0', 12: '0' })
  const [termBusy, setTermBusy] = useState(false)
  const [termLoaded, setTermLoaded] = useState(false)

  useEffect(() => { admin.termDiscounts().then((r) => { setTermRates({ 1: String(r.discounts?.[1] ?? 0), 3: String(r.discounts?.[3] ?? 0), 6: String(r.discounts?.[6] ?? 0), 12: String(r.discounts?.[12] ?? 0) }); setTermLoaded(true) }).catch((e) => push(e.message, 'err')) }, [])

  const products = (data && data.products) || []
  const categories = (data && data.categories) || []
  const options = useMemo(() => (scope === 'category' ? categories.map((c) => [c.id, c.name]) : products.map((p) => [p.slug, p.name])), [scope, categories, products])
  const chosen = target && options.some(([v]) => v === target) ? target : ''
  const affected = scope === 'category' ? products.filter((p) => p.category === chosen) : products.filter((p) => p.slug === chosen)
  const pct = Math.round(Number(percent))
  const valid = chosen && Number.isFinite(pct) && pct >= 0 && pct <= 90

  async function apply(value) {
    const what = scope === 'category' ? `bu kategorideki ${affected.length} ürüne` : 'bu ürüne'
    if (!confirmDo(value === 0 ? `Seçili ${scope === 'category' ? 'kategorideki' : 'ürünün'} indirimi kaldırılsın mı?` : `%${value} indirim ${what} uygulansın mı?`)) return
    setBusy(true)
    try {
      const r = await admin.applyDiscount(scope, chosen, value)
      push(`${r.updated} ürün güncellendi${r.skipped ? ` (${r.skipped} ürün atlandı: teklifli veya çok düşük fiyat)` : ''}`)
      reload()
    } catch (e) {
      push(e.message, 'err')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-6">
      {toast}
      <Card title="Ödeme Dönemine Göre İndirimler">
        <p className="text-[13px] text-vx-muted mb-4">Toplu ödeme yapan müşterilere uygulanacak oranları buradan belirleyin. Bu oranlar aylık fiyat üzerinden seçilen toplam süreye uygulanır (0–90 arası). 0 girilen dönemlerde indirim uygulanmaz.</p>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 items-end">
          {[[1, 'Aylık'], [3, '3 Aylık'], [6, '6 Aylık'], [12, 'Yıllık']].map(([m, label]) => <TextField key={m} label={`${label} indirimi (%)`} type="number" value={termRates[m]} onChange={(v) => setTermRates((x) => ({ ...x, [m]: v }))} max={5} />)}
        </div>
        <div className="mt-4 flex justify-end"><Btn className="h-11" disabled={!termLoaded || termBusy || [1,3,6,12].some((m) => !Number.isFinite(Number(termRates[m])) || Number(termRates[m]) < 0 || Number(termRates[m]) > 90)} onClick={async () => { setTermBusy(true); try { const r = await admin.saveTermDiscounts(Object.fromEntries([1,3,6,12].map((m) => [m, Number(termRates[m])]))); setTermRates(Object.fromEntries([1,3,6,12].map((m) => [m, String(r.discounts[m])]))); push('Ödeme dönemi indirimleri kaydedildi.') } catch (e) { push(e.message, 'err') } finally { setTermBusy(false) } }}>{termBusy ? 'Kaydediliyor…' : 'Dönem İndirimlerini Kaydet'}</Btn></div>
      </Card>

      <Card title="İndirim Uygula">
        {error && <p className="text-rose-400 text-[13px] mb-3">{error}</p>}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
          <SelectField label="Nereye uygulansın?" value={scope} onChange={(v) => { setScope(v); setTarget('') }} options={[['category', 'Bir kategoriye'], ['product', 'Tek bir ürüne']]} />
          <SelectField label={scope === 'category' ? 'Kategori' : 'Ürün'} value={chosen} onChange={setTarget} options={[['', 'Seçin…'], ...options]} />
          <TextField label="İndirim oranı (%)" type="number" value={percent} onChange={setPercent} max={2} />
          <div className="flex gap-2">
            <Btn className="h-11" disabled={!valid || busy || pct === 0} onClick={() => apply(pct)}>Uygula</Btn>
            <Btn variant="danger" className="h-11" disabled={!chosen || busy} onClick={() => apply(0)}>İndirimi Kaldır</Btn>
          </div>
        </div>
        <p className="mt-3 text-[12px] text-vx-muted">İndirim oranı 1–90 arası olmalıdır; 0 indirimi kaldırır. Mevcut fiyat “eski fiyat” olarak üstü çizili gösterilir, satış fiyatı seçilen orana göre düşer. Aynı ürüne tekrar uygularsanız oran ilk (eski) fiyat üzerinden hesaplanır. Teklif usulü (fiyatsız) ürünler atlanır. Her işlem “İşlem Kayıtları”na yazılır.</p>
      </Card>

      <CouponsCard push={push} />

      <Card title={chosen ? `Etkilenecek ürünler (${affected.length})` : 'Tüm ürünler ve indirim durumu'}>
        {loading && !data ? <Empty>Yükleniyor…</Empty> : (
          <div className="overflow-x-auto">
            <table className="w-full text-[13px]">
              <thead><tr className="text-left text-vx-muted"><th className="py-2 pr-3 font-medium">Ürün</th><th className="py-2 pr-3 font-medium">Kategori</th><th className="w-32 py-2 pr-3 font-medium text-right">Satış fiyatı</th><th className="w-32 py-2 pr-3 font-medium text-right">Eski fiyat</th><th className="w-24 py-2 font-medium text-center">İndirim</th></tr></thead>
              <tbody>
                {(chosen ? affected : products).map((p) => {
                  const s = discountInfo(p)
                  return (
                    <tr key={p.slug} className="border-t border-vx-line">
                      <td className="py-2.5 pr-3 text-white">{p.name}</td>
                      <td className="py-2.5 pr-3 text-zinc-300">{(categories.find((c) => c.id === p.category) || {}).name || p.category}</td>
                      <td className="py-2.5 pr-3 text-right tabular-nums font-semibold text-white">{p.price == null ? 'Teklif' : formatPrice(p.price)}</td>
                      <td className="py-2.5 pr-3 text-right tabular-nums">{s ? <span className="text-zinc-500 line-through decoration-rose-400/70">{formatPrice(s.old)}</span> : <span className="text-vx-muted">—</span>}</td>
                      <td className="py-2.5 text-center">{s ? <Badge tone="red">%{s.pct}</Badge> : <span className="text-vx-muted">—</span>}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  )
}
