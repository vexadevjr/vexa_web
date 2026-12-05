import { useSite } from '../context/SiteContext.jsx'

export default function HowItWorks() {
  const { steps } = useSite()
  return (
    <section>
      <div className="vx-sec-head">
        <div>
          <span className="vx-eyebrow">Süreç</span>
          <h2>Nasıl Çalışır?</h2>
          <p>Talepten teslime dört net adım.</p>
        </div>
      </div>
      <ol className="vx-steps">
        {steps.map((step, i) => (
          <li key={step.title}>
            <span className="vx-mono vx-step-n">{String(i + 1).padStart(2, '0')}</span>
            <h3>{step.title}</h3>
            <p>{step.desc}</p>
          </li>
        ))}
      </ol>
    </section>
  )
}
