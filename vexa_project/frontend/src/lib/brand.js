import { siteConfig } from '../config/siteConfig.js'

const kebab = (s) => s.replace(/[A-Z]/g, (m) => '-' + m.toLowerCase())

// Corporate navy-slate palette with the logo violet as the single accent; overrides siteConfig.brand.colors.
const PALETTE = {
  bg: '#181e30',
  bgEnd: '#1d2438',
  surface: '#222a42',
  card: '#2a3350',
  line: '#3d4869',
  accent: '#7c5ae8',
  accentHover: '#6b48d6',
  accentSoft: '#e3defb',
  accentText: '#a99cf2',
  muted: '#b4bdd3',
}

function hexToTriplet(hex) {
  let h = hex.replace('#', '')
  if (h.length === 3) h = h.split('').map((c) => c + c).join('')
  const n = parseInt(h, 16)
  return `${(n >> 16) & 255} ${(n >> 8) & 255} ${n & 255}`
}

export function applyBrand() {
  const root = document.documentElement
  for (const [key, hex] of Object.entries({ ...siteConfig.brand.colors, ...PALETTE })) {
    root.style.setProperty(`--vx-${kebab(key)}`, hexToTriplet(hex))
  }
  const meta = document.querySelector('meta[name="theme-color"]')
  if (meta) meta.setAttribute('content', PALETTE.bg)
}
