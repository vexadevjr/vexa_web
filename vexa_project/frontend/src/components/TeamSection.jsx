import { ArrowUpRight, Sparkles } from 'lucide-react'
import { useSite } from '../context/SiteContext.jsx'

export default function TeamSection() {
  const { team = [] } = useSite()
  const members = Array.isArray(team) ? team.filter((m) => m && m.discordId).slice(0, 20) : []
  if (!members.length) return null

  return (
    <section className="vx-team-section relative overflow-hidden rounded-[24px] border border-vx-line bg-vx-card px-5 py-8 sm:px-8 sm:py-10">
      <div className="vx-team-halo" aria-hidden="true" />
      <div className="relative z-[1] mb-7 flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="mb-2 inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[.24em] text-vx-accent-text"><Sparkles className="h-3.5 w-3.5" /> Vexstar Development</div>
          <h2 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">Ekibimiz</h2>
          <p className="mt-2 max-w-xl text-[13px] leading-relaxed text-vx-muted">Fikirleri çalışan dijital deneyimlere dönüştüren ekip.</p>
        </div>
        <div className="hidden items-center gap-2 rounded-full border border-vx-line bg-vx-surface/80 px-3 py-2 text-[11px] text-vx-muted sm:flex"><span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_10px_rgba(74,222,128,.6)]" /> Aktif ekip</div>
      </div>
      <div className="relative z-[1] grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {members.map((member, i) => (
          <a key={member.discordId} href={`https://discord.com/users/${member.discordId}`} target="_blank" rel="noopener noreferrer" className="vx-team-card group relative flex min-h-[112px] items-center gap-4 overflow-hidden rounded-2xl border border-vx-line bg-vx-surface/85 p-4 transition-all duration-300 hover:-translate-y-1 hover:border-vx-accent/50" style={{ '--team-color': member.roleColor || '#9b7bff', animationDelay: `${i * 60}ms` }}>
            <span className="vx-team-card-glow" aria-hidden="true" />
            <span className="relative grid h-[66px] w-[66px] shrink-0 place-items-center overflow-hidden rounded-full border border-white/10 bg-vx-card shadow-lg">
              {member.avatar ? <img src={member.avatar} alt={`${member.username || 'Ekip üyesi'} profil fotoğrafı`} loading="lazy" referrerPolicy="no-referrer" className="h-full w-full object-cover" /> : <span className="text-xl font-bold text-vx-accent-text">{(member.username || 'V').slice(0, 1).toUpperCase()}</span>}
            </span>
            <span className="relative min-w-0 flex-1">
              <span className="block truncate text-[16px] font-bold tracking-tight text-white">{member.username || 'Vexstar Üyesi'}</span>
              <span className="mt-1.5 inline-flex max-w-full items-center rounded-md border px-2 py-1 text-[10px] font-bold uppercase tracking-[.13em]" style={{ color: member.roleColor || '#bfaaff', borderColor: `${member.roleColor || '#9b7bff'}55`, backgroundColor: `${member.roleColor || '#9b7bff'}16` }}>{member.role || 'Ekip Üyesi'}</span>
            </span>
            <ArrowUpRight className="relative h-4 w-4 shrink-0 text-vx-muted opacity-0 transition-all duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:opacity-100" />
          </a>
        ))}
      </div>
    </section>
  )
}
