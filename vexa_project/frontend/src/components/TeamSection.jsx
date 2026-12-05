import { ArrowUpRight, Sparkles, UsersRound } from 'lucide-react'
import { useSite } from '../context/SiteContext.jsx'

export default function TeamSection() {
  const { team = [] } = useSite()
  const members = Array.isArray(team) ? team.filter((m) => m && m.discordId && m.enabled !== false).slice(0, 20) : []
  if (!members.length) return null

  return (
    <section className="vx-team-section relative overflow-hidden rounded-[26px] border border-vx-line bg-vx-card px-4 py-8 sm:px-7 sm:py-10 lg:px-9">
      <div className="vx-team-halo" aria-hidden="true" />
      <div className="relative z-[1] mb-7 flex flex-wrap items-end justify-between gap-4 sm:mb-8">
        <div>
          <div className="mb-2 inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[.24em] text-vx-accent-text"><Sparkles className="h-3.5 w-3.5" /> Vexstar Development</div>
          <h2 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">Ekibimiz</h2>
          <p className="mt-2 max-w-xl text-[13px] leading-relaxed text-vx-muted">Vexstar deneyimini birlikte geliştiren ekiple tanışın.</p>
        </div>
        <div className="inline-flex items-center gap-2 rounded-full border border-vx-line bg-vx-surface/80 px-3 py-2 text-[11px] text-vx-muted"><UsersRound className="h-3.5 w-3.5 text-vx-accent-text" /> {members.length} ekip üyesi</div>
      </div>
      <div className="relative z-[1] grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {members.map((member, i) => {
          const color = member.roleColor || '#9b7bff'
          return (
            <a key={member.discordId} href={`https://discord.com/users/${member.discordId}`} target="_blank" rel="noopener noreferrer" className="vx-team-card group relative flex min-h-[116px] items-center gap-3.5 overflow-hidden rounded-2xl border border-vx-line bg-vx-surface/75 p-4 transition-all duration-300 hover:-translate-y-1 hover:border-vx-accent/50 sm:gap-4 sm:p-[18px]" style={{ '--team-color': color, animationDelay: `${i * 55}ms` }}>
              <span className="vx-team-card-glow" aria-hidden="true" />
              <span className="relative h-[62px] w-[62px] shrink-0 overflow-hidden rounded-full border border-white/10 bg-vx-card p-[2px] shadow-lg sm:h-[68px] sm:w-[68px]">
                <span className="block h-full w-full overflow-hidden rounded-full bg-vx-card">
                  {member.avatar ? <img src={member.avatar} alt={`${member.username || 'Ekip üyesi'} profil fotoğrafı`} loading="lazy" referrerPolicy="no-referrer" className="h-full w-full object-cover" /> : <span className="grid h-full w-full place-items-center text-xl font-bold text-vx-accent-text">{(member.username || 'V').slice(0, 1).toUpperCase()}</span>}
                </span>
              </span>
              <span className="relative min-w-0 flex-1">
                <span className="block truncate text-[15px] font-bold tracking-tight text-white sm:text-base">{member.username || 'Vexstar Üyesi'}</span>
                <span className="mt-2 inline-flex max-w-full items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[9px] font-bold uppercase tracking-[.12em] sm:text-[10px]" style={{ color, borderColor: `${color}66`, backgroundColor: `${color}16` }}>
                  <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: color }} />
                  <span className="truncate">{member.role || 'Ekip Üyesi'}</span>
                </span>
              </span>
              <ArrowUpRight className="relative h-4 w-4 shrink-0 text-vx-muted transition-all duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-white" />
            </a>
          )
        })}
      </div>
    </section>
  )
}
