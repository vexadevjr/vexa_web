import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { Mail, Wrench } from 'lucide-react'
import { DiscordIcon } from './Icons.jsx'
import { useSite } from '../context/SiteContext.jsx'
import vLogo from '../assets/vexstar-logo.png'

// Shows a maintenance page to visitors while "Bakım modu" is on (Site Ayarları). /admin always stays reachable.
export default function MaintenanceGate({ children }) {
  const { maintenance, contact, links, ready } = useSite()
  const { pathname } = useLocation()
  const on = Boolean(ready && maintenance && maintenance.enabled && !/^\/admin(\/|$)/.test(pathname))
  useEffect(() => {
    if (on) document.title = 'Bakımdayız | Vexstar'
  }, [on])
  if (!on) return children
  return (
    <main className="grid min-h-screen place-items-center p-6 text-center">
      <div className="w-full max-w-md rounded-3xl border border-vx-line bg-vx-card p-8 sm:p-10">
        <img src={vLogo} alt="Vexstar" className="mx-auto h-auto w-16" />
        <span className="mx-auto mt-6 grid h-12 w-12 place-items-center rounded-2xl border border-vx-line bg-vx-surface text-vx-accent-text"><Wrench className="h-6 w-6" /></span>
        <h1 className="mt-4 text-2xl font-bold tracking-tight text-white">{maintenance.title || 'Bakımdayız'}</h1>
        <p className="mt-3 whitespace-pre-line text-[14.5px] leading-relaxed text-vx-muted">{maintenance.text || 'Sitemizi geliştiriyoruz. Kısa süre içinde tekrar yayında olacağız.'}</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          {contact && contact.email && <a href={`mailto:${contact.email}`} className="inline-flex h-11 items-center gap-2 rounded-xl border border-vx-line bg-vx-surface px-4 text-[13px] font-semibold text-white hover:bg-vx-line"><Mail className="h-4 w-4" /> {contact.email}</a>}
          {links && links.discord && <a href={links.discord} target="_blank" rel="noopener noreferrer" className="inline-flex h-11 items-center gap-2 rounded-xl bg-vx-accent px-4 text-[13px] font-semibold text-white hover:bg-vx-accent-hover"><DiscordIcon className="h-4 w-4" /> Discord</a>}
        </div>
      </div>
    </main>
  )
}
