import { useEffect, useState, useSyncExternalStore } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Bell, CheckCircle2, Flame, Gift, Megaphone, Sparkles, TriangleAlert, X, Zap } from 'lucide-react'
import { useSite } from '../context/SiteContext.jsx'
import { isLight } from '../lib/color.js'

// Ready-made looks (gradient stops). The admin can also pick "ozel" and choose any colours.
export const ANN_PRESETS = {
  kampanya: { label: 'Kampanya', c: ['#f97316', '#f43f5e', '#c026d3'] },
  bilgi: { label: 'Bilgi', c: ['#7c3aed', '#4f46e5', '#0284c7'] },
  uyari: { label: 'Uyarı', c: ['#fcd34d', '#fbbf24', '#fb923c'] },
  basari: { label: 'Başarı', c: ['#10b981', '#14b8a6', '#0891b2'] },
  gece: { label: 'Gece', c: ['#334155', '#1e293b', '#0f172a'] },
  pembe: { label: 'Pembe', c: ['#ec4899', '#d946ef', '#8b5cf6'] },
  okyanus: { label: 'Okyanus', c: ['#06b6d4', '#0ea5e9', '#2563eb'] },
  altin: { label: 'Altın', c: ['#fde047', '#facc15', '#f59e0b'] },
  koyu: { label: 'Koyu', c: ['#3f3f46', '#27272a', '#18181b'] },
}
export const ANN_ICONS = { megaphone: Megaphone, flame: Flame, alert: TriangleAlert, check: CheckCircle2, gift: Gift, sparkles: Sparkles, bell: Bell, zap: Zap }
export const ANN_ICON_OPTIONS = [['megaphone', 'Megafon'], ['flame', 'Alev'], ['alert', 'Uyarı'], ['check', 'Onay'], ['gift', 'Hediye'], ['sparkles', 'Yıldız'], ['bell', 'Zil'], ['zap', 'Şimşek']]

export const annColors = (d) => (d.style === 'ozel' && d.colorFrom ? [d.colorFrom, d.colorTo || d.colorFrom] : (ANN_PRESETS[d.style] || ANN_PRESETS.bilgi).c)

// "close" button state is shared by every component that reads the announcement (kept in memory only, no cookies)
let dismissedKey = ''
const subs = new Set()
const subscribe = (fn) => {
  subs.add(fn)
  return () => subs.delete(fn)
}
const keyOf = (a) => `${a.title}|${a.text}|${a.startsAt}|${a.endsAt}`
const dismiss = (key) => {
  dismissedKey = key
  subs.forEach((fn) => fn())
}

const pad = (n) => String(n).padStart(2, '0')
const time = (iso) => (iso ? new Date(iso).getTime() : 0)

// the announcement, or null when it is off / not started yet / past its end time / closed by the visitor
export function useActiveAnnouncement() {
  const { announcement: a } = useSite()
  const closed = useSyncExternalStore(subscribe, () => dismissedKey)
  const [round, tick] = useState(0)
  const start = a ? time(a.startsAt) : 0
  const end = a ? time(a.endsAt) : 0
  useEffect(() => {
    const now = Date.now()
    const next = [start, end].filter((t) => t > now).sort((x, y) => x - y)[0]
    if (!next) return undefined
    const id = setTimeout(() => tick((n) => n + 1), Math.min(next - now + 300, 2 ** 31 - 1))
    return () => clearTimeout(id)
  }, [start, end, round])
  if (!a || !a.enabled || !(a.text || a.title)) return null
  const now = Date.now()
  if (start > now || (end && end <= now)) return null
  if (a.dismissible && closed === keyOf(a)) return null
  return a
}

function Countdown({ endsAt, bg }) {
  const end = new Date(endsAt).getTime()
  const [left, setLeft] = useState(end - Date.now())
  useEffect(() => {
    const id = setInterval(() => setLeft(end - Date.now()), 1000)
    return () => clearInterval(id)
  }, [end])
  const s = Math.max(0, Math.floor(left / 1000))
  const d = Math.floor(s / 86400)
  const clock = `${pad(Math.floor((s % 86400) / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`
  return <span className="shrink-0 rounded-full px-2.5 py-1 text-[12px] font-bold leading-none tabular-nums" style={{ background: bg }} aria-label="Kalan süre">{d > 0 ? `${d}g ` : ''}{clock}</span>
}

// Sits in the middle of the navbar, so it stays visible while the page scrolls.
export default function AnnouncementPill({ data, className = '', preview = false }) {
  if (!data) return null
  const cols = annColors(data)
  const fg = data.textColor || (cols.filter(isLight).length > cols.length / 2 ? '#18181b' : '#ffffff')
  const fgLight = isLight(fg)
  const chip = fgLight ? 'rgba(255,255,255,.2)' : 'rgba(0,0,0,.1)'
  const chipDark = fgLight ? 'rgba(0,0,0,.25)' : 'rgba(0,0,0,.12)'
  const Icon = ANN_ICONS[data.icon] || Megaphone
  const title = [data.title, data.text].filter(Boolean).join(' - ')
  const cls = `flex min-h-[44px] min-w-0 items-center gap-2.5 py-1.5 pl-2 ${data.dismissible ? 'pr-11' : 'pr-3 sm:pr-4'}`
  const content = (
    <>
      <span className="grid h-8 w-8 shrink-0 place-items-center self-center rounded-full" style={{ background: chip }}><Icon className="h-4 w-4" /></span>
      <span className="min-w-0 flex-1 break-words text-[12.5px] leading-[1.3] line-clamp-2">
        {data.title && <b className="font-extrabold">{data.title}</b>}
        {data.title && data.text && <span className="mx-1.5 opacity-60">•</span>}
        {data.text && <span className="font-medium opacity-95">{data.text}</span>}
      </span>
      {data.endsAt && <span className="hidden sm:block"><Countdown endsAt={data.endsAt} bg={chipDark} /></span>}
      {data.link && (
        <span className="hidden h-7 shrink-0 items-center gap-1 rounded-full px-3 text-[12px] font-bold lg:inline-flex" style={{ background: fg, color: fgLight ? '#18181b' : '#ffffff' }}>
          {data.linkText || 'İncele'} <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
        </span>
      )}
    </>
  )
  let inner = <div title={title} className={cls}>{content}</div>
  if (data.link && !preview) {
    inner = data.link.startsWith('/')
      ? <Link to={data.link} title={title} className={cls}>{content}</Link>
      : <a href={data.link} target="_blank" rel="noopener noreferrer" title={title} className={cls}>{content}</a>
  }
  return (
    <div
      className={`group relative min-w-0 max-w-full overflow-hidden rounded-2xl ${className}`}
      style={{ background: cols.length > 1 ? `linear-gradient(100deg, ${cols.join(', ')})` : cols[0], color: fg, boxShadow: `0 10px 30px -14px ${cols[0]}cc` }}
    >
      {inner}
      {data.dismissible && (
        <button type="button" aria-label="Duyuruyu kapat" onClick={() => !preview && dismiss(keyOf(data))} className="absolute right-2 top-1/2 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-full transition-opacity hover:opacity-80" style={{ background: chip }}>
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  )
}
