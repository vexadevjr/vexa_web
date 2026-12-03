import { Link } from 'react-router-dom'
import { ArrowRight, Home, Mail, Search } from 'lucide-react'
import Button from '../components/Button.jsx'
import { useSite } from '../context/SiteContext.jsx'

export default function NotFound() {
  const { routes, categories = [] } = useSite()
  return (
    <section className="mx-auto max-w-2xl py-12 sm:py-20 text-center">
      <div className="text-[84px] sm:text-[112px] font-black leading-none tracking-tighter tabular-nums text-vx-line select-none" aria-hidden="true">404</div>
      <h1 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-white">Sayfa bulunamadı</h1>
      <p className="mx-auto mt-3 max-w-md text-[14.5px] leading-relaxed text-vx-muted">Aradığınız sayfa taşınmış veya kaldırılmış olabilir. Aşağıdaki bağlantılardan devam edebilirsiniz.</p>
      <div className="mt-7 flex flex-wrap justify-center gap-3">
        <Button to={routes.home}><Home className="h-4 w-4" /> Ana Sayfa</Button>
        <Button to={routes.contact} variant="secondary"><Mail className="h-4 w-4" /> İletişim</Button>
      </div>
      {categories.length > 0 && (
        <ul className="mx-auto mt-10 grid max-w-lg grid-cols-1 gap-2 text-left sm:grid-cols-2">
          {categories.slice(0, 4).map((c) => (
            <li key={c.id}>
              <Link to={c.path} className="group flex h-12 items-center justify-between rounded-xl border border-vx-line bg-vx-card px-4 text-[14px] font-semibold text-zinc-100 transition-colors hover:border-vx-accent-text/50 hover:text-white">
                <span className="inline-flex items-center gap-2"><Search className="h-4 w-4 text-vx-accent-text" /> {c.name}</span>
                <ArrowRight className="h-4 w-4 text-vx-muted transition-transform group-hover:translate-x-0.5" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
