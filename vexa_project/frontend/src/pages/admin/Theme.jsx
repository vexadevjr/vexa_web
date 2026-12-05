import { useEffect, useRef, useState } from 'react'
import { RotateCcw, Save } from 'lucide-react'
import { admin } from '../../lib/adminApi.js'
import { siteConfig } from '../../config/siteConfig.js'
import { THEME_PRESETS, THEME_TOKENS, applyBrand } from '../../lib/brand.js'
import { contrast } from '../../lib/color.js'
import { Badge, Btn, Card, ColorField, Empty, confirmDo, useLoad, useToast } from './ui.jsx'

const DEFAULTS = siteConfig.brand.colors
const same = (a, b) => THEME_TOKENS.every(([k]) => String(a[k]).toLowerCase() === String(b[k]).toLowerCase())

function Ratio({ label, a, b }) {
  const r = contrast(a, b)
  return (
    <li className="flex items-center justify-between gap-3 text-[12.5px] text-zinc-200">
      <span>{label}</span>
      <Badge tone={r >= 4.5 ? 'green' : r >= 3 ? 'amber' : 'red'}>{r.toFixed(1)}:1 {r >= 4.5 ? 'iyi' : r >= 3 ? 'zayıf' : 'okunmaz'}</Badge>
    </li>
  )
}

function Editor({ saved, onSaved }) {
  const [c, setC] = useState(saved)
  const [busy, setBusy] = useState(false)
  const [toast, push] = useToast()
  const savedRef = useRef(saved)
  savedRef.current = saved

  useEffect(() => { applyBrand(c) }, [c]) // live preview on the whole site / panel
  useEffect(() => () => applyBrand(savedRef.current), []) // leaving without saving restores the saved palette

  const set = (k) => (v) => setC((x) => ({ ...x, [k]: v }))

  async function save() {
    setBusy(true)
    try {
      await admin.saveContent('theme', Object.fromEntries(THEME_TOKENS.map(([k]) => [k, c[k]])))
      push('Tema kaydedildi. Ziyaretçilerde birkaç saniye içinde yayında.')
      onSaved()
    } catch (e) {
      push(e.message, 'err')
    } finally {
      setBusy(false)
    }
  }
  async function reset() {
    try {
      await admin.resetContent('theme')
      setC({ ...DEFAULTS })
      push('Varsayılan renklere dönüldü.')
      onSaved()
    } catch (e) {
      push(e.message, 'err')
    }
  }
  const dirty = !same(c, saved)

  return (
    <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
      {toast}
      <div className="space-y-6">
        <Card title="Hazır temalar" subtitle="Birini seçin, ardından renkleri dilediğiniz gibi ince ayar yapın.">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {THEME_PRESETS.map((p) => {
              const on = same(c, p.colors)
              return (
                <button key={p.name} type="button" aria-pressed={on} onClick={() => setC({ ...p.colors })} className={`rounded-xl border bg-vx-surface p-3 text-left transition-colors ${on ? 'border-vx-accent-text ring-1 ring-vx-accent' : 'border-vx-line hover:border-vx-accent-text/50'}`}>
                  <span className="flex h-8 overflow-hidden rounded-lg border border-vx-line">
                    {['bg', 'card', 'accent', 'accentText'].map((k) => <i key={k} className="flex-1" style={{ background: p.colors[k] }} />)}
                  </span>
                  <span className="mt-2 block text-[13px] font-semibold text-white">{p.name}</span>
                </button>
              )
            })}
          </div>
        </Card>

        <Card title="Renkler" subtitle="Değişiklikler anında tüm sitede ve bu panelde önizlenir; “Kaydet” ile yayına alınır.">
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            {THEME_TOKENS.map(([k, label, hint]) => <ColorField key={k} label={label} hint={hint} value={c[k]} onChange={set(k)} />)}
          </div>
          <p className="mt-5 text-[11.5px] leading-relaxed text-zinc-400">Site koyu tema için tasarlanmıştır; yazı renkleri beyaz kalır. Çok açık zemin renkleri seçerseniz okunabilirlik kutusundaki uyarılara dikkat edin. Yönetim paneli “Açık tema” düğmesi yalnızca paneli etkiler.</p>
        </Card>
      </div>

      <div className="space-y-6 xl:sticky xl:top-24">
        <Card title="Önizleme">
          <div className="space-y-3 rounded-xl border border-vx-line bg-vx-bg p-4">
            <div className="rounded-xl border border-vx-line bg-vx-card p-4">
              <div className="text-[11px] font-bold uppercase tracking-wider text-vx-accent-text">Discord Hizmetleri</div>
              <div className="mt-1 text-[15px] font-semibold text-white">Vexstar Guard</div>
              <p className="mt-1 text-[12px] text-vx-muted">Gelişmiş moderasyon ve otomatik koruma.</p>
              <div className="mt-3 flex gap-2">
                <span className="grid h-9 place-items-center rounded-lg bg-vx-accent px-4 text-[13px] font-semibold text-white">Sepete Ekle</span>
                <span className="grid h-9 place-items-center rounded-lg border border-vx-line bg-vx-surface px-4 text-[13px] font-semibold text-white">Detay</span>
              </div>
            </div>
            <div className="flex items-center justify-between rounded-lg border border-vx-line bg-vx-surface px-3 py-2.5 text-[12.5px]">
              <span className="text-vx-accent-soft">Rozet / vurgu</span>
              <span className="text-vx-accent-text">Bağlantı →</span>
            </div>
          </div>
        </Card>

        <Card title="Okunabilirlik">
          <ul className="space-y-2.5">
            <Ratio label="Vurgu yazısı / zemin" a={c.accentText} b={c.bg} />
            <Ratio label="Soluk yazı / kart" a={c.muted} b={c.card} />
            <Ratio label="Beyaz yazı / düğme" a="#ffffff" b={c.accent} />
            <Ratio label="Beyaz yazı / kart" a="#ffffff" b={c.card} />
          </ul>
        </Card>

        <div className="flex flex-wrap gap-3">
          <Btn onClick={save} disabled={busy || !dirty}><Save className="h-4 w-4" /> {busy ? 'Kaydediliyor…' : dirty ? 'Kaydet ve yayınla' : 'Kayıtlı'}</Btn>
          <Btn variant="ghost" onClick={() => setC(saved)} disabled={!dirty}>Geri al</Btn>
          <Btn variant="danger" onClick={() => confirmDo('Tüm renkler varsayılana döndürülsün mü?\nKayıtlı özel tema silinir.') && reset()}><RotateCcw className="h-4 w-4" /> Varsayılan</Btn>
        </div>
      </div>
    </div>
  )
}

export default function Theme() {
  const { data, error, reload } = useLoad(() => admin.content(), [])
  if (error) return <p className="text-[13px] text-rose-400">{error}</p>
  if (!data) return <Empty>Yükleniyor…</Empty>
  return <Editor saved={{ ...DEFAULTS, ...(data.content.theme || {}) }} onSaved={reload} />
}
