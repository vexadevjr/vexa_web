import { siteConfig } from '../config/siteConfig.js'

const kebab = (s) => s.replace(/[A-Z]/g, (m) => '-' + m.toLowerCase())

// Corporate deep-violet palette matching the logo; overrides siteConfig.brand.colors.
const PALETTE = {
  bg: '#1a1033',
  bgEnd: '#20153e',
  surface: '#281a4d',
  card: '#301f5c',
  line: '#4a3880',
  accent: '#7c3aed',
  accentHover: '#6d28d9',
  accentSoft: '#ddd6fe',
  accentText: '#a78bfa',
  muted: '#c4bde0',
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
