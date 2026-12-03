import { Lock, ShieldCheck, Clock, RefreshCw } from 'lucide-react'
import { useSite } from '../context/SiteContext.jsx'

const icons = { lock: Lock, shield: ShieldCheck, clock: Clock, refresh: RefreshCw }

export default function WhyUs() {
  const { guarantees } = useSite()
  if (!guarantees.length) return null
  return (
    <section>
      <div className="vx-sec-head">
        <div>
          <span className="vx-eyebrow">Güvence</span>
          <h2>Neden Vexstar Development?</h2>
          <p>Sipariş vermeden önce bilmeniz gereken taahhütlerimiz.</p>
        </div>
      </div>
      <div className="vx-why">
        {guarantees.map(({ icon, title, text }) => {
          const Icon = icons[icon] || ShieldCheck
          return (
            <div key={title}>
              <Icon className="h-6 w-6" strokeWidth={1.7} />
              <h3>{title}</h3>
              <p>{text}</p>
            </div>
          )
        })}
      </div>
    </section>
  )
}
