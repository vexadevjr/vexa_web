import { useState } from 'react'
import { Plus } from 'lucide-react'
import { useSite } from '../context/SiteContext.jsx'

export default function Faq() {
  const { faq } = useSite()
  const [open, setOpen] = useState(0)
  if (!faq.length) return null

  return (
    <section className="vx-faq">
      <div className="vx-faq-intro">
        <span className="vx-eyebrow">Destek</span>
        <h2>Sık Sorulan Sorular</h2>
        <p>Aradığınızı bulamadıysanız iletişim formundan yazın, 24 saat içinde dönüş yaparız.</p>
      </div>
      <div className="vx-faq-list">
        {faq.map((item, i) => {
          const isOpen = open === i
          return (
            <div key={item.q} className={isOpen ? 'is-open' : ''}>
              <button type="button" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? -1 : i)}>
                <span>{item.q}</span>
                <Plus className="vx-faq-icon h-5 w-5" />
              </button>
              {isOpen && <p>{item.a}</p>}
            </div>
          )
        })}
      </div>
    </section>
  )
}
