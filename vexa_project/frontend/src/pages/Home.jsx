import Hero from '../components/Hero.jsx'
import PortfolioSlider from '../components/PortfolioSlider.jsx'
import CategoryShowcase from '../components/CategoryShowcase.jsx'
import HowItWorks from '../components/HowItWorks.jsx'
import WhyUs from '../components/WhyUs.jsx'
import HomeReviews from '../components/HomeReviews.jsx'
import Faq from '../components/Faq.jsx'
import FinalCta from '../components/FinalCta.jsx'
import TeamSection from '../components/TeamSection.jsx'
import Reveal from '../components/Reveal.jsx'
import { useSite } from '../context/SiteContext.jsx'

function Ticker() {
  const { categories = [] } = useSite()
  const items = [...categories.map((c) => c.name), 'Net fiyat', 'Belirli teslim süresi', '7/24 destek', 'Teslim sonrası hata düzeltme']
  const row = (hidden) => (
    <ul aria-hidden={hidden || undefined}>
      {items.map((t) => <li key={t} className="vx-mono">{t}</li>)}
    </ul>
  )
  return <div className="vx-ticker" role="presentation"><div>{row(false)}{row(true)}</div></div>
}

export default function Home() {
  return (
    <div className="space-y-14 sm:space-y-24">
      <Hero />
      <Ticker />
      <Reveal><CategoryShowcase /></Reveal>
      <Reveal><PortfolioSlider /></Reveal>
      <Reveal><HowItWorks /></Reveal>
      <Reveal><WhyUs /></Reveal>
      <Reveal><TeamSection /></Reveal>
      <Reveal><HomeReviews /></Reveal>
      <Reveal><Faq /></Reveal>
      <Reveal><FinalCta /></Reveal>
    </div>
  )
}
