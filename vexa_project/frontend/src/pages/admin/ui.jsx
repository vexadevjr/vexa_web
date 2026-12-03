import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { CheckCircle2, CircleAlert, Inbox, Loader2, TriangleAlert } from 'lucide-react'
import { inputCls } from '../../components/Field.jsx'
import { shrinkImage } from '../../lib/image.js'

export const AdminContext = createContext({ authLost: () => {} })
export const useAdmin = () => useContext(AdminContext)

export const fmtDate = (iso) =>
  iso ? new Date(iso).toLocaleString('tr-TR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—'

export function Card({ title, subtitle, actions, children, className = '' }) {
  return (
    <section className={`rounded-2xl bg-vx-card border border-vx-line ${className}`}>
      {(title || actions) && (
        <div className="px-5 py-4 border-b border-vx-line flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="flex items-center gap-2.5 text-[15px] font-semibold text-white"><i className="h-4 w-1 rounded-full bg-vx-accent" />{title}</h2>
            {subtitle && <p className="mt-1 ml-[14px] text-[12px] text-vx-muted">{subtitle}</p>}
          </div>
          <div className="flex flex-wrap items-center gap-2">{actions}</div>
        </div>
      )}
      <div className="p-5">{children}</div>
    </section>
  )
}

const BTN = {
  primary: 'bg-vx-accent hover:bg-vx-accent-hover text-white border-transparent shadow-sm',
  ghost: 'bg-vx-surface hover:bg-vx-line text-white border-vx-line',
  danger: 'bg-rose-600/15 hover:bg-rose-600/35 text-rose-300 border-rose-500/40',
  success: 'bg-emerald-600/15 hover:bg-emerald-600/35 text-emerald-300 border-emerald-500/40',
}

export function Btn({ variant = 'primary', className = '', type = 'button', ...rest }) {
  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center gap-2 h-9 px-4 rounded-lg border text-[13px] font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-vx-accent-text disabled:opacity-50 disabled:cursor-not-allowed ${BTN[variant]} ${className}`}
      {...rest}
    />
  )
}

const Label = ({ label, hint, children }) => (
  <label className="block">
    {label && <span className="block mb-1.5 text-[12px] font-medium text-zinc-200">{label}</span>}
    {children}
    {hint && <span className="block mt-1 text-[11px] text-zinc-400">{hint}</span>}
  </label>
)

export const TextField = ({ label, hint, value, onChange, type = 'text', max = 200, placeholder, list, disabled }) => (
  <Label label={label} hint={hint}>
    <input className={inputCls} type={type} value={value ?? ''} onChange={(e) => onChange(e.target.value)} maxLength={max} placeholder={placeholder} list={list} disabled={disabled} />
  </Label>
)

export const AreaField = ({ label, hint, value, onChange, rows = 4, max = 2000, placeholder }) => (
  <Label label={label} hint={hint}>
    <textarea className={`${inputCls} h-auto py-3 resize-y`} rows={rows} value={value ?? ''} onChange={(e) => onChange(e.target.value)} maxLength={max} placeholder={placeholder} />
  </Label>
)

export const SelectField = ({ label, value, onChange, options, className = '' }) => (
  <Label label={label}>
    <select className={`${inputCls} ${className}`} value={value ?? ''} onChange={(e) => onChange(e.target.value)}>
      {options.map(([v, l]) => (
        <option key={v} value={v}>
          {l}
        </option>
      ))}
    </select>
  </Label>
)

// toggle switch
export const CheckField = ({ label, checked, onChange }) => (
  <label className="inline-flex cursor-pointer select-none items-center gap-3 text-[13px] text-zinc-100">
    <input type="checkbox" className="peer sr-only" checked={Boolean(checked)} onChange={(e) => onChange(e.target.checked)} />
    <span className="relative h-5 w-9 shrink-0 rounded-full bg-vx-line transition-colors after:absolute after:left-0.5 after:top-0.5 after:h-4 after:w-4 after:rounded-full after:bg-white after:transition-transform peer-checked:bg-vx-accent peer-checked:after:translate-x-4 peer-focus-visible:ring-2 peer-focus-visible:ring-vx-accent-text" />
    {label}
  </label>
)

const HEX = /^#[0-9a-fA-F]{6}$/
// colour picker + hex input; `clearable` allows an empty value ("automatic")
export function ColorField({ label, hint, value, onChange, clearable = false }) {
  const [text, setText] = useState(value || '')
  useEffect(() => setText(value || ''), [value])
  const ok = HEX.test(value || '')
  const commit = (v) => {
    setText(v)
    const x = v.startsWith('#') ? v : `#${v}`
    if (HEX.test(x)) onChange(x.toLowerCase())
    else if (clearable && v === '') onChange('')
  }
  return (
    <div>
      {label && <span className="block mb-1.5 text-[12px] font-medium text-zinc-200">{label}</span>}
      <div className="flex items-center gap-2">
        <span className="relative h-11 w-12 shrink-0 overflow-hidden rounded-xl border border-vx-line" style={{ background: ok ? value : 'transparent' }}>
          <input type="color" aria-label={label} value={ok ? value : '#000000'} onChange={(e) => commit(e.target.value)} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" />
        </span>
        <input className={`${inputCls} font-mono uppercase`} value={text} maxLength={7} spellCheck="false" placeholder={clearable ? 'Otomatik' : '#7C52F0'} onChange={(e) => commit(e.target.value)} />
      </div>
      {hint && <span className="block mt-1 text-[11px] text-zinc-400">{hint}</span>}
    </div>
  )
}

const TONES = {
  gray: 'bg-vx-surface border-vx-line text-zinc-200',
  blue: 'bg-vx-accent/20 border-vx-accent/40 text-vx-accent-soft',
  green: 'bg-emerald-600/20 border-emerald-500/40 text-emerald-300',
  red: 'bg-rose-600/20 border-rose-500/40 text-rose-300',
  amber: 'bg-amber-500/20 border-amber-500/40 text-amber-300',
}
export const Badge = ({ tone = 'gray', children }) => (
  <span className={`inline-flex items-center h-5 px-2 rounded-md border text-[11px] font-medium whitespace-nowrap ${TONES[tone]}`}>{children}</span>
)

export function Pager({ page, total, perPage, onPage }) {
  const pages = Math.max(1, Math.ceil(total / perPage))
  if (pages <= 1) return null
  return (
    <div className="mt-4 flex items-center justify-between text-[12px] text-vx-muted">
      <span>
        {total} kayıt · Sayfa {page}/{pages}
      </span>
      <div className="flex gap-2">
        <Btn variant="ghost" disabled={page <= 1} onClick={() => onPage(page - 1)}>
          Önceki
        </Btn>
        <Btn variant="ghost" disabled={page >= pages} onClick={() => onPage(page + 1)}>
          Sonraki
        </Btn>
      </div>
    </div>
  )
}

export const Empty = ({ children }) => (
  <div className="flex flex-col items-center gap-2 py-10 text-center">
    <span className="grid h-11 w-11 place-items-center rounded-2xl border border-vx-line bg-vx-surface text-vx-muted">
      {children === 'Yükleniyor…' ? <Loader2 className="h-5 w-5 animate-spin" /> : <Inbox className="h-5 w-5" />}
    </span>
    <p className="max-w-md text-[13px] text-vx-muted">{children}</p>
  </div>
)

// loads data on mount / when deps change; an expired admin session sends the user back to the login form
// watch: canlı olay türleri ('order', 'ticket', 'review', 'user'); biri geldiğinde veri sessizce yeniden yüklenir
export function useLoad(fn, deps = [], watch = []) {
  const { authLost, events = {} } = useAdmin()
  const ticks = watch.map((k) => events[k] || 0)
  const [state, setState] = useState({ data: null, error: '', loading: true })
  const fnRef = useRef(fn)
  fnRef.current = fn
  const run = useCallback(() => {
    setState((s) => ({ ...s, loading: true, error: '' }))
    return fnRef
      .current()
      .then((data) => setState({ data, error: '', loading: false }))
      .catch((err) => {
        if (err.status === 401) authLost()
        setState((s) => ({ ...s, error: err.message, loading: false }))
      })
  }, [authLost])
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    run()
  }, [run, ...deps, ...ticks])
  return { ...state, reload: run }
}

export function useToast() {
  const [msg, setMsg] = useState(null)
  const timer = useRef(null)
  const push = useCallback((text, tone = 'ok') => {
    setMsg({ text, tone })
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setMsg(null), 3800)
  }, [])
  const err = msg && msg.tone === 'err'
  const node = msg ? (
    <div role="status" aria-live="polite" className={`vx-pop fixed bottom-5 right-5 z-[70] flex max-w-[min(92vw,380px)] items-start gap-3 rounded-xl border px-4 py-3 text-[13px] font-medium shadow-2xl ${err ? 'bg-rose-950 border-rose-500/50 text-rose-200' : 'bg-emerald-950 border-emerald-500/50 text-emerald-200'}`}>
      {err ? <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" /> : <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />}
      <span>{msg.text}</span>
    </div>
  ) : null
  return [node, push]
}

// ───── confirmation dialog (replaces window.confirm) ─────
// confirmDo(message) keeps its synchronous signature, so existing `confirmDo(...) && action()` call sites keep working:
// the first call opens the dialog and returns false; once the user accepts, the button that was clicked is clicked again
// and that second call returns true.
let approved = false
let lastEl = null
let openDialog = null
if (typeof document !== 'undefined') {
  document.addEventListener('click', (e) => { lastEl = e.target instanceof Element ? e.target.closest('button, a, [role="button"]') : null }, true)
}

export function confirmDo(message) {
  if (approved) {
    approved = false
    return true
  }
  if (!openDialog) return window.confirm(message)
  openDialog({ message, el: lastEl })
  return false
}

const DANGER = /sil|kaldır|iptal|kalıcı|geri alınamaz|engelle/i

export function ConfirmHost() {
  const [req, setReq] = useState(null)
  useEffect(() => {
    openDialog = setReq
    return () => {
      if (openDialog === setReq) openDialog = null
    }
  }, [])
  useEffect(() => {
    if (!req) return undefined
    const onKey = (e) => e.key === 'Escape' && setReq(null)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [req])
  if (!req) return null

  const [title, ...rest] = req.message.split('\n')
  const body = rest.join('\n').trim()
  const danger = DANGER.test(req.message)
  const accept = () => {
    const el = req.el
    setReq(null)
    if (el && el.isConnected) {
      approved = true
      try {
        el.click()
      } finally {
        approved = false
      }
    }
  }

  return (
    <div className="fixed inset-0 z-[95] grid place-items-center bg-black/70 p-4" onMouseDown={(e) => e.target === e.currentTarget && setReq(null)}>
      <div role="alertdialog" aria-modal="true" aria-label={title} className="vx-pop w-full max-w-sm rounded-2xl border border-vx-line bg-vx-card p-6 shadow-2xl">
        <span className={`grid h-12 w-12 place-items-center rounded-2xl ${danger ? 'bg-rose-500/15 text-rose-300' : 'bg-vx-accent/20 text-vx-accent-soft'}`}><TriangleAlert className="h-6 w-6" /></span>
        <h3 className="mt-4 text-[16px] font-bold leading-snug text-white">{title}</h3>
        {body && <p className="mt-2 whitespace-pre-line text-[13px] leading-relaxed text-vx-muted">{body}</p>}
        <div className="mt-6 flex justify-end gap-3">
          <Btn variant="ghost" onClick={() => setReq(null)} autoFocus={danger}>Vazgeç</Btn>
          <Btn variant={danger ? 'danger' : 'primary'} onClick={accept} autoFocus={!danger}>{danger ? 'Evet, devam et' : 'Onayla'}</Btn>
        </div>
      </div>
    </div>
  )
}

// ───── photo uploader: resizes in the browser (max 1600px, WebP) and stores the file on the server ─────
const shrink = (file) => shrinkImage(file, 1600, 1300000)

export function ImageUploader({ label = 'Fotoğraflar', value = [], onChange, max = 6, upload }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const input = useRef(null)

  async function pick(e) {
    const files = Array.from(e.target.files || []).slice(0, max - value.length)
    e.target.value = ''
    if (!files.length) return
    setBusy(true)
    setError('')
    const added = []
    try {
      for (const f of files) {
        if (!/^image\/(jpeg|png|webp|gif)$/.test(f.type)) throw new Error('Yalnızca JPG, PNG veya WebP seçin.')
        const data = await shrink(f)
        const r = await upload(data)
        added.push(r.url)
      }
    } catch (err) {
      setError(err.message || 'Yükleme başarısız.')
    } finally {
      if (added.length) onChange([...value, ...added])
      setBusy(false)
    }
  }
  const move = (i, d) => {
    const j = i + d
    if (j < 0 || j >= value.length) return
    const next = value.slice()
    ;[next[i], next[j]] = [next[j], next[i]]
    onChange(next)
  }

  return (
    <div>
      <span className="block mb-1.5 text-[12px] font-medium text-slate-300">{label} <span className="text-slate-500">({value.length}/{max})</span></span>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {value.map((src, i) => (
          <div key={src} className="relative rounded-lg overflow-hidden border border-vx-line bg-vx-surface">
            <img src={src} alt="" className="w-full aspect-video object-cover" />
            <div className="absolute inset-x-0 bottom-0 flex justify-between p-1.5 bg-gradient-to-t from-black/80 to-transparent">
              <div className="flex gap-1">
                <button type="button" onClick={() => move(i, -1)} disabled={i === 0} className="w-7 h-7 rounded bg-black/60 text-white text-[13px] disabled:opacity-30" aria-label="Sola taşı">←</button>
                <button type="button" onClick={() => move(i, 1)} disabled={i === value.length - 1} className="w-7 h-7 rounded bg-black/60 text-white text-[13px] disabled:opacity-30" aria-label="Sağa taşı">→</button>
              </div>
              <button type="button" onClick={() => onChange(value.filter((_, n) => n !== i))} className="w-7 h-7 rounded bg-rose-600/80 text-white text-[13px]" aria-label="Kaldır">✕</button>
            </div>
            {i === 0 && <span className="absolute top-1.5 left-1.5 px-1.5 h-5 inline-flex items-center rounded bg-vx-accent text-[10px] font-semibold text-white">Kapak</span>}
          </div>
        ))}
        {value.length < max && (
          <button type="button" onClick={() => input.current && input.current.click()} disabled={busy} className="aspect-video rounded-lg border border-dashed border-vx-line text-[12px] text-vx-muted hover:text-white hover:border-vx-accent-text/60 transition-colors disabled:opacity-60">
            {busy ? 'Yükleniyor…' : '+ Fotoğraf ekle'}
          </button>
        )}
      </div>
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={pick} />
      {error && <p className="mt-2 text-[12px] text-rose-400">{error}</p>}
      <p className="mt-1.5 text-[11px] text-slate-500">Fotoğraflar otomatik küçültülür. İlk fotoğraf kapak olur; sıralamayı oklarla değiştirebilirsiniz.</p>
    </div>
  )
}
