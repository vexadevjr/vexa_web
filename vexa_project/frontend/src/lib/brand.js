import { siteConfig } from '../config/siteConfig.js'

const kebab = (s) => s.replace(/[A-Z]/g, (m) => '-' + m.toLowerCase())

// Logo-aligned violet palette (lighter than the legacy dark theme); overrides siteConfig.brand.colors.
const PALETTE = {
  bg: '#262040',
  bgEnd: '#2d2650',
  surface: '#30285a',
  card: '#3a3166',
  line: '#554b8c',
  accent: '#8b5cf6',
  accentHover: '#7c3aed',
  accentSoft: '#ede9fe',
  accentText: '#c4b5fd',
  muted: '#d6d0ee',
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
