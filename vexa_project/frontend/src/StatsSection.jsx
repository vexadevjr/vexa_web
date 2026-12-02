import { Box, Users, ArrowRight } from 'lucide-react'
import StarBar from './StarBar.jsx'
import { DiscordIcon } from './Icons.jsx'
import { useSite } from '../context/SiteContext.jsx'
import { useStats } from '../hooks/useLive.js'
import { external } from '../lib/scroll.js'

const num = (n) => Number(n).toLocaleString('tr-TR')

// Every figure here is computed by the server from real data: delivered orders, registered
// customers and the stars on approved customer reviews. Nothing is typed in by hand.
export function StatsGrid() {
  const stats = useStats()
  const ready = stats && stats.available
  const dash = stats ? '—' : '…'
  const rated = ready && stats.reviewCount

  const cell = 'flex flex-col items-center px-6 py-7 text-center'
  const value = 'mt-3 text-3xl font-semibold leading-none tracking-tight tabular-nums text-zinc-50 sm:text-4xl'
  const label = 'mt-2 text-[13px] text-zinc-400'

  return (
    <div className="grid grid-cols-1 divide-y divide-white/[0.06] overflow-hidden rounded-2xl border border-white/[0.08] bg-[#111114] sm:grid-cols-3 sm:divide-x sm:divide-y-0">
      <div className={cell}>
        <Box className="h-5 w-5 text-zinc-500" strokeWidth={1.8} />
        <div className={value}>{ready ? num(stats.completedOrders) : dash}</div>
        <div className={label}>Teslim edilen sipariş</div>
      </div>
      <div className={cell}>
        <Users className="h-5 w-5 text-zinc-500" strokeWidth={1.8} />
        <div className={value}>{ready ? num(stats.customers) : dash}</div>
        <div className={label}>Kayıtlı müşteri</div>
      </div>
      <div className={cell}>
        <StarBar value={rated ? stats.average : 0} className="h-5 w-5" />
        <div className={value}>{rated ? stats.average.toFixed(1) : dash}</div>
        <div className={label}>{rated ? `Müşteri memnuniyeti (${num(stats.reviewCount)} yorum)` : 'Müşteri memnuniyeti (henüz yorum yok)'}</div>
      </div>
    </div>
  )
}

export default function StatsSection() {
  const { links } = useSite()
  return (
    <div>
      <a
        href={links.discord}
        {...external}
        className="group flex items-center gap-5 rounded-2xl border border-white/[0.08] bg-[#111114] p-6 transition-colors hover:border-white/[0.16]"
      >
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-lg border border-white/[0.08] bg-[#18181b]">
          <DiscordIcon className="h-6 w-6 text-zinc-200" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="text-[16px] font-semibold text-zinc-50">Discord Sunucumuza Katılın</div>
          <div className="mt-0.5 text-[13px] text-zinc-400">Güncellemeleri ve duyuruları kaçırmayın.</div>
        </div>
        <span className="flex h-10 items-center gap-2 rounded-lg bg-violet-600 px-5 text-[13px] font-semibold text-white transition-colors group-hover:bg-violet-500">
          Katıl
          <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
        </span>
      </a>
    </div>
  )
}
