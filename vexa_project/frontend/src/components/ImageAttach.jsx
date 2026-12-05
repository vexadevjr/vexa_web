import { useRef, useState } from 'react'
import { ImagePlus, X } from 'lucide-react'
import { api } from '../lib/api.js'
import { shrinkImage } from '../lib/image.js'

// Destek mesajına ekran görüntüsü ekler (en fazla 3; tarayıcıda küçültülür, sunucu gerçek dosya türünü denetler).
export default function ImageAttach({ value = [], onChange, max = 3, upload = (d) => api.uploadTicketImage(d) }) {
  const input = useRef(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  async function pick(e) {
    const files = Array.from(e.target.files || []).slice(0, max - value.length)
    e.target.value = ''
    if (!files.length) return
    setBusy(true)
    setErr('')
    const added = []
    try {
      for (const f of files) {
        if (!/^image\/(jpeg|png|webp|gif)$/.test(f.type)) throw new Error('Yalnızca JPG, PNG veya WebP seçin.')
        const data = await shrinkImage(f, 1400, 900000)
        const r = await upload(data)
        added.push(r.url)
      }
    } catch (e2) {
      setErr(e2.message || 'Yükleme başarısız.')
    } finally {
      if (added.length) onChange([...value, ...added])
      setBusy(false)
    }
  }

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        {value.map((src) => (
          <span key={src} className="relative h-14 w-14 overflow-hidden rounded-lg border border-vx-line bg-vx-surface">
            <img src={src} alt="Ek" className="h-full w-full object-cover" />
            <button type="button" onClick={() => onChange(value.filter((x) => x !== src))} aria-label="Eki kaldır" className="absolute right-0.5 top-0.5 grid h-5 w-5 place-items-center rounded-full bg-black/70 text-white"><X className="h-3 w-3" /></button>
          </span>
        ))}
        {value.length < max && (
          <button type="button" onClick={() => input.current && input.current.click()} disabled={busy} className="inline-flex h-10 items-center gap-2 rounded-lg border border-dashed border-vx-line px-3 text-[12.5px] font-semibold text-vx-muted transition-colors hover:border-vx-accent-text/60 hover:text-white disabled:opacity-60">
            <ImagePlus className="h-4 w-4" /> {busy ? 'Yükleniyor…' : 'Ekran görüntüsü ekle'}
          </button>
        )}
      </div>
      {err && <p className="mt-1.5 text-[12px] text-rose-400">{err}</p>}
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={pick} />
    </div>
  )
}
